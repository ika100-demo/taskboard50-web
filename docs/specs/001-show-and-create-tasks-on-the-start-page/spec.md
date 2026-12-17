---
spec_id: 001-show-and-create-tasks-on-the-start-page
title: Show and create tasks on the start page
status: done
priority: P1
shape: web-nextjs
parent: ika100-demo/taskboard50-gitops:001-persist-tasks-in-postgres-and-show-and
---

# 001 — Show and create tasks on the start page

## Problem

The Task API keeps tasks in memory only: every restart or redeploy loses all tasks, and with more than one instance each one holds its own tasks. The web UI has no task view yet, so people can only work with tasks by calling the API directly. Until tasks are stored durably and are visible and creatable in the browser, the task board is not usable by its people.

## System context

Slice of the system plan `001-persist-tasks-in-postgres-and-show-and` in `ika100-demo/taskboard50-gitops` for `taskboard50-web` (web-nextjs). The system criteria and the contract below are binding: every criterion of this spec implements one of them and names it: `(system AC-<NNN>.<n>)`.

### System criteria

- **AC-001.4** Given tasks "A" (due 2027-01-15), "B" (no due date) and "C" exist, created in that order, when a person opens the web UI's start page, then it shows exactly those three tasks in that order, each with its title and its due date as `2027-01-15` or the text `No due date`.
- **AC-001.5** Given no task exists, when a person opens the web UI's start page, then it shows the text `No tasks yet` and the form to create a task.
- **AC-001.6** Given the start page is open, when a person enters the title "Buy milk", optionally a due date, and submits the form, then the new task appears at the end of the list without a manual page reload, the form fields are empty again, and `GET /tasks` includes the task.
- **AC-001.7** Given the start page is open, when a person submits the form with a title that is empty, only whitespace, or longer than 200 characters, then a message is shown at the title field, no task is created, and the entered values stay in the form.
- **AC-001.8** Given the Task API cannot be reached or answers with an error, when a person opens the start page, then the page loads and shows `Tasks could not be loaded. Try again later.`; and when a person submits the form in that state, then the message `The task could not be saved. Try again.` is shown and the entered values stay in the form.
- **AC-001.9** Given the stored tasks number 10,000, when a client sends a valid `POST /tasks`, then the response is `409` with a message saying the task limit of 10,000 is reached, and `GET /tasks` still returns 10,000 tasks; in the web UI the form shows that message. (guard)

### Contract

The web UI's server side calls the Task API at `API_URL` (`http://taskboard50-api` in the cluster). The browser only talks to the web UI. No authentication (system non-goal). Bodies are JSON (`Content-Type: application/json`).

**Task object**: `{"id": <integer>, "title": <string>, "due_date": "YYYY-MM-DD" | null}`. `id` starts at 1; each new id is the highest existing id plus 1.

**`GET /tasks`**
- `200`: JSON array of all tasks, oldest first (by `id` ascending). `[]` when none exist.
- `503`: `{"detail": "Tasks are temporarily unavailable. Try again later."}` when the database cannot be reached.

**`POST /tasks`**
- Request: `{"title": <string>, "due_date": "YYYY-MM-DD" | null}`; `due_date` may be omitted (= null). Unknown extra fields are ignored.
- `201`: the created task object.
- `422`: FastAPI validation error, `{"detail": [{"loc": ["body", "title"], "type": "<code>", "msg": "<text>"}, ...]}`; `loc` names `title` or `due_date`. No task is created.
- `409`: `{"detail": "Task limit of 10,000 reached"}` when 10,000 tasks are stored. No task is created.
- `503`: `{"detail": "Tasks are temporarily unavailable. Try again later."}` when the database cannot be reached. No task is created.

**`GET /ready`** (platform readiness probe, not called by the web UI): `200 {"status": "ready"}` when the database answers, else `503`. **`GET /health`** stays `200` regardless of the database.

No events.

### Rules

```yaml
rules:
  - id: title-required
    endpoint: POST /tasks
    field: title
    kind: required
    value: true
    code: missing
    provider: taskboard50-api
    consumers: [taskboard50-web]
  - id: title-min
    endpoint: POST /tasks
    field: title
    kind: min_length
    value: 1
    code: string_too_short
    provider: taskboard50-api
    consumers: [taskboard50-web]
  - id: title-max
    endpoint: POST /tasks
    field: title
    kind: max_length
    value: 200
    code: string_too_long
    provider: taskboard50-api
    consumers: [taskboard50-web]
```

Rules no tool checks:
- `title` that is only whitespace is rejected with `422` (`type: value_error`, `loc` ending in `title`); the web UI rejects it before sending. The title is stored exactly as sent (no trimming).
- `title` must be a JSON string (`type: string_type` otherwise).
- `due_date` is a calendar date `YYYY-MM-DD` or null; anything else is `422` with `loc` ending in `due_date` (`type: value_error`). The web UI uses a date input, so it only sends valid dates or null.
- The 10,000 limit is counted across the database, also when two instances create concurrently.

### Errors

`service-python` provider:

```yaml
errors:
  status: 422
  body: {list: detail, field: loc, rule: type, message: msg}
  unlisted: {message: "The task could not be saved. Try again."}
  shown: {taskboard50-web: fixed}
```

