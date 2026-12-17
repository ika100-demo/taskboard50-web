---
spec_id: 001-show-and-create-tasks-on-the-start-page
shape: web-nextjs
spec_hash: 2ecc275d16c6
summary: Start page lists the Task API's tasks server-side and adds tasks through a server action without a reload
tasks:
  - id: t1
    title: Add task types, title validation and API response mapping
    files: [lib/tasks/types.ts, lib/tasks/validate.ts, lib/tasks/interpret.ts, tests/tasks/validate.test.ts, tests/tasks/interpret.test.ts]
    covers: [AC-001.4, AC-001.5, AC-001.6, AC-001.7, AC-001.8]
    parallel_safe: true
    depends_on: []
    done: true
  - id: t2
    title: Add the server-side Task API client and document API_URL
    files: [lib/tasks/api.ts, tests/tasks/api.test.ts, docs/env-vars.md]
    covers: [AC-001.1, AC-001.3, AC-001.6, AC-001.7, AC-001.8]
    parallel_safe: true
    depends_on: [t1]
    done: true
  - id: t3
    title: Add the TaskBoard client island and wire the contract adapter
    files: [app/_components/task-board.tsx, app/globals.css, tests/task-board.test.tsx, tests/contract/adapter.ts]
    covers: [AC-001.1, AC-001.2, AC-001.3, AC-001.4, AC-001.5, AC-001.6, AC-001.7, AC-001.8]
    parallel_safe: true
    depends_on: [t1]
    done: true
  - id: t4
    title: Replace the start page with the task board and add the create server action
    files: [app/page.tsx, app/actions.ts, tests/page.test.tsx, tests/actions.test.ts, e2e/home.spec.ts, e2e/smoke.spec.ts]
    covers: [AC-001.1, AC-001.2, AC-001.3, AC-001.4, AC-001.5, AC-001.6, AC-001.7, AC-001.8]
    parallel_safe: true
    depends_on: [t2, t3]
    done: true
---

# Plan — 001 Show and create tasks on the start page

