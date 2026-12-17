import { MESSAGES, TITLE_MAX } from "./types";

/** {} when valid; else { title: titleRequired | titleTooLong }. Never trims the value. */
export function validateTaskInput(body: Record<string, unknown>): { title?: string } {
  const title = body.title;
  if (typeof title !== "string" || title.trim() === "") {
    return { title: MESSAGES.titleRequired };
  }
  if ([...title].length > TITLE_MAX) {
    return { title: MESSAGES.titleTooLong };
  }
  return {};
}
