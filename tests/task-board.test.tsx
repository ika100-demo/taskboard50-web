import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { TaskBoard } from "@/app/_components/task-board";
import type { SaveResult, Task, TaskInput } from "@/lib/tasks/types";

const tasks: Task[] = [
  { id: 1, title: "A", due_date: "2027-01-15" },
  { id: 2, title: "B", due_date: null },
  { id: 3, title: "C", due_date: null },
];

const neverSave = async (): Promise<SaveResult> => {
  throw new Error("save must not be called");
};

function titleInput(): HTMLInputElement {
  return screen.getByLabelText("Title") as HTMLInputElement;
}

function dateInput(): HTMLInputElement {
  return screen.getByLabelText("Due date (optional)") as HTMLInputElement;
}

function fill(title: string, date = "") {
  fireEvent.change(titleInput(), { target: { value: title } });
  if (date) fireEvent.change(dateInput(), { target: { value: date } });
}

/** Each row's text without its due-date text: the exact title, so "AB" or "Task B" does not pass for "B". */
function rowTitles(items: HTMLElement[], dates: string[]): string[] {
  return items.map((item, i) => (item.textContent ?? "").replace(dates[i], "").trim());
}

function submit() {
  fireEvent.click(screen.getByRole("button", { name: "Add task" }));
}

describe("TaskBoard list", () => {
  it("AC-001.1 shows the tasks in order with title and due date or No due date", () => {
    render(<TaskBoard initialTasks={tasks} save={neverSave} />);
    const list = within(screen.getByRole("region", { name: "Your tasks" })).getByRole("list");
    const items = within(list).getAllByRole("listitem");
    expect(items).toHaveLength(3);
    expect(rowTitles(items, ["2027-01-15", "No due date", "No due date"])).toEqual(["A", "B", "C"]);
    expect(items[0]).toHaveTextContent("2027-01-15");
    expect(items[0].querySelector("time")).toHaveAttribute("datetime", "2027-01-15");
    expect(items[1]).toHaveTextContent("No due date");
    expect(items[2]).toHaveTextContent("No due date");
    expect(screen.queryByText("No tasks yet")).not.toBeInTheDocument();
  });

  it("AC-001.1 renders a title as text, never as HTML", () => {
    render(<TaskBoard initialTasks={[{ id: 1, title: "<b>bold</b>", due_date: null }]} save={neverSave} />);
    expect(screen.getByText("<b>bold</b>")).toBeInTheDocument();
  });

  it("AC-001.2 shows No tasks yet and the form with a title field and a date input", () => {
    render(<TaskBoard initialTasks={[]} save={neverSave} />);
    expect(screen.getByText("No tasks yet")).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "Add a task" })).toBeInTheDocument();
    expect(titleInput()).toHaveAttribute("name", "title");
    expect(dateInput()).toHaveAttribute("type", "date");
    expect(dateInput()).toHaveAttribute("name", "due_date");
    expect(screen.getByRole("button", { name: "Add task" })).toBeInTheDocument();
  });

  it("AC-001.6 shows the load failure and still offers the form", () => {
    render(<TaskBoard initialTasks={null} save={neverSave} />);
    expect(screen.getByRole("status")).toHaveTextContent("Tasks could not be loaded. Try again later.");
    expect(screen.queryByText("No tasks yet")).not.toBeInTheDocument();
    expect(titleInput()).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Add task" })).toBeEnabled();
  });
});

