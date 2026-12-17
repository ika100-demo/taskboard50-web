# Design — 001 Show and create tasks on the start page

UX: [ux.md](ux.md). System contract: [spec.md § Contract](spec.md#contract).

## Decisions

- The browser never calls the Task API. `app/page.tsx` (async Server Component, `dynamic = "force-dynamic"`) loads the list on the server; the form submits through the server action `createTaskAction` in `app/actions.ts`. This is what the system plan's "Notes for this repo" ask for; it is fixed by the system contract, so it gets no ADR here.
- `API_URL` is read on every call (`process.env.API_URL`), never at module load, so one image runs in every environment and tests can set it per case. Unset or empty `API_URL` is treated like an unreachable API (load / save failure, one `logger.error` line).
- One module (`lib/tasks/api.ts`) owns the HTTP calls; pure modules (`lib/tasks/validate.ts`, `lib/tasks/interpret.ts`) own validation and response mapping, so the client board, the server action and the contract adapter share exactly one rule set (AC-001.4, AC-001.5, AC-001.7, AC-001.8).
- Timeouts use `AbortSignal.timeout(5000)` on `fetch` with `cache: "no-store"`; no retry for either call (spec § Timeouts).
- The title length is counted in Unicode code points (`[...title].length`), as the Python provider counts it, so a title of 200 emoji is not rejected by the web UI while the API accepts it.
- The server action validates again before sending (a crafted request bypasses the client), with the same `validateTaskInput`.
- A `422` whose `detail` has no entry with `loc` ending in `title` (for example only `due_date`, which the date input never produces) is shown as the save failure in the form message area: the UX defines no due-date message, and the contract only fixes the title messages (`shown: fixed`).
- `/api/ready` stays independent of the Task API: the page renders its own load failure (AC-001.6), and taking the web UI out of rotation when the API is down would hide that message.
- `app/loading.tsx` (optional in the UX) is not built: the server answers within 5 s and the browser's own indicator covers the wait.
- The template's `FeatureCard` and icon components stay in the repo unused; removing skeleton files is not this feature's concern.

## Modules

| Module | Responsibility | New / changed |
|---|---|---|
| `lib/tasks/types.ts` | `Task`, `TaskInput`, `ListResult`, `SaveResult` types; the fixed user-facing message constants | new |
| `lib/tasks/validate.ts` | `validateTaskInput(body)`: client- and server-side title validation | new |
| `lib/tasks/interpret.ts` | `parseTaskList(status, body)`, `interpretCreateResponse(status, body)`: map API responses to results | new |
| `lib/tasks/api.ts` | `listTasks()`, `createTask(input)`: server-side `fetch` to `API_URL` with 5 s timeout and logging | new |
| `app/actions.ts` | `"use server"`; `createTaskAction(input)` = validate, then `createTask` | new |
| `app/_components/task-board.tsx` | `"use client"`; form + list island: state, submit, messages, focus | new |
| `app/page.tsx` | Server Component: `listTasks()`, renders `h1` "Tasks" and `<TaskBoard>` | changed (template content replaced) |
| `app/globals.css` | field, label, input, field error, form message, task row styles | changed |
| `tests/contract/adapter.ts` | wires the contract check to `validateTaskInput` and `TaskBoard` | changed |
| `docs/env-vars.md` | documents `API_URL` | changed |

## Contract

### Upstream (Task API, binding, from the system plan)

`GET {API_URL}/tasks` and `POST {API_URL}/tasks` exactly as in [spec.md § Contract](spec.md#contract). The web UI sends `POST` with header `Content-Type: application/json` and body `{"title": <string as typed, untrimmed>, "due_date": "YYYY-MM-DD" | null}` (an empty date input sends `null`, never `""`) (AC-001.3).

### Internal module interfaces (binding for the acceptance tests)

```ts
// lib/tasks/types.ts
export interface Task { id: number; title: string; due_date: string | null }
export interface TaskInput { title: string; due_date: string | null }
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

// lib/tasks/validate.ts
/** {} when valid; else { title: MESSAGES.titleRequired | MESSAGES.titleTooLong }. */
export function validateTaskInput(body: Record<string, unknown>): { title?: string };
//   title missing, not a string, "" or only whitespace -> titleRequired
//   [...title].length > 200                            -> titleTooLong

// lib/tasks/interpret.ts
/** ok only for status 200 with an array whose every item is a Task shape. */
export function parseTaskList(status: number, body: unknown): ListResult;
/** 201 + Task shape        -> { ok: true, task }
 *  422 + detail[] with an entry whose loc's last element is "title"
 *                          -> { ok: false, fieldErrors: { title: type === "string_too_long" ? titleTooLong : titleRequired } }
 *  409 + non-empty string detail -> { ok: false, fieldErrors: {}, formError: detail }
 *  anything else           -> { ok: false, fieldErrors: {}, formError: MESSAGES.saveFailed } */
export function interpretCreateResponse(status: number, body: unknown): SaveResult;

// lib/tasks/api.ts  (server only; uses global fetch, so tests stub globalThis.fetch)
export async function listTasks(): Promise<ListResult>;            // GET  `${API_URL}/tasks`
export async function createTask(input: TaskInput): Promise<SaveResult>; // POST `${API_URL}/tasks`
//   network error, timeout (5 s), non-JSON body, unset API_URL -> { ok: false } / saveFailed
//   every failure logs one logger.warn (non-2xx) or logger.error (network/timeout/config) line with
//   { op: "list_tasks" | "create_task", status?, error? } — never the title

// app/actions.ts
"use server";
export async function createTaskAction(input: TaskInput): Promise<SaveResult>;
//   validateTaskInput(input) non-empty -> { ok: false, fieldErrors } without calling the API
//   else createTask(input)

// app/_components/task-board.tsx
"use client";
export function TaskBoard(props: {
  initialTasks: Task[] | null;                       // null = the load failed (AC-001.6)
  save: (input: TaskInput) => Promise<SaveResult>;   // page passes createTaskAction; tests pass a stub
}): JSX.Element;
```

`save` rejecting (the server action itself failing) is shown as `MESSAGES.saveFailed` (AC-001.7).

### DOM contract (what tests query; from ux.md)

| Element | Query |
|---|---|
| Page heading | `heading` level 1 "Tasks" |
| Form section | `region` "Add a task" (`h2`) |
| Title input | label "Title", `name="title"`, no `required`/`maxLength`; `aria-invalid="true"` and `aria-describedby="task-title-error"` when in error |
| Title error | element `id="task-title-error"`, text `Enter a title.` or `The title can be at most 200 characters.` (icon `aria-hidden`) |
| Due date input | label "Due date (optional)", `type="date"`, `name="due_date"` |
| Form message | `role="alert"` inside the form, text = 409 `detail` or `The task could not be saved. Try again.` |
| Submit | `button` "Add task"; `Adding…` and `disabled` while saving; form `aria-busy="true"` |
| Status | `role="status"` inside the form, visually hidden, `Task added.` after a 201 |
| List section | `region` "Your tasks" (`h2`) |
| List | `list` (`<ol aria-labelledby>`) of `listitem`s oldest first; each: title text, then `<time dateTime="YYYY-MM-DD">YYYY-MM-DD</time>` or `No due date` |
| Empty | text `No tasks yet` (instead of the list) |
| Load failure | `role="status"` text `Tasks could not be loaded. Try again later.`; stays above the list when a task is added afterwards |

Behaviour per state is the table in [ux.md § States](ux.md#states). A new submit clears the title error, form message and status first; client validation failure sends nothing and focuses "Title"; success clears both fields and focuses "Title"; 409 / save failure keeps focus on the button.

### Contract check wiring (`tests/contract/adapter.ts`)

- `base("POST /tasks")` -> `{ title: "Buy milk", due_date: null }`.
- `validate(_, body)` -> `validateTaskInput(body)`.
- `showResponse(_, response)` -> render `<TaskBoard initialTasks={[]} save={async () => interpretCreateResponse(response.status, response.body)} />`, type `Buy milk` into "Title", click "Add task", wait until the button is enabled again, return `{ fields: title error text ? { title } : {}, form: alert text or undefined }`.

## Configuration

| Variable | Default | Description |
|---|---|---|
| `API_URL` | _(unset — the page shows the load failure)_ | Base URL of the Task API, read server-side at request time (`http://taskboard50-api` in the cluster). Never `NEXT_PUBLIC_`. Set by the system's gitops repo. |

## Data

None in this repo (the Task API owns storage).
