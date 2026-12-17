---
spec_id: 001-show-and-create-tasks-on-the-start-page
spec_hash: 2ecc275d16c6
---

# UX — 001 Show and create tasks on the start page

The spec has no stories, so the flows below are grouped by what a person does on the start page: look at the tasks, add a task, and handle a failed add.

The task board replaces the template's start page content (hero, "What's included", "Get started") at `/`. The root layout stays as it is: skip link, `SiteHeader`, `SiteFooter`, `HydrationMarker`.

## Flows

### F1: See the tasks

1. The person opens `/`. The server fetches `GET /tasks` (5 s timeout) and returns the page fully rendered. (AC-001.1, AC-001.2, AC-001.6)
2. If the API returns tasks, the person sees the "Add a task" form and then the "Your tasks" list, oldest first. Each row shows the title and either the due date as `YYYY-MM-DD` or `No due date`. (AC-001.1)
3. If the API returns `[]`, the person sees the form and `No tasks yet` where the list would be. (AC-001.2)
4. If the API cannot be reached, times out, or answers with anything other than `200` and an array, the page still loads with the form, and the list area shows `Tasks could not be loaded. Try again later.` Reloading the page is the retry. (AC-001.6)

### F2: Add a task

1. The person moves to the "Title" field and types, for example, `Buy milk`. (AC-001.3)
2. Optionally, they pick a date in the "Due date (optional)" date input. (AC-001.3)
3. They press "Add task" (or Enter in a field). The button shows `Adding…` and is disabled until the answer arrives. The fields keep their values. (AC-001.3)
4. On `201`, the returned task appears as the last row of the list without a page reload. If the list was empty, `No tasks yet` is replaced by the list. Both fields are cleared, focus goes back to "Title", and a polite status says `Task added.` (AC-001.3)

### F3: Fix an invalid title (client side)

1. The person presses "Add task" with an empty title, a title of only spaces, or a title longer than 200 characters. (AC-001.4)
2. Nothing is sent. The message appears directly below the "Title" field, the field is marked invalid, focus moves to "Title", and both entered values stay. (AC-001.4)
3. The person corrects the title and submits again (back to F2 step 3). The message clears on that submit. (AC-001.4)

### F4: The API rejects the add

1. `422` with a `detail` entry whose `loc` ends in `title`: the web UI's own title message appears below "Title" (as in F3), focus moves to "Title", and the values stay. (AC-001.5)
2. `409`: the API's `detail` text (`Task limit of 10,000 reached`) appears in the form's message area above the "Add task" button, and the values stay. (AC-001.8)
3. Unreachable, no answer within 5 s, `503`, any other status not listed, or a body in an unexpected shape: `The task could not be saved. Try again.` appears in the same form message area, and the values stay. The person can press "Add task" again. Nothing is retried automatically. (AC-001.7)

## Screens

### S1: Start page (task board)

- **Route:** `/` (`app/page.tsx`, a Server Component that loads the tasks, with one client form/list island for adding without a reload)
- **Purpose:** show all tasks and add a new one.
- **Criteria:** AC-001.1, AC-001.2, AC-001.3, AC-001.4, AC-001.5, AC-001.6, AC-001.7, AC-001.8

Elements in order:

