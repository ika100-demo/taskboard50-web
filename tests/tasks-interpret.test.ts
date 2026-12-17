import { describe, expect, it } from "vitest";

import { interpretCreateResponse, parseTaskList } from "@/lib/tasks/interpret";
import { MESSAGES } from "@/lib/tasks/types";

const tasks = [
  { id: 1, title: "A", due_date: "2027-01-15" },
  { id: 2, title: "B", due_date: null },
  { id: 3, title: "C", due_date: null },
];

describe("parseTaskList", () => {
  it("AC-001.1 returns the tasks of a 200 array in the order given", () => {
    expect(parseTaskList(200, tasks)).toEqual({ ok: true, tasks });
  });

  it("AC-001.2 returns an empty list for 200 []", () => {
    expect(parseTaskList(200, [])).toEqual({ ok: true, tasks: [] });
  });

  it("AC-001.6 fails for any status other than 200", () => {
    for (const status of [201, 204, 404, 500, 503]) {
      expect(parseTaskList(status, tasks)).toEqual({ ok: false });
    }
  });

  it("AC-001.6 fails when the body is not an array of tasks", () => {
    expect(parseTaskList(200, { detail: "x" })).toEqual({ ok: false });
    expect(parseTaskList(200, null)).toEqual({ ok: false });
    expect(parseTaskList(200, "text")).toEqual({ ok: false });
    expect(parseTaskList(200, [{ id: 1, title: "A" }, 5])).toEqual({ ok: false });
    expect(parseTaskList(200, [{ id: "1", title: "A", due_date: null }])).toEqual({ ok: false });
  });
});

describe("interpretCreateResponse", () => {
  it("AC-001.3 returns the created task on 201", () => {
    const task = { id: 4, title: "Buy milk", due_date: null };
    expect(interpretCreateResponse(201, task)).toEqual({ ok: true, task });
  });

  it("AC-001.5 maps a 422 on title to the fixed required message", () => {
    const body = { detail: [{ loc: ["body", "title"], type: "missing", msg: "Field required" }] };
    expect(interpretCreateResponse(422, body)).toEqual({
      ok: false,
      fieldErrors: { title: MESSAGES.titleRequired },
    });
  });

  it("AC-001.5 maps string_too_short and value_error on title to the required message", () => {
    for (const type of ["string_too_short", "value_error"]) {
      const body = { detail: [{ loc: ["body", "title"], type, msg: "x" }] };
      expect(interpretCreateResponse(422, body)).toEqual({
        ok: false,
        fieldErrors: { title: MESSAGES.titleRequired },
      });
    }
  });

  it("AC-001.5 maps string_too_long on title to the too-long message", () => {
    const body = { detail: [{ loc: ["body", "title"], type: "string_too_long", msg: "x" }] };
    expect(interpretCreateResponse(422, body)).toEqual({
      ok: false,
      fieldErrors: { title: MESSAGES.titleTooLong },
    });
  });

  it("AC-001.7 treats a 422 without a title entry as the save failure", () => {
    const body = { detail: [{ loc: ["body", "due_date"], type: "value_error", msg: "bad" }] };
    expect(interpretCreateResponse(422, body)).toEqual({
      ok: false,
      fieldErrors: {},
      formError: MESSAGES.saveFailed,
    });
  });

  it("AC-001.8 shows the detail of a 409", () => {
    expect(interpretCreateResponse(409, { detail: "Task limit of 10,000 reached" })).toEqual({
      ok: false,
      fieldErrors: {},
      formError: "Task limit of 10,000 reached",
    });
  });

  it("AC-001.7 shows the save failure for 503 and unlisted statuses", () => {
    const failure = { ok: false, fieldErrors: {}, formError: MESSAGES.saveFailed };
    expect(interpretCreateResponse(503, { detail: "Tasks are temporarily unavailable. Try again later." })).toEqual(failure);
    expect(interpretCreateResponse(500, { detail: "boom" })).toEqual(failure);
    expect(interpretCreateResponse(404, null)).toEqual(failure);
  });

  it("AC-001.7 shows the save failure for a body in an unexpected shape", () => {
    const failure = { ok: false, fieldErrors: {}, formError: MESSAGES.saveFailed };
    expect(interpretCreateResponse(201, { nope: true })).toEqual(failure);
    expect(interpretCreateResponse(201, "text")).toEqual(failure);
    expect(interpretCreateResponse(409, { detail: "" })).toEqual(failure);
    expect(interpretCreateResponse(409, { detail: ["x"] })).toEqual(failure);
    expect(interpretCreateResponse(422, { detail: "plain" })).toEqual(failure);
    expect(interpretCreateResponse(422, null)).toEqual(failure);
  });
});
