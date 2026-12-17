import { describe, expect, it } from "vitest";

import { MESSAGES } from "@/lib/tasks/types";
import { validateTaskInput } from "@/lib/tasks/validate";

describe("validateTaskInput edge cases", () => {
  it("does not trim: a padded title is valid", () => {
    expect(validateTaskInput({ title: "  a  " })).toEqual({});
  });

  it("rejects null and object titles", () => {
    expect(validateTaskInput({ title: null })).toEqual({ title: MESSAGES.titleRequired });
    expect(validateTaskInput({ title: {} })).toEqual({ title: MESSAGES.titleRequired });
  });

  it("counts surrounding whitespace toward the limit", () => {
    expect(validateTaskInput({ title: ` ${"a".repeat(200)}` })).toEqual({ title: MESSAGES.titleTooLong });
  });
});
