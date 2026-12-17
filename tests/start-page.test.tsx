import { render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import StartPage from "@/app/page";

function json(status: number, body: unknown): Response {
  return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(() => {
  process.env.API_URL = "http://task-api.test";
  fetchMock = vi.fn();
  vi.stubGlobal("fetch", fetchMock);
  vi.spyOn(process.stdout, "write").mockImplementation(() => true);
  vi.spyOn(process.stderr, "write").mockImplementation(() => true);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  delete process.env.API_URL;
});

async function renderPage() {
  // An async Server Component is a function: await it, then render the element it returns.
  render(await StartPage());
}

describe("start page", () => {
  it("AC-001.1 fetches GET API_URL/tasks and shows A, B, C in order with their due dates", async () => {
    fetchMock.mockResolvedValue(
      json(200, [
        { id: 1, title: "A", due_date: "2027-01-15" },
        { id: 2, title: "B", due_date: null },
        { id: 3, title: "C", due_date: null },
      ]),
    );
    await renderPage();
    expect(String(fetchMock.mock.calls[0][0])).toBe("http://task-api.test/tasks");
    expect(screen.getByRole("main")).toHaveAttribute("id", "main-content");
    expect(screen.getByRole("heading", { level: 1, name: "Tasks" })).toBeInTheDocument();
    const items = within(screen.getByRole("list")).getAllByRole("listitem");
    // The row's text without its due-date text is the exact title ("AB" or "Task B" must not pass).
    const dates = ["2027-01-15", "No due date", "No due date"];
    expect(items.map((item, i) => (item.textContent ?? "").replace(dates[i], "").trim())).toEqual(["A", "B", "C"]);
    expect(items[0]).toHaveTextContent("2027-01-15");
    expect(items[1]).toHaveTextContent("No due date");
    expect(items[2]).toHaveTextContent("No due date");
  });

  it("AC-001.2 shows No tasks yet and the form when the API returns []", async () => {
    fetchMock.mockResolvedValue(json(200, []));
    await renderPage();
    expect(screen.getByText("No tasks yet")).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toBeInTheDocument();
    expect(screen.getByLabelText("Due date (optional)")).toHaveAttribute("type", "date");
  });

  it("AC-001.6 loads with the failure text when the API cannot be reached", async () => {
    fetchMock.mockRejectedValue(new TypeError("fetch failed"));
    await renderPage();
    expect(screen.getByText("Tasks could not be loaded. Try again later.")).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toBeInTheDocument();
  });

  it("AC-001.6 loads with the failure text when the API times out", async () => {
    fetchMock.mockRejectedValue(new DOMException("The operation timed out.", "TimeoutError"));
    await renderPage();
    expect(screen.getByText("Tasks could not be loaded. Try again later.")).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toBeInTheDocument();
  });

  it.each([503, 500, 404])("AC-001.6 loads with the failure text when GET /tasks answers %i", async (status) => {
    fetchMock.mockResolvedValueOnce(json(status, { detail: "Tasks are temporarily unavailable. Try again later." }));
    await renderPage();
    expect(screen.getByText("Tasks could not be loaded. Try again later.")).toBeInTheDocument();
    expect(screen.getByLabelText("Title")).toBeInTheDocument();
    expect(screen.queryByText("No tasks yet")).not.toBeInTheDocument();
  });

  it("AC-001.6 loads with the failure text when API_URL is not set", async () => {
    delete process.env.API_URL;
    await renderPage();
    expect(screen.getByText("Tasks could not be loaded. Try again later.")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
