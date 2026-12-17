import { MESSAGES } from "./types";
import type { ListResult, SaveResult, Task } from "./types";

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isTask(value: unknown): value is Task {
  return (
    isRecord(value) &&
    typeof value.id === "number" &&
    typeof value.title === "string" &&
    (typeof value.due_date === "string" || value.due_date === null)
  );
}

/** ok only for status 200 with an array whose every item is a Task shape. */
export function parseTaskList(status: number, body: unknown): ListResult {
  if (status !== 200 || !Array.isArray(body) || !body.every(isTask)) {
    return { ok: false };
  }
  return { ok: true, tasks: body };
}

const saveFailed: SaveResult = {
  ok: false,
  fieldErrors: {},
  formError: MESSAGES.saveFailed,
};

function titleEntry(body: unknown): Record<string, unknown> | undefined {
  if (!isRecord(body) || !Array.isArray(body.detail)) return undefined;
  return body.detail.find(
    (entry): entry is Record<string, unknown> =>
      isRecord(entry) && Array.isArray(entry.loc) && entry.loc[entry.loc.length - 1] === "title",
  );
}

export function interpretCreateResponse(status: number, body: unknown): SaveResult {
  if (status === 201) {
    return isTask(body) ? { ok: true, task: body } : saveFailed;
  }
  if (status === 422) {
    const entry = titleEntry(body);
    if (!entry) return saveFailed;
    return {
      ok: false,
      fieldErrors: {
        title: entry.type === "string_too_long" ? MESSAGES.titleTooLong : MESSAGES.titleRequired,
      },
    };
  }
  if (status === 409 && isRecord(body) && typeof body.detail === "string" && body.detail !== "") {
    return { ok: false, fieldErrors: {}, formError: body.detail };
  }
  return saveFailed;
}
