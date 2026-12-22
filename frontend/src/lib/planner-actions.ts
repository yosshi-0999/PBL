"use server";

import { backendFetch, getPlanner, toErrorMessage } from "./api";
import type { PlannerData, ScheduleInput, TaskInput } from "./planner-types";

// 予定・タスクの追加・変更・削除。画面（Client Component）から呼ぶ Server Action。
// 成功したら最新の予定・タスクを返すので、画面はそれで表示を更新する。

export type PlannerResult = { ok: true; data: PlannerData } | { ok: false; error: string };

async function run(change: () => Promise<unknown>): Promise<PlannerResult> {
  try {
    await change();
    return { ok: true, data: await getPlanner() };
  } catch (error) {
    return { ok: false, error: toErrorMessage(error) };
  }
}

const json = (method: string, body?: unknown): RequestInit => ({
  method,
  body: body === undefined ? undefined : JSON.stringify(body),
});

export async function saveSchedule(id: number | null, input: ScheduleInput) {
  return run(() =>
    id === null
      ? backendFetch("/api/schedules", json("POST", input))
      : backendFetch(`/api/schedules/${id}`, json("PATCH", input)),
  );
}

export async function deleteSchedule(id: number) {
  return run(() => backendFetch(`/api/schedules/${id}`, json("DELETE")));
}

export async function saveTask(id: number | null, input: TaskInput) {
  return run(() =>
    id === null
      ? backendFetch("/api/tasks", json("POST", input))
      : backendFetch(`/api/tasks/${id}`, json("PATCH", input)),
  );
}

export async function setTaskDone(id: number, done: boolean) {
  return run(() => backendFetch(`/api/tasks/${id}`, json("PATCH", { done })));
}

export async function deleteTask(id: number) {
  return run(() => backendFetch(`/api/tasks/${id}`, json("DELETE")));
}
