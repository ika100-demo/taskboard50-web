import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTask, listTasks } from "@/lib/tasks/api";
import { MESSAGES } from "@/lib/tasks/types";

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  vi.stubEnv("API_URL", "http://api.test/");
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  vi.spyOn(process.stderr, "write").mockImplementation(() => true);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("api client", () => {
  it("strips one trailing slash and posts the title untrimmed", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ id: 1, title: " x ", due_date: null }), { status: 201 }),
    );
    const result = await createTask({ title: " x ", due_date: "" });
    expect(result.ok).toBe(true);
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("http://api.test/tasks");
    expect(init.method).toBe("POST");
    expect(init.headers).toEqual({ "Content-Type": "application/json" });
    expect(JSON.parse(init.body)).toEqual({ title: " x ", due_date: null });
  });

  it("fails on TimeoutError for list and create", async () => {
    fetchMock.mockRejectedValue(new DOMException("t", "TimeoutError"));
    await expect(listTasks()).resolves.toEqual({ ok: false });
    await expect(createTask({ title: "a", due_date: null })).resolves.toEqual({
      ok: false,
      fieldErrors: {},
      formError: MESSAGES.saveFailed,
    });
  });

  it("fails on a non-JSON body", async () => {
    fetchMock.mockImplementation(async () => new Response("<html>", { status: 200 }));
    await expect(listTasks()).resolves.toEqual({ ok: false });
    await expect(createTask({ title: "a", due_date: null })).resolves.toMatchObject({ ok: false });
  });

  it("fails without calling fetch when API_URL is empty", async () => {
    vi.stubEnv("API_URL", "");
    await expect(listTasks()).resolves.toEqual({ ok: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
