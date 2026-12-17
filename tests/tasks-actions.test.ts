import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createTaskAction } from "@/app/actions";
import { MESSAGES } from "@/lib/tasks/types";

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

describe("createTaskAction", () => {
  it("AC-001.3 forwards a valid task to POST API_URL/tasks and returns the created task", async () => {
    const created = { id: 1, title: "Buy milk", due_date: null };
    fetchMock.mockResolvedValue(new Response(JSON.stringify(created), { status: 201 }));
    await expect(createTaskAction({ title: "Buy milk", due_date: null })).resolves.toEqual({ ok: true, task: created });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toEqual({ title: "Buy milk", due_date: null });
  });

  it("AC-001.4 rejects empty and whitespace titles without calling the API", async () => {
    for (const title of ["", "   "]) {
      await expect(createTaskAction({ title, due_date: null })).resolves.toEqual({
        ok: false,
        fieldErrors: { title: MESSAGES.titleRequired },
      });
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("AC-001.4 rejects a title over 200 characters without calling the API", async () => {
    await expect(createTaskAction({ title: "a".repeat(201), due_date: null })).resolves.toEqual({
      ok: false,
      fieldErrors: { title: MESSAGES.titleTooLong },
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("AC-001.8 passes a 409 detail through", async () => {
    fetchMock.mockResolvedValue(
      new Response(JSON.stringify({ detail: "Task limit of 10,000 reached" }), { status: 409 }),
    );
    await expect(createTaskAction({ title: "x", due_date: null })).resolves.toEqual({
      ok: false,
      fieldErrors: {},
      formError: "Task limit of 10,000 reached",
    });
  });

  it("AC-001.7 returns the save failure when the API is unreachable", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    await expect(createTaskAction({ title: "x", due_date: null })).resolves.toEqual({
      ok: false,
      fieldErrors: {},
      formError: MESSAGES.saveFailed,
    });
  });
});
