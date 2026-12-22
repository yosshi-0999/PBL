// コーデ提案（POST /api/suggestions）の型。サーバーと画面の両方から使う

import type { TagOption } from "./planner-types";

export type DayWeather = {
  maxTemp: number | null; // 最高気温（℃）
  minTemp: number | null; // 最低気温（℃）。表示だけに使う
  precipitation: number | null; // 降水確率（%）
};

export type SuggestionRequest = {
  date: string; // YYYY-MM-DD
  items: { id: string; category: string; tagIds: number[] }[];
  sceneTagIds?: number[]; // 省くと、その日の予定・タスクの場面を使う
  weather: { maxTemp: number | null; precipitation: number | null } | null;
};

export type SuggestionReason = { label: string; score?: number; forbidden?: boolean };

export type ItemSuggestion = {
  id: string;
  score: number;
  forbidden: boolean;
  reasons: SuggestionReason[];
};

export type SuggestionResponse = {
  date: string;
  scenes: TagOption[];
  weather: SuggestionRequest["weather"];
  items: ItemSuggestion[]; // 点数の高い順。禁止の服は最後
};
