import { describe, expect, it } from "vitest";

import { interpretCreateResponse, parseTaskList } from "@/lib/tasks/interpret";
import { MESSAGES } from "@/lib/tasks/types";

const failure = { ok: false, fieldErrors: {}, formError: MESSAGES.saveFailed };

describe("parseTaskList boundaries", () => {
  it("rejects 199 and 201 even with a valid body", () => {
    expect(parseTaskList(199, [])).toEqual({ ok: false });
    expect(parseTaskList(201, [])).toEqual({ ok: false });
  });

  it("rejects a task with a non-string title or a numeric due date", () => {
    expect(parseTaskList(200, [{ id: 1, title: 2, due_date: null }])).toEqual({ ok: false });
    expect(parseTaskList(200, [{ id: 1, title: "a", due_date: 5 }])).toEqual({ ok: false });
  });
});

describe("interpretCreateResponse branches", () => {
  it("201 with a malformed body is the save failure", () => {
    expect(interpretCreateResponse(201, { id: "x", title: "a", due_date: null })).toEqual(failure);
    expect(interpretCreateResponse(201, null)).toEqual(failure);
  });

  it("200 is not a created response", () => {
    expect(interpretCreateResponse(200, { id: 1, title: "a", due_date: null })).toEqual(failure);
  });

  it("409 without detail is the save failure", () => {
    expect(interpretCreateResponse(409, {})).toEqual(failure);
    expect(interpretCreateResponse(409, null)).toEqual(failure);
  });

  it("422 picks the title entry among several", () => {
    const body = {
      detail: [
        { loc: ["body", "due_date"], type: "value_error" },
        { loc: ["body", "title"], type: "string_too_long" },
      ],
    };
    expect(interpretCreateResponse(422, body)).toEqual({
      ok: false,
      fieldErrors: { title: MESSAGES.titleTooLong },
    });
  });

  it("422 with an empty detail list is the save failure", () => {
    expect(interpretCreateResponse(422, { detail: [] })).toEqual(failure);
  });
});
