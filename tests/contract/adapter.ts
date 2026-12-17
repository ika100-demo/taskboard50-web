// Project-owned: wires the contract check (tests/contract.test.ts) to the task form (spec 110).
import { createElement } from "react";
import { expect } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { TaskBoard } from "@/app/_components/task-board";
import type { ContractAdapter } from "@/lib/contract/engine";
import { interpretCreateResponse } from "@/lib/tasks/interpret";
import { validateTaskInput } from "@/lib/tasks/validate";

/** The contract feeds `loc` as the plain dotted field name; the API sends it as a path (["body", "title"]). */
function asApiBody(body: unknown): unknown {
  if (typeof body !== "object" || body === null || !("detail" in body) || !Array.isArray(body.detail)) return body;
  const detail = body.detail.map((entry: unknown) =>
    typeof entry === "object" && entry !== null && "loc" in entry && typeof entry.loc === "string"
      ? { ...entry, loc: ["body", ...entry.loc.split(".")] }
      : entry,
  );
  return { ...body, detail };
}

export const adapter: ContractAdapter = {
  base: () => ({ title: "Buy milk", due_date: null }),
  validate: (_endpoint, body) => validateTaskInput(body),
  showResponse: async (_endpoint, response) => {
    cleanup();
    render(
      createElement(TaskBoard, {
        initialTasks: [],
        save: async () => interpretCreateResponse(response.status, asApiBody(response.body)),
      }),
    );
    fireEvent.change(screen.getByLabelText("Title"), { target: { value: "Buy milk" } });
    fireEvent.click(screen.getByRole("button", { name: "Add task" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Add task" })).toBeEnabled());
    const titleError = document.getElementById("task-title-error")?.textContent?.trim();
    const form = screen.queryByRole("alert")?.textContent?.trim();
    const fields: Record<string, string> = titleError ? { title: titleError } : {};
    return { fields, form: form || undefined };
  },
};
