import { beforeEach, describe, expect, it, vi } from "vitest";

import { createTaskAction } from "@/app/actions";
import { createTask } from "@/lib/tasks/api";
import { MESSAGES } from "@/lib/tasks/types";

vi.mock("@/lib/tasks/api", () => ({ createTask: vi.fn(), listTasks: vi.fn() }));

beforeEach(() => {
  vi.mocked(createTask).mockReset();
});

describe("createTaskAction", () => {
  it("returns the field error and never calls the API for an empty title", async () => {
    const result = await createTaskAction({ title: "   ", due_date: null });
    expect(result).toEqual({ ok: false, fieldErrors: { title: MESSAGES.titleRequired } });
    expect(createTask).not.toHaveBeenCalled();
  });

  it("returns the field error and never calls the API for a too long title", async () => {
    const result = await createTaskAction({ title: "x".repeat(201), due_date: null });
    expect(result).toEqual({ ok: false, fieldErrors: { title: MESSAGES.titleTooLong } });
    expect(createTask).not.toHaveBeenCalled();
  });

  it("passes valid input through unchanged", async () => {
    const saved = { ok: true as const, task: { id: 1, title: " Buy milk ", due_date: "2027-01-15" } };
    vi.mocked(createTask).mockResolvedValue(saved);
    const input = { title: " Buy milk ", due_date: "2027-01-15" };
    expect(await createTaskAction(input)).toEqual(saved);
    expect(createTask).toHaveBeenCalledWith(input);
  });
});
