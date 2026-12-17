import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTask, listTasks } from "@/lib/tasks/api";
import { MESSAGES } from "@/lib/tasks/types";

const tasks = [
  { id: 1, title: "A", due_date: "2027-01-15" },
  { id: 2, title: "B", due_date: null },
  { id: 3, title: "C", due_date: null },
];

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  process.env.API_URL = "http://task-api.test";
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  vi.spyOn(process.stderr, "write").mockImplementation(() => true);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete process.env.API_URL;
});

/** Makes AbortSignal.timeout hand out a signal the test aborts itself; records the requested delay. */
function controllableTimeout() {
  const controller = new AbortController();
  const spy = vi.spyOn(AbortSignal, "timeout").mockReturnValue(controller.signal);
  return {
    spy,
    signal: controller.signal,
    fire: () => controller.abort(new DOMException("The operation timed out.", "TimeoutError")),
  };
}

function hangUntilAborted(_url: unknown, init?: RequestInit): Promise<Response> {
  return new Promise((_resolve, reject) => {
    init?.signal?.addEventListener("abort", () => reject(init.signal?.reason));
  });
}

describe("listTasks", () => {
  it("AC-001.1 GETs API_URL/tasks and returns the tasks in order", async () => {
    fetchMock.mockResolvedValue(json(200, tasks));
    await expect(listTasks()).resolves.toEqual({ ok: true, tasks });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("http://task-api.test/tasks");
    expect((init?.method ?? "GET").toUpperCase()).toBe("GET");
    expect(init?.cache).toBe("no-store");
  });

  it("AC-001.1 reads API_URL on every call, not at module load", async () => {
    fetchMock.mockResolvedValue(json(200, []));
    process.env.API_URL = "http://other.test";
    await listTasks();
    expect(String(fetchMock.mock.calls[0][0])).toBe("http://other.test/tasks");
  });

  it("AC-001.2 returns an empty list for []", async () => {
    fetchMock.mockResolvedValue(json(200, []));
    await expect(listTasks()).resolves.toEqual({ ok: true, tasks: [] });
  });

  it("AC-001.6 fails on 503 and on other non-200 statuses", async () => {
    for (const status of [500, 503, 404]) {
      fetchMock.mockResolvedValueOnce(json(status, { detail: "x" }));
      await expect(listTasks()).resolves.toEqual({ ok: false });
    }
  });

  it("AC-001.6 fails when the API cannot be reached", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    await expect(listTasks()).resolves.toEqual({ ok: false });
  });

  it("AC-001.6 fails on a body that is not JSON", async () => {
    fetchMock.mockResolvedValue(new Response("<html>oops</html>", { status: 200 }));
    await expect(listTasks()).resolves.toEqual({ ok: false });
  });

  it("AC-001.6 fails when API_URL is unset or empty", async () => {
    delete process.env.API_URL;
    await expect(listTasks()).resolves.toEqual({ ok: false });
    process.env.API_URL = "";
    await expect(listTasks()).resolves.toEqual({ ok: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("AC-001.6 gives up after 5 seconds and does not retry", async () => {
    const timeout = controllableTimeout();
    fetchMock.mockImplementation(hangUntilAborted);
    const result = listTasks();
    timeout.fire();
    await expect(result).resolves.toEqual({ ok: false });
    expect(timeout.spy).toHaveBeenCalledWith(5000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1]?.signal).toBe(timeout.signal);
  });
});

describe("createTask", () => {
  it("AC-001.3 POSTs {title, due_date} as JSON to API_URL/tasks and returns the created task", async () => {
    const created = { id: 4, title: "Buy milk", due_date: "2027-02-01" };
    fetchMock.mockResolvedValue(json(201, created));
    await expect(createTask({ title: "Buy milk", due_date: "2027-02-01" })).resolves.toEqual({ ok: true, task: created });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("http://task-api.test/tasks");
    expect(init.method).toBe("POST");
    expect(new Headers(init.headers).get("content-type")).toBe("application/json");
    expect(JSON.parse(init.body)).toEqual({ title: "Buy milk", due_date: "2027-02-01" });
  });

  it("AC-001.3 sends null, never an empty string, for an empty due date", async () => {
    fetchMock.mockResolvedValue(json(201, { id: 4, title: "Buy milk", due_date: null }));
    await createTask({ title: "Buy milk", due_date: null });
    const body = JSON.parse(fetchMock.mock.calls[0][1].body);
    expect(body).toEqual({ title: "Buy milk", due_date: null });
    expect(body.due_date).toBeNull();
  });

  it("AC-001.3 sends the title as typed, untrimmed", async () => {
    fetchMock.mockResolvedValue(json(201, { id: 5, title: "  pad  ", due_date: null }));
    await createTask({ title: "  pad  ", due_date: null });
    expect(JSON.parse(fetchMock.mock.calls[0][1].body).title).toBe("  pad  ");
  });

  it("AC-001.5 maps a 422 on title to a title field error", async () => {
    fetchMock.mockResolvedValue(
      json(422, { detail: [{ loc: ["body", "title"], type: "string_too_long", msg: "too long" }] }),
    );
    await expect(createTask({ title: "x", due_date: null })).resolves.toEqual({
      ok: false,
      fieldErrors: { title: MESSAGES.titleTooLong },
    });
  });

  it("AC-001.8 maps a 409 to its detail message", async () => {
    fetchMock.mockResolvedValue(json(409, { detail: "Task limit of 10,000 reached" }));
    await expect(createTask({ title: "x", due_date: null })).resolves.toEqual({
      ok: false,
      fieldErrors: {},
      formError: "Task limit of 10,000 reached",
    });
  });

  it("AC-001.7 shows the save failure for 503 and unlisted statuses", async () => {
    for (const status of [503, 500, 404, 418]) {
      fetchMock.mockResolvedValueOnce(json(status, { detail: "x" }));
      await expect(createTask({ title: "x", due_date: null })).resolves.toEqual({
        ok: false,
        fieldErrors: {},
        formError: MESSAGES.saveFailed,
      });
    }
  });

  it("AC-001.7 shows the save failure when the API cannot be reached", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    await expect(createTask({ title: "x", due_date: null })).resolves.toEqual({
      ok: false,
      fieldErrors: {},
      formError: MESSAGES.saveFailed,
    });
  });

  it("AC-001.7 shows the save failure for a non-JSON body", async () => {
    fetchMock.mockResolvedValue(new Response("gateway", { status: 201 }));
    await expect(createTask({ title: "x", due_date: null })).resolves.toEqual({
      ok: false,
      fieldErrors: {},
      formError: MESSAGES.saveFailed,
    });
  });

  it("AC-001.7 shows the save failure when API_URL is unset, without calling fetch", async () => {
    delete process.env.API_URL;
    await expect(createTask({ title: "x", due_date: null })).resolves.toEqual({
      ok: false,
      fieldErrors: {},
      formError: MESSAGES.saveFailed,
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("AC-001.7 gives up after 5 seconds and never retries automatically", async () => {
    const timeout = controllableTimeout();
    fetchMock.mockImplementation(hangUntilAborted);
    const result = createTask({ title: "x", due_date: null });
    timeout.fire();
    await expect(result).resolves.toEqual({ ok: false, fieldErrors: {}, formError: MESSAGES.saveFailed });
    expect(timeout.spy).toHaveBeenCalledWith(5000);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][1]?.signal).toBe(timeout.signal);
  });

  it("AC-001.7 never logs the title", async () => {
    const out = vi.mocked(process.stdout.write);
    const err = vi.mocked(process.stderr.write);
    fetchMock.mockResolvedValue(json(503, { detail: "x" }));
    await createTask({ title: "secret-title-xyz", due_date: null });
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    await createTask({ title: "secret-title-xyz", due_date: null });
    const logged = [...out.mock.calls, ...err.mock.calls].map((c) => String(c[0])).join("");
    expect(logged).not.toContain("secret-title-xyz");
    expect(logged).toContain("create_task");
  });
});
