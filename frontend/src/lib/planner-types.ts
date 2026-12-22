// 予定・タスクの型。サーバー（api.ts）と画面（Client Component）の両方から使う

export type Priority = "high" | "normal" | "low";

export const PRIORITY_LABELS: Record<Priority, string> = { high: "高", normal: "通常", low: "低" };

export type Schedule = {
  id: number;
  title: string;
  date: string; // 日本時間の日付（YYYY-MM-DD）
  time: string | null; // 日本時間の時刻（HH:MM）。終日なら null
  memo: string;
};

export type Task = {
  id: number;
  title: string;
  due: string | null; // 期限の日付（YYYY-MM-DD）。なければ null
  priority: Priority;
  done: boolean;
};

export type ScheduleInput = { title: string; date: string; time: string; memo: string };
export type TaskInput = { title: string; due: string; priority: Priority };

export type PlannerData = { schedules: Schedule[]; tasks: Task[] };
