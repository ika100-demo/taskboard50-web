export interface Task {
  id: number;
  title: string;
  due_date: string | null;
}
export interface TaskInput {
  title: string;
  due_date: string | null;
}
export type ListResult = { ok: true; tasks: Task[] } | { ok: false };
export type SaveResult =
  | { ok: true; task: Task }
  | { ok: false; fieldErrors: { title?: string }; formError?: string };

export const MESSAGES = {
  titleRequired: "Enter a title.",
  titleTooLong: "The title can be at most 200 characters.",
  loadFailed: "Tasks could not be loaded. Try again later.",
  saveFailed: "The task could not be saved. Try again.",
  empty: "No tasks yet",
  noDueDate: "No due date",
  added: "Task added.",
} as const;
export const TITLE_MAX = 200;