Design: [design.md](design.md) (module interfaces, DOM contract, adapter wiring). UX: [ux.md](ux.md). Levels: t1 → t2, t3 → t4. No new packages, no gitops change (`API_URL` is provided by the system plan's gitops part).

## t1 — Add task types, title validation and API response mapping

**Files:** lib/tasks/types.ts, lib/tasks/validate.ts, lib/tasks/interpret.ts, tests/tasks/validate.test.ts, tests/tasks/interpret.test.ts
**Covers:** AC-001.4, AC-001.5, AC-001.6, AC-001.7, AC-001.8
**Goal:** the pure, framework-free rules every other module shares: what a valid title is, which fixed message each failure shows, and how a Task API response maps to a list or save result.

**Implementation notes:**
- `types.ts`: `Task`, `TaskInput`, `ListResult`, `SaveResult`, `MESSAGES`, `TITLE_MAX` exactly as in design.md § Contract.
- `validate.ts`: `validateTaskInput(body)`; missing, non-string, empty or whitespace-only title -> `MESSAGES.titleRequired`; more than 200 code points (`[...title].length`) -> `MESSAGES.titleTooLong`; exactly 200 is valid. Never trims the value it returns or sends.
- `interpret.ts`: `parseTaskList` accepts only `200` + array of Task shapes (`id` number, `title` string, `due_date` string or null); anything else `{ ok: false }`.
- `interpretCreateResponse`: `201` + Task shape -> ok; `422` with a `detail` entry whose `loc` ends in `"title"` -> title field error (`string_too_long` -> `titleTooLong`, any other type -> `titleRequired`); `409` with non-empty string `detail` -> `formError: detail`; everything else (503, 500, other 422, unexpected body) -> `formError: MESSAGES.saveFailed`.
- No imports from `next`, `react` or `@/lib/logger`: the client island imports these modules.
- Unit tests cover each branch, including the 200/201 boundary, a 201 with a malformed body and a 409 without `detail`.

**Done when:** the unit tests pass; the acceptance tests that exercise `validateTaskInput` / `interpretCreateResponse` directly (AC-001.4, AC-001.5, AC-001.7, AC-001.8) pass.

## t2 — Add the server-side Task API client and document API_URL

**Files:** lib/tasks/api.ts, tests/tasks/api.test.ts, docs/env-vars.md
**Covers:** AC-001.1, AC-001.3, AC-001.6, AC-001.7, AC-001.8
**Goal:** the only code that talks HTTP to the Task API, with the contract's 5 s timeout, no retry and structured logging.

**Implementation notes:**
- `listTasks()`: `GET ${API_URL}/tasks` with `cache: "no-store"`, `signal: AbortSignal.timeout(5000)`; result through `parseTaskList`.
- `createTask(input)`: `POST ${API_URL}/tasks`, `Content-Type: application/json`, body `{ title, due_date }` (`due_date` null when empty); result through `interpretCreateResponse`. No retry.
- Read `process.env.API_URL` inside each call; strip one trailing `/`. Unset or empty -> failure result plus one `logger.error`.
- Network error, abort/timeout and a body that is not JSON -> failure result (`{ ok: false }` / `saveFailed`); log `logger.error` for network/timeout, `logger.warn` for a non-2xx status, fields `{ op, status?, error? }`, never the title.
- Unit tests stub `globalThis.fetch` (vi.stubGlobal) and `API_URL` (vi.stubEnv): URL, method, header and body; timeout via a fetch that rejects with an `AbortError`/`TimeoutError`; non-JSON body.
- `docs/env-vars.md`: new "Upstream services" table with `API_URL` as in design.md § Configuration.

**Done when:** the unit tests pass; acceptance tests on `listTasks`/`createTask` (request shape for AC-001.3, failure mapping for AC-001.6, AC-001.7, AC-001.8) pass.

## t3 — Add the TaskBoard client island and wire the contract adapter

**Files:** app/_components/task-board.tsx, app/globals.css, tests/task-board.test.tsx, tests/contract/adapter.ts
**Covers:** AC-001.1, AC-001.2, AC-001.3, AC-001.4, AC-001.5, AC-001.6, AC-001.7, AC-001.8
**Goal:** the `"use client"` form + list that renders the tasks, validates, calls `save`, appends the new task without a reload and shows every message of ux.md § States.

**Implementation notes:**
- Props `{ initialTasks: Task[] | null; save(input): Promise<SaveResult> }`; imports only `lib/tasks/types|validate` (never `api.ts`, which pulls in the logger).
- Sections "Add a task" and "Your tasks", each `aria-labelledby` its `h2`; DOM exactly as design.md § DOM contract (`id="task-title-error"`, `role="alert"` form message, `role="status"` hidden status, `<ol>` with `<time dateTime>`).
- Form `noValidate`; title input without `required`/`maxLength`; empty date input -> `due_date: null`.
- Submit: clear title error, form message and status; run `validateTaskInput`; on error show it, focus "Title", send nothing.
- Else set saving (`Adding…`, button disabled, form `aria-busy`), `await save(...)`; a rejected promise -> `MESSAGES.saveFailed`.
- `ok`: append the task, clear both fields, focus "Title", status `Task added.`; title error: show + focus "Title"; `formError`: show in the alert, focus stays on the button; values stay in every failure case.
- `initialTasks === null`: load-failure text (warning icon `aria-hidden` + text); after an add it stays above the list with the new task. `[]`: `No tasks yet` until the first add.
- `globals.css`: field, label, input, field error, form message, task row (due date drops below the title under 40rem), visually-hidden helper if none exists; reuse the existing tokens and `.card` look without hover lift.
- `tests/contract/adapter.ts`: wire as design.md § Contract check wiring, so all `001-persist-…` cases of `tests/contract.test.ts` pass.
- Unit tests: success append + focus + cleared fields, empty list, load failure then add, client errors, rejected `save`; use `findBy…`/`waitFor` for effect-set state (CLAUDE.md § Timing).

**Done when:** the unit tests and `tests/contract.test.ts` pass; component-level acceptance tests for all eight criteria pass.

## t4 — Replace the start page with the task board and add the create server action

**Files:** app/page.tsx, app/actions.ts, tests/page.test.tsx, tests/actions.test.ts, e2e/home.spec.ts, e2e/smoke.spec.ts
**Covers:** AC-001.1, AC-001.2, AC-001.3, AC-001.4, AC-001.5, AC-001.6, AC-001.7, AC-001.8
**Goal:** `/` loads the tasks on the server and renders `<main id="main-content">`, `h1` "Tasks" and `<TaskBoard initialTasks={…} save={createTaskAction} />`; the form posts through the server action.

**Implementation notes:**
- `app/page.tsx`: `export const dynamic = "force-dynamic"`; `async` default export; `const result = await listTasks()`; `initialTasks = result.ok ? result.tasks : null`; `h1` in a `section-head` with class `section-title`. Template hero, cards and steps removed.
- `app/actions.ts`: `"use server"`; `createTaskAction(input)` runs `validateTaskInput` and returns its field errors without calling the API, else `createTask(input)`.
- `tests/page.test.tsx`: replace the template assertions (they test the removed hero) with: main landmark id, single `h1` "Tasks", `h2`s "Add a task" and "Your tasks", rendered via `render(await HomePage())` with `lib/tasks/api` mocked.
- `tests/actions.test.ts`: invalid input never reaches `createTask`; valid input is passed through unchanged.
- `e2e/home.spec.ts`: the first two tests assert the removed hero (`h1` "taskboard50-web", "Check health" link); change them to `h1` "Tasks" and the header "Health" link; keep the 404 and phone-width tests.
- `e2e/smoke.spec.ts`: keep the root-page check; add a read-only `@smoke` test that `/` shows "Your tasks" and not the load-failure text, and an `@smoke @writes` test that adds `smoke-<uuid>` via the form (after `gotoHydrated`) and sees it as the last row.

**Done when:** `devbox run ci` is green (quality, test with 80% coverage, security), `devbox run e2e` passes locally, and every acceptance test of AC-001.1 – AC-001.8 passes.
