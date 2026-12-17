"use server";

import { createTask } from "@/lib/tasks/api";
import type { SaveResult, TaskInput } from "@/lib/tasks/types";
import { validateTaskInput } from "@/lib/tasks/validate";

export async function createTaskAction(input: TaskInput): Promise<SaveResult> {
  const fieldErrors = validateTaskInput({ title: input?.title });
  if (fieldErrors.title !== undefined) {
    return { ok: false, fieldErrors };
  }
  return createTask(input);
}
