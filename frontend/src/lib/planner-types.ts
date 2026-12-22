// 予定・タスクの型。サーバー（api.ts）と画面（Client Component）の両方から使う

export type Priority = "high" | "normal" | "low";

export const PRIORITY_LABELS: Record<Priority, string> = { high: "高", normal: "通常", low: "低" };

// 画面で選ぶタグ（場面・服の種類）
export type TagOption = { id: number; name: string };

export type Schedule = {
  id: number;
  title: string;
  date: string; // 日本時間の日付（YYYY-MM-DD）
  time: string | null; // 日本時間の時刻（HH:MM）。終日なら null
  endDate: string;
  endTime: string;
  location: string;
  memo: string;
  sceneTagIds: number[]; // 付けた場面タグ
};

export type Task = {
  id: number;
  title: string;
  due: string | null; // 期限の日付（YYYY-MM-DD）。なければ null
  priority: Priority;
  done: boolean;
  scheduleId: number | null;
  memo: string;
  sceneTagIds: number[]; // 付けた場面タグ
};

export type ScheduleInput = { title: string; date: string; time: string; endDate: string; endTime: string; location: string; memo: string; sceneTagIds: number[] };
export type TaskInput = { title: string; due: string; priority: Priority; scheduleId: number | null; memo: string; sceneTagIds: number[] };

export type PlannerData = { schedules: Schedule[]; tasks: Task[] };

// 予定・タスクに付けられる場面の数（バックエンドの MAX_SCENE_TAGS と同じ）
export const MAX_SCENE_TAGS = 5;