The web UI keeps its own title messages for `422` (`shown: fixed`), shown at the field named by the last part of `loc`. `409` shows the API's `detail` string in the form. For `POST /tasks`, `503`, any other unlisted status, a body that is not the listed shape, a network error or a timeout show `The task could not be saved. Try again.` with the entered values kept. For `GET /tasks`, anything but `200` with an array (including `503`, network error, timeout) shows `Tasks could not be loaded. Try again later.`; the page itself still loads with the form.

### Timeouts

- Web UI -> `GET /tasks`: 5 s; on timeout or refusal the page renders with the load-failure text. No retry within a request (a reload retries).
- Web UI -> `POST /tasks`: 5 s; on timeout or refusal the save-failure text is shown and the values stay. No automatic retry (a retry could create a duplicate).
- Task API -> Postgres: connect timeout 3 s, statement timeout 3 s; on failure the request answers `503` within 5 s overall. `/ready` checks the database with a 2 s timeout and answers `503` while it fails; the Task API recovers by itself when the database is back (no restart needed).

### Contract rules

Copy: `contract/001-persist-tasks-in-postgres-and-show-and.json`, from plan `001-persist-tasks-in-postgres-and-show-and` at `ika100-demo/taskboard50-gitops@e654616`. The repo's contract check reads it.

| Rule | Endpoint | Field | Kind | Value | Status | Code | Role |
|---|---|---|---|---|---|---|---|
| title-max | POST /tasks | title | max_length | 200 | 422 | string_too_long | consumer |
| title-min | POST /tasks | title | min_length | 1 | 422 | string_too_short | consumer |
| title-required | POST /tasks | title | required | True | 422 | missing | consumer |

Errors: status 422; body `detail[]` of objects with `loc`, `type`, `msg`; the message shown: the repo's own message at the field; responses the contract does not list: show "The task could not be saved. Try again.".

### Provided by the system

The gitops part of this plan wires these for this repo; rely on them, do not ask for them again:

- env `API_URL=http://taskboard50-api`

### Notes for this repo

API_URL is read server-side at runtime (not NEXT_PUBLIC_): the browser never calls the Task API directly;
the page fetches on the server and the form submits through a server action or route handler of the web app.
Document API_URL in docs/env-vars.md.

## Stories

<!-- As a <persona>, I want <goal>, so that <benefit>. -->

## Acceptance criteria

- **AC-001.1** Given the Task API's `GET /tasks` returns tasks "A" (`due_date` `2027-01-15`), "B" (`due_date` null) and "C" in that order, when a person opens the start page, then it shows exactly those three tasks in that order, each with its title and its due date as `2027-01-15` or the text `No due date` (system AC-001.4)
- **AC-001.2** Given the Task API's `GET /tasks` returns `[]`, when a person opens the start page, then it shows the text `No tasks yet` and the form to create a task with a title field and a date input for the due date (system AC-001.5)
- **AC-001.3** Given the start page is open, when a person enters the title "Buy milk", optionally a due date, and submits, then the web UI sends `POST /tasks` to `API_URL` with `{"title": "Buy milk", "due_date": "YYYY-MM-DD" or null}` and, on `201`, the returned task appears at the end of the list without a page reload and both form fields are empty again (system AC-001.6)
- **AC-001.4** Given the start page is open, when a person submits a title that is empty, only whitespace, or longer than 200 characters, then a message is shown at the title field, no `POST /tasks` is sent, and the entered values stay in the form (system AC-001.7)
- **AC-001.5** Given the Task API answers `POST /tasks` with `422` whose `detail` entry names `title`, when a person submits, then a message is shown at the title field and the entered values stay in the form (system AC-001.7)
- **AC-001.6** Given the Task API cannot be reached, does not answer within 5 seconds, or answers `GET /tasks` with any status other than `200`, when a person opens the start page, then the page loads and shows `Tasks could not be loaded. Try again later.` (system AC-001.8)
- **AC-001.7** Given the Task API cannot be reached, does not answer within 5 seconds, or answers `POST /tasks` with `503` or any status the contract does not list, when a person submits the form, then `The task could not be saved. Try again.` is shown and the entered values stay in the form (system AC-001.8)
- **AC-001.8** Given the Task API answers `POST /tasks` with `409` and `{"detail": "Task limit of 10,000 reached"}`, when a person submits the form, then the form shows that message and the entered values stay in the form (system AC-001.9)

## Non-goals

## Assumptions

<!-- Spec 149: decisions taken by default, approved with the spec. One bullet each: - **A1** <the decision> (other option: <…>; affects AC-…). A revised one is struck through (~~…~~), never deleted. -->

## Open questions

<!-- Only what may not be decided by default (spec 149): security or access, money, destroying or migrating data, or a request too ambiguous to build. Approval is refused while any is open. Strike answered ones (~~…~~) and fold the answer into the criteria. -->

<!-- Priority levels (spec 196) for the product-manager's PRIORITY line: P0 an outage, data loss, a security problem, or something that blocks all other work; P1 a normal bug or feature; the fallback when nothing signals urgency; P2 cosmetic, a convenience, or something with an easy workaround. A reason is "P<n>: <phrase>", one of: P0: outage, data loss, security problem, blocks all other work; P1: normal bug or feature; P2: cosmetic, convenience, easy workaround. -->

## Changelog

- 2026-12-17 created from the system plan, with its criteria (spec 147)
- 2026-12-17 approved
- 2026-12-17 building
- 2026-12-17 done
