# Verification — 001 Show and create tasks on the start page

**Result:** pass
**Commit:** 31c3c7a · **Base:** a2bf37a · **Trace:** 8/8 criteria named by tests

| Criterion | Verdict | Tests | Implementation | Notes |
|---|---|---|---|---|
| AC-001.1 | met | `tests/start-page.test.tsx::AC-001.1 fetches GET API_URL/tasks and shows A, B, C in order with their due dates`; `tests/task-board.test.tsx::AC-001.1 shows the tasks in order with title and due date or No due date`; `tests/tasks-api.test.ts::AC-001.1 GETs API_URL/tasks and returns the tasks in order` | `app/page.tsx:9`, `lib/tasks/api.ts:49`, `lib/tasks/interpret.ts:18`, `app/_components/task-board.tsx:172` | exact titles A, B, C in order (row text minus date), exactly 3 rows, `2027-01-15` in `<time dateTime>`, `No due date` for null |
| AC-001.2 | met | `tests/start-page.test.tsx::AC-001.2 shows No tasks yet and the form when the API returns []`; `tests/task-board.test.tsx::AC-001.2 shows No tasks yet and the form with a title field and a date input` | `app/_components/task-board.tsx:186`, `:113`, `:134` | asserts `No tasks yet`, Title field, `type="date"` input, button |
| AC-001.3 | met | `tests/task-board.test.tsx::AC-001.3 sends the typed title and date, appends the task, clears both fields and refocuses Title`, `::AC-001.3 sends null for an empty due date`; `tests/tasks-api.test.ts::AC-001.3 POSTs {title, due_date} as JSON to API_URL/tasks …`, `::AC-001.3 sends null, never an empty string …`; `tests/tasks-actions.test.ts::AC-001.3 forwards a valid task …` | `app/_components/task-board.tsx:66-89`, `app/actions.ts:12`, `lib/tasks/api.ts:57-66` | URL, method, JSON header, parsed body `{"title":"Buy milk","due_date":…/null}`; returned task appended as 4th row; both fields `""` |
| AC-001.4 | met | `tests/task-board.test.tsx::AC-001.4 a {empty, whitespace-only, longer than 200 characters} title shows a message …`, `::AC-001.4 accepts a title of exactly 200 characters`; `tests/tasks-actions.test.ts::AC-001.4 rejects …`; `tests/tasks-validate.test.ts::AC-001.4 …` | `lib/tasks/validate.ts:6-11`, `app/_components/task-board.tsx:67-72`, `app/actions.ts:8-11` | message at `#task-title-error` with `aria-describedby`, `save` not called (server action: `fetch` not called), both values kept |
| AC-001.5 | met | `tests/task-board.test.tsx::AC-001.5 shows the title message for a 422 on title and keeps the values`; `tests/tasks-interpret.test.ts::AC-001.5 maps …` (missing, string_too_short, value_error, string_too_long); `tests/tasks-api.test.ts::AC-001.5 maps a 422 on title to a title field error` | `lib/tasks/interpret.ts:43-51`, `app/_components/task-board.tsx:91-95` | 422 body with `loc` ending `title` mapped through `createTask` to the field error; board shows it at the title field, values kept |
| AC-001.6 | met | `tests/start-page.test.tsx::AC-001.6 loads with the failure text when the API cannot be reached / times out / answers 503, 500, 404 / API_URL is not set`; `tests/tasks-api.test.ts::AC-001.6 gives up after 5 seconds and does not retry`; `tests/tasks-interpret.test.ts::AC-001.6 …` | `lib/tasks/api.ts:25` (`AbortSignal.timeout(5000)`), `:49-55`, `lib/tasks/interpret.ts:19`, `app/page.tsx:10`, `app/_components/task-board.tsx:166-170` | exact text shown with the form still present; timeout asserted as `5000` ms with one fetch |
| AC-001.7 | met | `tests/tasks-api.test.ts::AC-001.7 shows the save failure for 503 and unlisted statuses` (503, 500, 404, 418), `::… when the API cannot be reached`, `::… gives up after 5 seconds …`; `tests/task-board.test.tsx::AC-001.7 shows the save failure in the form and keeps the values`, `::… when the server action itself rejects`; `tests/tasks-actions.test.ts::AC-001.7 …` | `lib/tasks/api.ts:40-46`, `:65`, `lib/tasks/interpret.ts:56`, `app/_components/task-board.tsx:78-80`, `:97`, `:143-147` | exact text in `role="alert"`, both values kept, no retry |
| AC-001.8 | met | `tests/tasks-api.test.ts::AC-001.8 maps a 409 to its detail message`; `tests/tasks-actions.test.ts::AC-001.8 passes a 409 detail through`; `tests/task-board.test.tsx::AC-001.8 shows the 409 message in the form and keeps the values` | `lib/tasks/interpret.ts:53-54`, `app/_components/task-board.tsx:97`, `:143-147` | `Task limit of 10,000 reached` in the form alert, values kept |

## Non-goals

The spec lists no non-goals. No code beyond the criteria and design was added. The template-owned layout (`SiteHeader`, `SiteFooter`, skip link, `HydrationMarker`) is unchanged; only the template content of `/` was replaced, as `ux.md` and the plan (t4) ask. ✔

## Deviations from the plan

- Acceptance tests live in `tests/start-page.test.tsx`, `tests/tasks-api.test.ts`, `tests/tasks-interpret.test.ts`, `tests/tasks-validate.test.ts`, `tests/tasks-actions.test.ts`, which are in no task's `files` (the plan named `tests/tasks/*.test.ts` and `tests/actions.test.ts`, which also exist as unit tests); acceptable: they are the red-first acceptance tests written before the tasks.
- `tests/shared-components.test.tsx` is in no task's `files`; acceptable: covers the unused template `FeatureCard` and icons to keep the coverage gate (design keeps them in the repo).
- `contract/001-persist-tasks-in-postgres-and-show-and.json` and `docs/backlog.md` are in no task's `files`; acceptable: generated by `/component:spec --from-plan` and `cplat spec index`.
- `app/loading.tsx` (optional state in `ux.md`) not built; acceptable: design.md decides against it.
- All tasks t1–t4 have `done: true`. Every screen and state of `ux.md` § States is present in `app/_components/task-board.tsx` (loading is the browser's indicator, as allowed).

## Contract

Matches `design.md` § Contract: module interfaces and `MESSAGES` identical (`lib/tasks/types.ts`), `POST` body `{title, due_date}` untrimmed with `null` for an empty date (`lib/tasks/api.ts:63`), 5 s timeout, no retry, `cache: "no-store"`, `API_URL` read per call. The contract adapter (`tests/contract/adapter.ts`) is wired as design.md § Contract check wiring, mapping the dotted field name to a `["body", …]` path. ✔

## Mutation check (report only)

Skipped: no mutation check for shape web-nextjs yet.
