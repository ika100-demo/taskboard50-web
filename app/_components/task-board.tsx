"use client";

import { useEffect, useId, useRef, useState } from "react";
import type { FormEvent } from "react";

import { MESSAGES } from "@/lib/tasks/types";
import type { SaveResult, Task, TaskInput } from "@/lib/tasks/types";
import { validateTaskInput } from "@/lib/tasks/validate";

export interface TaskBoardProps {
  /** null = the load failed (AC-001.6). */
  initialTasks: Task[] | null;
  save: (input: TaskInput) => Promise<SaveResult>;
}

function WarningIcon() {
  return (
    <svg
      aria-hidden="true"
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </svg>
  );
}

export function TaskBoard({ initialTasks, save }: TaskBoardProps) {
  const [tasks, setTasks] = useState<Task[]>(initialTasks ?? []);
  const loadFailed = initialTasks === null;
  const [title, setTitle] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [titleError, setTitleError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const titleRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const pendingButtonFocus = useRef(false);
  const formHeadingId = useId();
  const listHeadingId = useId();

  // The button is disabled while saving, so it loses focus; give it back once it is enabled again.
  useEffect(() => {
    if (!saving && pendingButtonFocus.current) {
      pendingButtonFocus.current = false;
      buttonRef.current?.focus();
    }
  }, [saving]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setTitleError(null);
    setFormError(null);
    setStatus(null);

    const input: TaskInput = { title, due_date: dueDate === "" ? null : dueDate };
    const invalid = validateTaskInput({ ...input });
    if (invalid.title) {
      setTitleError(invalid.title);
      titleRef.current?.focus();
      return;
    }

    setSaving(true);
    let result: SaveResult;
    try {
      result = await save(input);
    } catch {
      result = { ok: false, fieldErrors: {}, formError: MESSAGES.saveFailed };
    }

    if (result.ok) {
      setTasks((prev) => [...prev, result.task]);
      setTitle("");
      setDueDate("");
      setStatus(MESSAGES.added);
      setSaving(false);
      titleRef.current?.focus();
      return;
    }
    if (result.fieldErrors.title) {
      setTitleError(result.fieldErrors.title);
      setSaving(false);
      titleRef.current?.focus();
      return;
    }
    setFormError(result.formError ?? MESSAGES.saveFailed);
    pendingButtonFocus.current = true;
    setSaving(false);
  }

  return (
    <>
      <section className="section" aria-labelledby={formHeadingId}>
        <h2 id={formHeadingId} className="board-heading">
          Add a task
        </h2>
        <form className="panel" noValidate aria-busy={saving} onSubmit={onSubmit}>
          <div className="field">
            <label htmlFor="task-title" className="field-label">
              Title
            </label>
            <input
              ref={titleRef}
              id="task-title"
              name="title"
              type="text"
              className="field-input"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              aria-invalid={titleError ? true : undefined}
              aria-describedby={titleError ? "task-title-error" : undefined}
            />
            {titleError ? (
              <p className="field-error">
                <WarningIcon /> <span id="task-title-error">{titleError}</span>
              </p>
            ) : null}
          </div>
          <div className="field">
            <label htmlFor="task-due-date" className="field-label">
              Due date (optional)
            </label>
            <input
              id="task-due-date"
              name="due_date"
              type="date"
              className="field-input"
              value={dueDate}
              onChange={(e) => setDueDate(e.target.value)}
            />
          </div>
          {formError ? (
            <p role="alert" className="form-message">
              <WarningIcon /> <span>{formError}</span>
            </p>
          ) : null}
          <div>
            <button ref={buttonRef} type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Adding…" : "Add task"}
            </button>
          </div>
          {status ? (
            <p role="status" className="visually-hidden">
              {status}
            </p>
          ) : null}
        </form>
      </section>

      <section className="section" aria-labelledby={listHeadingId}>
        <h2 id={listHeadingId} className="board-heading">
          Your tasks
        </h2>
        <div className="panel">
          {loadFailed ? (
            <p role="status" className="form-message">
              <WarningIcon /> <span>{MESSAGES.loadFailed}</span>
            </p>
          ) : null}
          {tasks.length > 0 ? (
            <ol aria-labelledby={listHeadingId} className="task-list">
              {tasks.map((task) => (
                <li key={task.id} className="task-row">
                  <span className="task-title">{task.title}</span>
                  {task.due_date ? (
                    <time dateTime={task.due_date} className="task-due">
                      {task.due_date}
                    </time>
                  ) : (
                    <span className="task-due task-due-none">{MESSAGES.noDueDate}</span>
                  )}
                </li>
              ))}
            </ol>
          ) : loadFailed ? null : (
            <p className="task-empty">{MESSAGES.empty}</p>
          )}
        </div>
      </section>
    </>
  );
}