describe("TaskBoard adding", () => {
  it("AC-001.3 sends the typed title and date, appends the task, clears both fields and refocuses Title", async () => {
    // The API assigns the id and may normalise the title: the board shows what comes back, not what was typed.
    const save = vi.fn(async (): Promise<SaveResult> => ({
      ok: true,
      task: { id: 42, title: "Buy milk (saved)", due_date: "2027-02-01" },
    }));
    render(<TaskBoard initialTasks={tasks} save={save} />);
    fill("Buy milk", "2027-02-01");
    submit();

    await waitFor(() => expect(within(screen.getByRole("list")).getAllByRole("listitem")).toHaveLength(4));
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith({ title: "Buy milk", due_date: "2027-02-01" });
    const items = within(screen.getByRole("list")).getAllByRole("listitem");
    expect(rowTitles(items.slice(3), ["2027-02-01"])).toEqual(["Buy milk (saved)"]);
    expect(items[3]).toHaveTextContent("2027-02-01");
    expect(screen.queryByText("Buy milk")).not.toBeInTheDocument();
    await waitFor(() => expect(titleInput()).toHaveValue(""));
    expect(dateInput()).toHaveValue("");
    await waitFor(() => expect(titleInput()).toHaveFocus());
    expect(await screen.findByText("Task added.")).toBeInTheDocument();
  });

  it("AC-001.3 sends null for an empty due date", async () => {
    const save = vi.fn(async (input: TaskInput): Promise<SaveResult> => ({
      ok: true,
      task: { id: 4, title: input.title, due_date: input.due_date },
    }));
    render(<TaskBoard initialTasks={[]} save={save} />);
    fill("Buy milk");
    submit();
    await waitFor(() => expect(save).toHaveBeenCalledWith({ title: "Buy milk", due_date: null }));
    expect(await screen.findByRole("list")).toBeInTheDocument();
    expect(screen.queryByText("No tasks yet")).not.toBeInTheDocument();
    expect(screen.getByRole("listitem")).toHaveTextContent("No due date");
  });

  it("AC-001.3 disables the button and shows Adding… while the request runs", async () => {
    let resolve: (r: SaveResult) => void = () => {};
    const save = vi.fn(() => new Promise<SaveResult>((r) => (resolve = r)));
    render(<TaskBoard initialTasks={[]} save={save} />);
    fill("Buy milk");
    submit();
    const busy = await screen.findByRole("button", { name: "Adding…" });
    expect(busy).toBeDisabled();
    resolve({ ok: true, task: { id: 1, title: "Buy milk", due_date: null } });
    expect(await screen.findByRole("button", { name: "Add task" })).toBeEnabled();
  });

  it("AC-001.6 keeps the load-failure text above a task added after a failed load", async () => {
    const save = vi.fn(async (): Promise<SaveResult> => ({
      ok: true,
      task: { id: 9, title: "Buy milk", due_date: null },
    }));
    render(<TaskBoard initialTasks={null} save={save} />);
    fill("Buy milk");
    submit();
    expect(await screen.findByRole("listitem")).toHaveTextContent("Buy milk");
    const failure = screen.getByText("Tasks could not be loaded. Try again later.");
    expect(failure.compareDocumentPosition(screen.getByRole("list")) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });
});

describe("TaskBoard client validation", () => {
  const cases: [string, string, string][] = [
    ["empty", "", "Enter a title."],
    ["whitespace-only", "    ", "Enter a title."],
    ["longer than 200 characters", "a".repeat(201), "The title can be at most 200 characters."],
  ];

  for (const [label, title, message] of cases) {
    it(`AC-001.4 a ${label} title shows a message at the title field, sends nothing and keeps the values`, async () => {
      const save = vi.fn(neverSave);
      render(<TaskBoard initialTasks={tasks} save={save} />);
      fill(title, "2027-03-03");
      submit();

      const error = await screen.findByText(message);
      expect(error).toHaveAttribute("id", "task-title-error");
      expect(titleInput()).toHaveAttribute("aria-invalid", "true");
      expect(titleInput()).toHaveAttribute("aria-describedby", "task-title-error");
      await waitFor(() => expect(titleInput()).toHaveFocus());
      expect(save).not.toHaveBeenCalled();
      expect(titleInput()).toHaveValue(title);
      expect(dateInput()).toHaveValue("2027-03-03");
      expect(within(screen.getByRole("list")).getAllByRole("listitem")).toHaveLength(3);
    });
  }

  it("AC-001.4 accepts a title of exactly 200 characters", async () => {
    const save = vi.fn(async (input: TaskInput): Promise<SaveResult> => ({
      ok: true,
      task: { id: 1, title: input.title, due_date: null },
    }));
    render(<TaskBoard initialTasks={[]} save={save} />);
    fill("a".repeat(200));
    submit();
    await waitFor(() => expect(save).toHaveBeenCalledTimes(1));
  });

  it("AC-001.4 clears the title message on the next valid submit", async () => {
    const save = vi.fn(async (input: TaskInput): Promise<SaveResult> => ({
      ok: true,
      task: { id: 1, title: input.title, due_date: null },
    }));
    render(<TaskBoard initialTasks={[]} save={save} />);
    submit();
    await screen.findByText("Enter a title.");
    fill("Fixed");
    submit();
    await waitFor(() => expect(screen.queryByText("Enter a title.")).not.toBeInTheDocument());
  });
});

describe("TaskBoard API errors", () => {
  it("AC-001.5 shows the title message for a 422 on title and keeps the values", async () => {
    const save = vi.fn(async (): Promise<SaveResult> => ({
      ok: false,
      fieldErrors: { title: "Enter a title." },
    }));
    render(<TaskBoard initialTasks={[]} save={save} />);
    fill("Buy milk", "2027-04-04");
    submit();
    const error = await screen.findByText("Enter a title.");
    expect(error).toHaveAttribute("id", "task-title-error");
    expect(titleInput()).toHaveAttribute("aria-invalid", "true");
    await waitFor(() => expect(titleInput()).toHaveFocus());
    expect(titleInput()).toHaveValue("Buy milk");
    expect(dateInput()).toHaveValue("2027-04-04");
  });

  it("AC-001.7 shows the save failure in the form and keeps the values", async () => {
    const save = vi.fn(async (): Promise<SaveResult> => ({
      ok: false,
      fieldErrors: {},
      formError: "The task could not be saved. Try again.",
    }));
    render(<TaskBoard initialTasks={tasks} save={save} />);
    fill("Buy milk", "2027-04-04");
    submit();
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("The task could not be saved. Try again.");
    expect(titleInput()).toHaveValue("Buy milk");
    expect(dateInput()).toHaveValue("2027-04-04");
    expect(within(screen.getByRole("list")).getAllByRole("listitem")).toHaveLength(3);
    expect(screen.getByRole("button", { name: "Add task" })).toBeEnabled();
  });

  it("AC-001.7 shows the save failure when the server action itself rejects", async () => {
    const save = vi.fn(async (): Promise<SaveResult> => {
      throw new Error("network down");
    });
    render(<TaskBoard initialTasks={[]} save={save} />);
    fill("Buy milk", "2027-04-04");
    submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("The task could not be saved. Try again.");
    expect(titleInput()).toHaveValue("Buy milk");
    expect(dateInput()).toHaveValue("2027-04-04");
    expect(await screen.findByRole("button", { name: "Add task" })).toBeEnabled();
  });

  it("AC-001.7 clears the previous form message on a new submit", async () => {
    const save = vi
      .fn<(input: TaskInput) => Promise<SaveResult>>()
      .mockResolvedValueOnce({ ok: false, fieldErrors: {}, formError: "The task could not be saved. Try again." })
      .mockResolvedValueOnce({ ok: true, task: { id: 1, title: "Buy milk", due_date: null } });
    render(<TaskBoard initialTasks={[]} save={save} />);
    fill("Buy milk");
    submit();
    await screen.findByRole("alert");
    submit();
    await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
    expect(await screen.findByRole("listitem")).toHaveTextContent("Buy milk");
  });

  it("AC-001.8 shows the 409 message in the form and keeps the values", async () => {
    const save = vi.fn(async (): Promise<SaveResult> => ({
      ok: false,
      fieldErrors: {},
      formError: "Task limit of 10,000 reached",
    }));
    render(<TaskBoard initialTasks={tasks} save={save} />);
    fill("Buy milk", "2027-04-04");
    submit();
    expect(await screen.findByRole("alert")).toHaveTextContent("Task limit of 10,000 reached");
    expect(titleInput()).toHaveValue("Buy milk");
    expect(dateInput()).toHaveValue("2027-04-04");
    expect(within(screen.getByRole("list")).getAllByRole("listitem")).toHaveLength(3);
  });
});
