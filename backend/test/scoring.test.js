import { test } from "node:test";
import assert from "node:assert/strict";
import { buildCompatMap, rankItems, scoreItem } from "../src/lib/scoring.js";

// テスト用のタグ id
// タスクタグ: 内容
const PRESENTATION = 1; // 発表
const RUNNING = 2; // ランニング
// タスクタグ: シチュエーション
const INTERVIEW = 11; // 面接
const OUTDOOR = 12; // 屋外
// ファッションタグ: 形状 / 色 / TPO
const JACKET = 101; // 形状: ジャケット
const HOODIE = 102; // 形状: パーカー
const NAVY = 201; // 色: ネイビー
const NEON = 202; // 色: ネオンカラー
const FORMAL = 301; // TPO: フォーマル
const SPORTY = 302; // TPO: スポーティ

const compat = [
  { taskTagId: PRESENTATION, fashionTagId: JACKET, score: 3 },
  { taskTagId: PRESENTATION, fashionTagId: FORMAL, score: 2 },
  { taskTagId: INTERVIEW, fashionTagId: FORMAL, score: 5 },
  { taskTagId: INTERVIEW, fashionTagId: NAVY, score: 2 },
  { taskTagId: INTERVIEW, fashionTagId: NEON, score: -3 },
  { taskTagId: INTERVIEW, fashionTagId: HOODIE, score: -5, isForbidden: true },
  { taskTagId: RUNNING, fashionTagId: SPORTY, score: 5 },
  { taskTagId: OUTDOOR, fashionTagId: NEON, score: 1 },
];

test("タスクタグ × ファッションタグのすべての組み合わせの点数を足す", () => {
  const map = buildCompatMap(compat);
  // 発表×ジャケット 3 + 発表×フォーマル 2 + 面接×フォーマル 5 + 面接×ネイビー 2
  const result = scoreItem([PRESENTATION, INTERVIEW], [JACKET, NAVY, FORMAL], map);
  assert.equal(result.score, 12);
  assert.equal(result.forbidden, false);
  assert.equal(result.matches.length, 4);
});

test("相性表にない組み合わせは 0 点", () => {
  const map = buildCompatMap(compat);
  const result = scoreItem([RUNNING], [JACKET, NAVY], map);
  assert.equal(result.score, 0);
  assert.deepEqual(result.matches, []);
});

test("マイナスの点数も足す", () => {
  const map = buildCompatMap(compat);
  // 面接×ネオンカラー -3 + 面接×フォーマル 5
  assert.equal(scoreItem([INTERVIEW], [NEON, FORMAL], map).score, 2);
});

test("同じタグ id が重複していても1回だけ数える", () => {
  const map = buildCompatMap(compat);
  assert.equal(scoreItem([INTERVIEW, INTERVIEW], [FORMAL, FORMAL], map).score, 5);
});

test("タグがなければ 0 点", () => {
  const map = buildCompatMap(compat);
  assert.equal(scoreItem([], [FORMAL], map).score, 0);
  assert.equal(scoreItem([INTERVIEW], [], map).score, 0);
});

test("禁止の組み合わせを含む服は forbidden になる", () => {
  const map = buildCompatMap(compat);
  const result = scoreItem([INTERVIEW], [HOODIE, NAVY], map);
  assert.equal(result.forbidden, true);
});

const items = [
  { id: "hoodie", tagIds: [HOODIE, NAVY] }, // 面接では禁止
  { id: "suit", tagIds: [JACKET, NAVY, FORMAL] },
  { id: "neon-tee", tagIds: [NEON] },
  { id: "plain", tagIds: [] },
];

test("点数の高い順に並べ、禁止の服は外す", () => {
  const result = rankItems([INTERVIEW], items, compat);
  assert.deepEqual(
    result.map((r) => [r.itemId, r.score]),
    [
      ["suit", 7],
      ["plain", 0],
      ["neon-tee", -3],
    ],
  );
});

test("includeForbidden なら禁止の服も最後に返す", () => {
  const result = rankItems([INTERVIEW], items, compat, { includeForbidden: true });
  assert.deepEqual(
    result.map((r) => r.itemId),
    ["suit", "plain", "neon-tee", "hoodie"],
  );
  assert.equal(result.at(-1).forbidden, true);
});

test("同点なら渡された順のまま", () => {
  const result = rankItems([RUNNING], [{ id: "a", tagIds: [] }, { id: "b", tagIds: [NAVY] }], compat);
  assert.deepEqual(
    result.map((r) => r.itemId),
    ["a", "b"],
  );
});

test("タスクが変われば順位も変わる", () => {
  const result = rankItems([RUNNING, OUTDOOR], items, compat);
  assert.equal(result[0].itemId, "neon-tee"); // 屋外×ネオンカラー 1
  assert.equal(result.some((r) => r.itemId === "hoodie"), true); // ランニングでは禁止されない
});