1. `<main id="main-content">` (keeps the skip-link target)
2. Page heading `h1` "Tasks" (class `section-title`, inside a `section-head`)
3. Section "Add a task" (`h2`), a form with `noValidate`:
   - "Title" label + text input (`name="title"`, no `maxLength` and no `required` attribute, so a title over 200 characters or an empty one can be submitted and gets the page's own message)
   - Title error message (only when present), directly below the input
   - "Due date (optional)" label + `<input type="date" name="due_date">`
   - Form message area (only when present): the 409 text or the save-failure text
   - Button "Add task" (`btn btn-primary`), `Adding…` while the request runs
   - Visually hidden polite status region (`Task added.`)
4. Section "Your tasks" (`h2`), then one of:
   - an ordered list `<ol>` of tasks, oldest first; per row: the title (text, never HTML), then the due date as `<time dateTime="2027-01-15">2027-01-15</time>` or the text `No due date` in muted colour
   - the text `No tasks yet`
   - the text `Tasks could not be loaded. Try again later.`

```
+------------------------------------------------------------+
| [T] taskboard50-web                  Health  Ready  Metrics |  SiteHeader (unchanged)
+------------------------------------------------------------+
| Tasks                                                (h1)  |
|                                                            |
| Add a task                                           (h2)  |
| +--------------------------------------------------------+ |
| | Title                                                  | |
| | [______________________________________________]       | |
| | ! Enter a title.                    (only on error)    | |
| | Due date (optional)                                    | |
| | [ yyyy-mm-dd  v ]                                      | |
| | ! The task could not be saved. Try again. (form msg)   | |
| | [ Add task ]                                           | |
| +--------------------------------------------------------+ |
|                                                            |
| Your tasks                                           (h2)  |
| +--------------------------------------------------------+ |
| | A                                         2027-01-15   | |
| | B                                         No due date  | |
| | C                                         No due date  | |
| +--------------------------------------------------------+ |
+------------------------------------------------------------+
| SiteFooter (unchanged)                                     |
+------------------------------------------------------------+
```

The form is above the list so it stays in reach when the list is long (up to 10,000 rows). On narrow screens (below 40rem) the due date drops below the title in each row.

Reused: root layout (`SiteHeader`, `SiteFooter`, skip link, `HydrationMarker`), `.section`, `.section-head`, `.section-title`, `.btn .btn-primary`, `.card` surface style for the form and the list panel (without the hover lift), colour tokens (`--muted`, `--border`, `--surface`), and `:focus-visible` ring. New styles needed: field/label/input, field error text, form message, task row. `FeatureCard`, the hero and the template content are no longer used on `/`.

## States

### S1: Start page

| State | When | What the person sees |
|---|---|---|
| Loading (page) | The server is waiting for `GET /tasks` (up to 5 s) | Optional `app/loading.tsx`: the `h1` "Tasks" and the text `Loading tasks…`. Without it, the browser shows its own page loading indicator. |
| Success (list) | `200` with tasks | The form, then the list of tasks oldest first, each with the title and `YYYY-MM-DD` or `No due date` (AC-001.1). |
| Empty | `200` with `[]` | The form, then `No tasks yet` under "Your tasks" (AC-001.2). |
| Error (load) | Unreachable, timeout, non-`200`, or not an array | The form, then `Tasks could not be loaded. Try again later.` under "Your tasks", shown as a message with a warning icon and text, not colour only (AC-001.6). The form stays usable. |
| Submitting | After "Add task", until the answer | Button text `Adding…`, button disabled and `aria-busy` on the form. The fields keep their values and stay editable. |
| Success (add) | `201` | The new task is the last row. If the list was empty or failed to load, the list now shows this task (the load-failure text stays above it, since the other tasks are still unknown). Fields are cleared. Status: `Task added.` (AC-001.3) |
| Error (title, client) | Empty or whitespace-only title | Below "Title": `Enter a title.` Values stay (AC-001.4). |
| Error (title, client) | Title longer than 200 characters | Below "Title": `The title can be at most 200 characters.` Values stay (AC-001.4). |
| Error (title, API 422) | `422`, `loc` ends in `title` | Same fixed messages: `The title can be at most 200 characters.` for `string_too_long`, else `Enter a title.` Values stay (AC-001.5). |
| Error (limit, 409) | `409` | In the form message area, the API's `detail`, for example `Task limit of 10,000 reached`. Values stay (AC-001.8). |
| Error (save) | Unreachable, timeout, `503`, unlisted status, unexpected body | In the form message area: `The task could not be saved. Try again.` Values stay (AC-001.7). |

A new submit clears the previous title message, form message and status before the request.

## Accessibility

- **Headings:** one `h1` "Tasks"; `h2` "Add a task" and `h2` "Your tasks". Each section is `aria-labelledby` its `h2`.
- **Keyboard order:** skip link, header brand, header links, "Title", "Due date (optional)", "Add task". The task rows are not focusable (they have no actions). Enter in either field submits the form.
- **Labels:** every input has a visible `<label for>`: "Title" and "Due date (optional)". The button text is "Add task". The list is an `<ol>` with `aria-labelledby` its heading, so screen readers announce the count.
- **Field errors:** the title message has an id; the input gets `aria-invalid="true"` and `aria-describedby` that id. The message starts with an icon (`aria-hidden`) and is written text, so the error does not depend on red colour or a red border.
- **Form messages (409, save failure):** a `role="alert"` region inside the form, above the button, so the message is announced when it appears. It uses text and an icon, not colour alone.
- **Load failure and empty list:** plain text in the list area, readable without colour. The load failure uses `role="status"`, which is announced on load but does not interrupt.
- **Focus after each action:**
  - Successful add: focus goes to "Title" (now empty), ready for the next task. `Task added.` is announced through the polite status region.
  - Title error (client or 422): focus goes to "Title", which carries the message through `aria-describedby`.
  - 409 or save failure: focus stays on "Add task" (re-enabled). The alert region announces the message, and the values are still in the fields.
  - While submitting, the disabled button keeps its place. Focus is not moved until the answer arrives.
- **Contrast and motion:** reuse the existing tokens (`--text`, `--muted` on `--surface`) and the global `:focus-visible` ring. No new animation. A newly added row appears without motion, which respects `prefers-reduced-motion`.
