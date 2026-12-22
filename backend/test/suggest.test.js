import { test } from "node:test";
import assert from "node:assert/strict";
import { scenesForDate, scoreSuggestions, suggestionInput, weatherScore } from "../src/lib/suggest.js";

// テスト用のタグ（DB のシステムタグと同じ名前）
const INTERVIEW = 3; // 場面: 面接
const CLASS = 6; // 場面: 授業
const SUIT = 101; // 服: スーツ
const TSHIRT = 104; // 服: Tシャツ
const HOODIE = 105; // 服: パーカー
const SNEAKERS = 109; // 服: スニーカー
const LEATHER = 110; // 服: 革靴

const tagNames = new Map([
  [INTERVIEW, "面接"],
  [CLASS, "授業"],
  [SUIT, "スーツ"],
  [TSHIRT, "Tシャツ"],
  [HOODIE, "パーカー"],
  [SNEAKERS, "スニーカー"],
  [LEATHER, "革靴"],
]);

const compatRows = [
  { taskTagId: INTERVIEW, fashionTagId: SUIT, score: 5 },
  { taskTagId: INTERVIEW, fashionTagId: TSHIRT, score: -3 },
  { taskTagId: INTERVIEW, fashionTagId: HOODIE, score: -5, isForbidden: true },
  { taskTagId: CLASS, fashionTagId: TSHIRT, score: 2 },
  { taskTagId: CLASS, fashionTagId: HOODIE, score: 2 },
];

const items = [
  { id: "tee", category: "トップス", tagIds: [TSHIRT] },
  { id: "suit", category: "トップス", tagIds: [SUIT] },
  { id: "hoodie", category: "トップス", tagIds: [HOODIE] },
  { id: "coat", category: "アウター", tagIds: [] },
  { id: "plain", category: "ボトムス", tagIds: [] },
];

test("天気：暑い日は Tシャツに加点し、アウターは外す", () => {
  const hot = { maxTemp: 28, precipitation: 10 };
  assert.deepEqual(weatherScore({ category: "トップス", tagNames: ["Tシャツ"] }, hot), {
    score: 2,
    forbidden: false,
    reasons: [{ label: "最高気温25℃以上 × Tシャツ", score: 2 }],
  });
  assert.equal(weatherScore({ category: "アウター", tagNames: [] }, hot).forbidden, true);
});

test("天気：寒い日はアウターに加点、雨の日は革靴を減点", () => {
  const coldRain = { maxTemp: 8, precipitation: 70 };
  assert.equal(weatherScore({ category: "アウター", tagNames: [] }, coldRain).score, 3);
  assert.equal(weatherScore({ category: "トップス", tagNames: ["Tシャツ"] }, coldRain).score, -2);
  assert.equal(weatherScore({ category: "靴", tagNames: ["革靴"] }, coldRain).score, -2);
  assert.equal(weatherScore({ category: "靴", tagNames: ["スニーカー"] }, coldRain).score, 1);
});

test("天気：わからなければ点数は付けない", () => {
  assert.deepEqual(weatherScore({ category: "アウター", tagNames: [] }, null), { score: 0, forbidden: false, reasons: [] });
  const unknown = { maxTemp: null, precipitation: null };
  assert.equal(weatherScore({ category: "アウター", tagNames: [] }, unknown).score, 0);
});

test("提案：面接の日はスーツが1位、禁止のパーカーは最後", () => {
  const result = scoreSuggestions({ sceneTagIds: [INTERVIEW], items, compatRows, tagNames, weather: null });
  assert.deepEqual(
    result.map((r) => [r.id, r.score, r.forbidden]),
    [
      ["suit", 5, false],
      ["coat", 0, false],
      ["plain", 0, false],
      ["tee", -3, false],
      ["hoodie", -5, true],
    ],
  );
  assert.deepEqual(result[0].reasons, [{ label: "面接 × スーツ", score: 5 }]);
  assert.deepEqual(result[4].reasons, [{ label: "面接 × パーカー", forbidden: true, score: -5 }]);
});

test("提案：場面と天気の点数を足す", () => {
  const result = scoreSuggestions({
    sceneTagIds: [CLASS],
    items,
    compatRows,
    tagNames,
    weather: { maxTemp: 27, precipitation: 0 },
  });
  const tee = result.find((r) => r.id === "tee");
  assert.equal(tee.score, 4); // 授業 × Tシャツ +2、暑い × Tシャツ +2
  assert.equal(result.find((r) => r.id === "hoodie").score, 0); // 授業 +2、暑い -2
  assert.equal(result.find((r) => r.id === "coat").forbidden, true);
  assert.equal(result[0].id, "tee");
});

test("その日の予定と、その日が期限の未完了タスクから場面を集める", () => {
  const schedules = [
    { starts_at: "2026-12-22T00:00:00.000Z", sceneTagIds: [CLASS] }, // 12/22 9:00
    { starts_at: "2026-12-22T15:00:00.000Z", sceneTagIds: [9] }, // 12/23 0:00 → 対象外
  ];
  const tasks = [
    { due_at: "2026-12-21T15:00:00.000Z", completed_at: null, sceneTagIds: [INTERVIEW, CLASS] },
    { due_at: "2026-12-21T15:00:00.000Z", completed_at: "2026-12-21T00:00:00Z", sceneTagIds: [8] }, // 完了済み
    { due_at: null, completed_at: null, sceneTagIds: [7] }, // 期限なし
  ];
  assert.deepEqual(scenesForDate("2026-12-22", schedules, tasks), [CLASS, INTERVIEW]);
});

test("入力のチェック", () => {
  const ok = suggestionInput({ date: "2026-12-22", items: [{ id: "a", category: "靴", tagIds: [1, 1] }] });
  assert.deepEqual(ok.value, {
    date: "2026-12-22",
    items: [{ id: "a", category: "靴", tagIds: [1] }],
    sceneTagIds: undefined,
    weather: null,
  });
  assert.deepEqual(suggestionInput({ date: "2026-12-22", items: [], sceneTagIds: [3], weather: { maxTemp: 12 } }).value.weather, {
    maxTemp: 12,
    precipitation: null,
  });
  assert.ok(suggestionInput({ date: "12/22", items: [] }).error);
  assert.ok(suggestionInput({ date: "2026-12-22" }).error);
  assert.ok(suggestionInput({ date: "2026-12-22", items: [{ id: "a", category: "帽子" }] }).error);
  assert.ok(suggestionInput({ date: "2026-12-22", items: [{ id: "a", category: "靴", tagIds: ["1"] }] }).error);
  assert.ok(suggestionInput({ date: "2026-12-22", items: [], sceneTagIds: "3" }).error);
  assert.ok(suggestionInput({ date: "2026-12-22", items: [], weather: { maxTemp: "暑い" } }).error);
});
