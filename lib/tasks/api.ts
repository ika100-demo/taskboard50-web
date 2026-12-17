import { logger } from "@/lib/logger";

import { interpretCreateResponse, parseTaskList } from "./interpret";
import { MESSAGES } from "./types";
import type { ListResult, SaveResult, TaskInput } from "./types";

const TIMEOUT_MS = 5000;

type Op = "list_tasks" | "create_task";

type Outcome = { status: number; body: unknown } | undefined;

function baseUrl(op: Op): string | undefined {
  const raw = process.env.API_URL;
  if (!raw) {
    logger.error("task api not configured", { op, error: "API_URL is not set" });
    return undefined;
  }
  return raw.endsWith("/") ? raw.slice(0, -1) : raw;
}

/** One request, no retry. undefined means network error, timeout or a body that is not JSON. */
async function call(op: Op, url: string, init: RequestInit): Promise<Outcome> {
  try {
    const response = await fetch(url, { ...init, cache: "no-store", signal: AbortSignal.timeout(TIMEOUT_MS) });
    let body: unknown;
    try {
      body = await response.json();
    } catch (error) {
      if (error instanceof SyntaxError) {
        logger.error("task api returned a body that is not JSON", { op, status: response.status });
        return undefined;
      }
      throw error;
    }
    if (response.status < 200 || response.status > 299) {
      logger.warn("task api returned an error status", { op, status: response.status });
    }
    return { status: response.status, body };
  } catch (error) {
    logger.error("task api request failed", {
      op,
      error: error instanceof Error ? error.name : "unknown",
    });
    return undefined;
  }
}

export async function listTasks(): Promise<ListResult> {
  const base = baseUrl("list_tasks");
  if (base === undefined) return { ok: false };
  const outcome = await call("list_tasks", `${base}/tasks`, { method: "GET" });
  if (!outcome) return { ok: false };
  return parseTaskList(outcome.status, outcome.body);
}

export async function createTask(input: TaskInput): Promise<SaveResult> {
  const base = baseUrl("create_task");
  if (base === undefined) return { ok: false, fieldErrors: {}, formError: MESSAGES.saveFailed };
  const outcome = await call("create_task", `${base}/tasks`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ title: input.title, due_date: input.due_date || null }),
  });
  if (!outcome) return { ok: false, fieldErrors: {}, formError: MESSAGES.saveFailed };
  return interpretCreateResponse(outcome.status, outcome.body);
}
