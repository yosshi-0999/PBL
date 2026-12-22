import { test } from "node:test";
import assert from "node:assert/strict";
import {
  isoToJst,
  jstToIso,
  parseId,
  parseSceneTagIds,
  scheduleFromRow,
  scheduleInput,
  taskFromRow,
  taskInput,
} from "../src/lib/planner.js";

test("日本時間の日付・時刻を UTC の時刻に変換し、元に戻せる", () => {
  assert.equal(jstToIso("2026-12-22", "09:00"), "2026-12-22T00:00:00.000Z");
  assert.equal(jstToIso("2026-12-22"), "2026-12-21T15:00:00.000Z"); // 時刻なしは 0:00（日本時間）
  assert.deepEqual(isoToJst("2026-12-21T15:00:00.000Z"), { date: "2026-12-22", time: "00:00" });
});

test("存在しない日付や形式の違う値は null", () => {
  assert.equal(jstToIso("2026-02-30"), null);
  assert.equal(jstToIso("2026/12/22"), null);
  assert.equal(jstToIso("2026-12-22", "25:00"), null);
  assert.equal(jstToIso("2026-12-22", "9:00"), null);
});

test("予定：時刻ありの入力を DB の値にする", () => {
  const result = scheduleInput({ title: " 大学の授業 ", date: "2026-12-22", time: "09:00", memo: "" });
  assert.deepEqual(result.value, {
    title: "大学の授業",
    starts_at: "2026-12-22T00:00:00.000Z",
    is_all_day: false,
    memo: null,
  });
});

test("予定：時刻なしは終日の予定になる", () => {
  const result = scheduleInput({ title: "旅行", date: "2026-12-24", time: "" });
  assert.equal(result.value.is_all_day, true);
  assert.equal(result.value.starts_at, "2026-12-23T15:00:00.000Z");
});

test("予定：予定名がない・日付がおかしいときはエラー", () => {
  assert.ok(scheduleInput({ title: "  ", date: "2026-12-22" }).error);
  assert.ok(scheduleInput({ title: "授業", date: "" }).error);
  assert.ok(scheduleInput({ title: "あ".repeat(101), date: "2026-12-22" }).error);
  assert.ok(scheduleInput().error);
});

test("予定：DB の行を画面の形にする（終日なら time は null）", () => {
  const row = { id: 1, title: "授業", starts_at: "2026-12-22T00:00:00+00:00", is_all_day: false, memo: null };
  assert.deepEqual(scheduleFromRow(row), {
    id: 1,
    title: "授業",
    date: "2026-12-22",
    time: "09:00",
    endDate: "",
    endTime: "",
    location: "",
    memo: "",
    sceneTagIds: [],
  });
  assert.equal(scheduleFromRow({ ...row, is_all_day: true }).time, null);
  assert.deepEqual(scheduleFromRow(row, [6, 7]).sceneTagIds, [6, 7]);
});

test("タスク：追加の入力。優先度を省略すると normal", () => {
  const result = taskInput({ title: "レポートを提出する", due: "2026-12-25" });
  assert.deepEqual(result.value, {
    title: "レポートを提出する",
    due_at: "2026-12-24T15:00:00.000Z",
    priority: "normal",
  });
  assert.equal(taskInput({ title: "期限なし" }).value.due_at, null);
});

test("タスク：完了の切り替えだけを送れる（partial）", () => {
  const now = new Date("2026-12-22T03:00:00.000Z");
  assert.deepEqual(taskInput({ done: true }, { partial: true, now }).value, { completed_at: now.toISOString() });
  assert.deepEqual(taskInput({ done: false }, { partial: true }).value, { completed_at: null });
});

test("タスク：おかしい値はエラー", () => {
  assert.ok(taskInput({ title: "" }).error);
  assert.ok(taskInput({ title: "a", priority: "urgent" }).error);
  assert.ok(taskInput({ title: "a", due: "12/25" }).error);
  assert.ok(taskInput({ done: "yes" }, { partial: true }).error);
  assert.ok(taskInput({}, { partial: true }).error);
});

test("タスク：DB の行を画面の形にする", () => {
  const row = { id: 3, title: "持ち物", due_at: "2026-12-24T15:00:00+00:00", priority: "high", completed_at: null };
  assert.deepEqual(taskFromRow(row), {
    id: 3,
    title: "持ち物",
    due: "2026-12-25",
    priority: "high",
    done: false,
    scheduleId: null,
    memo: "",
    sceneTagIds: [],
  });
  assert.equal(taskFromRow({ ...row, due_at: null, completed_at: "2026-12-22T00:00:00Z" }).done, true);
});

test("場面タグ：id の配列だけ受け付け、重複はまとめる。省略なら undefined（変更しない）", () => {
  assert.deepEqual(parseSceneTagIds([3, 3, 7]), { tagIds: [3, 7] });
  assert.deepEqual(parseSceneTagIds([]), { tagIds: [] });
  assert.deepEqual(parseSceneTagIds(undefined), { tagIds: undefined });
  assert.ok(parseSceneTagIds("3").error);
  assert.ok(parseSceneTagIds([0]).error);
  assert.ok(parseSceneTagIds(["3"]).error);
  assert.ok(parseSceneTagIds([1, 2, 3, 4, 5, 6]).error);
});

test("id は正の整数だけ受け付ける", () => {
  assert.equal(parseId("12"), 12);
  assert.equal(parseId("0"), null);
  assert.equal(parseId("abc"), null);
  assert.equal(parseId("1.5"), null);
});

test("予定の場所と終了日時を保存する", () => {
  const input = { title: "授業", date: "2026-12-22", time: "09:00", endDate: "2026-12-22", endTime: "10:30", location: "教室" };
  assert.equal(scheduleInput(input).value.ends_at, "2026-12-22T01:30:00.000Z");
  assert.equal(scheduleInput(input).value.location, "教室");
  assert.ok(scheduleInput({ ...input, endTime: "08:00" }).error);
  assert.ok(scheduleInput({ ...input, location: "あ".repeat(101) }).error);
});

test("タスクの関連予定とメモを保存する", () => {
  assert.deepEqual(taskInput({ scheduleId: null, memo: "" }, { partial: true }).value, { schedule_id: null, memo: null });
  assert.equal(taskInput({ title: "準備", scheduleId: 2, memo: "資料" }).value.schedule_id, 2);
  assert.ok(taskInput({ title: "準備", scheduleId: -1 }).error);
  assert.ok(taskInput({ title: "準備", memo: "あ".repeat(1001) }).error);
});
