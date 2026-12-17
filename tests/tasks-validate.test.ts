import { describe, expect, it } from "vitest";

import { MESSAGES, TITLE_MAX } from "@/lib/tasks/types";
import { validateTaskInput } from "@/lib/tasks/validate";

describe("validateTaskInput", () => {
  it("AC-001.4 accepts a normal title with or without a due date", () => {
    expect(validateTaskInput({ title: "Buy milk", due_date: null })).toEqual({});
    expect(validateTaskInput({ title: "Buy milk", due_date: "2027-01-15" })).toEqual({});
  });

  it("AC-001.4 rejects an empty title", () => {
    expect(validateTaskInput({ title: "", due_date: null })).toEqual({ title: MESSAGES.titleRequired });
  });

  it("AC-001.4 rejects a whitespace-only title", () => {
    expect(validateTaskInput({ title: "   \t ", due_date: null })).toEqual({ title: MESSAGES.titleRequired });
  });

  it("AC-001.4 rejects a missing or non-string title", () => {
    expect(validateTaskInput({ due_date: null })).toEqual({ title: MESSAGES.titleRequired });
    expect(validateTaskInput({ title: 42 })).toEqual({ title: MESSAGES.titleRequired });
  });

  it("AC-001.4 accepts exactly 200 characters and rejects 201", () => {
    expect(TITLE_MAX).toBe(200);
    expect(validateTaskInput({ title: "a".repeat(200) })).toEqual({});
    expect(validateTaskInput({ title: "a".repeat(201) })).toEqual({ title: MESSAGES.titleTooLong });
  });

  it("AC-001.4 counts code points, so 200 emoji are accepted and 201 are not", () => {
    expect(validateTaskInput({ title: "😀".repeat(200) })).toEqual({});
    expect(validateTaskInput({ title: "😀".repeat(201) })).toEqual({ title: MESSAGES.titleTooLong });
  });
});
