// コーデ提案の点数。docs/scoring.md の「場面 × 服の種類」の相性点に、天気の点数を足す。
// DB を使わない関数なのでテストしやすい。DB から読むのは routes/suggestions.js。

import { buildCompatMap, scoreItem } from "./scoring.js";
import { isoToJst } from "./planner.js";

export const CATEGORIES = ["トップス", "ボトムス", "アウター", "靴", "小物"];
export const MAX_ITEMS = 500;

// ---------------------------------------------------------------
// 天気のルール
// ---------------------------------------------------------------
// 最高気温（℃）と降水確率（%）で決める。上から順に、当てはまるものを全部使う。
// effects の tag は服の種類（タグの名前）、category は服のカテゴリー。
// forbidden が true なら、その服は候補から外す。
// 点数は仮の値。チームで調整する（docs/scoring.md にも同じ表がある）。
export const WEATHER_RULES = [
  {
    label: "最高気温25℃以上",
    when: (w) => w.maxTemp !== null && w.maxTemp >= 25,
    effects: [
      { tag: "Tシャツ", score: 2 },
      { tag: "ジャケット", score: -2 },
      { tag: "パーカー", score: -2 },
    ],
  },
  {
    label: "最高気温20〜25℃",
    when: (w) => w.maxTemp !== null && w.maxTemp >= 20 && w.maxTemp < 25,
    effects: [
      { tag: "Tシャツ", score: 1 },
      { tag: "シャツ", score: 1 },
    ],
  },
  {
    label: "最高気温20℃以上",
    when: (w) => w.maxTemp !== null && w.maxTemp >= 20,
    effects: [{ category: "アウター", forbidden: true }],
  },
  {
    label: "最高気温15〜20℃",
    when: (w) => w.maxTemp !== null && w.maxTemp >= 15 && w.maxTemp < 20,
    effects: [
      { category: "アウター", score: 1 },
      { tag: "シャツ", score: 1 },
      { tag: "パーカー", score: 1 },
      { tag: "ジャケット", score: 1 },
    ],
  },
  {
    label: "最高気温15℃未満",
    when: (w) => w.maxTemp !== null && w.maxTemp < 15,
    effects: [
      { category: "アウター", score: 3 },
      { tag: "ジャケット", score: 2 },
      { tag: "パーカー", score: 1 },
      { tag: "Tシャツ", score: -2 },
    ],
  },
  {
    label: "降水確率50%以上",
    when: (w) => w.precipitation !== null && w.precipitation >= 50,
    effects: [
      { tag: "スニーカー", score: 1 },
      { tag: "革靴", score: -2 },
    ],
  },
];

/**
 * 1着に天気のルールを当てはめる。
 * @param {{ category: string, tagNames: string[] }} item
 * @param {{ maxTemp: number|null, precipitation: number|null } | null} weather
 * @returns {{ score: number, forbidden: boolean, reasons: { label: string, score?: number, forbidden?: boolean }[] }}
 */
export function weatherScore(item, weather) {
  const result = { score: 0, forbidden: false, reasons: [] };
  if (!weather) return result;

  for (const rule of WEATHER_RULES) {
    if (!rule.when(weather)) continue;
    for (const effect of rule.effects) {
      const target = effect.tag ?? effect.category;
      const hit = effect.tag ? item.tagNames.includes(effect.tag) : item.category === effect.category;
      if (!hit) continue;
      const label = `${rule.label} × ${target}`;
      if (effect.forbidden) {
        result.forbidden = true;
        result.reasons.push({ label, forbidden: true });
      } else {
        result.score += effect.score;
        result.reasons.push({ label, score: effect.score });
      }
    }
  }
  return result;
}

/**
 * 服ごとに「場面の相性点 + 天気の点数」を出し、点数の高い順に並べる。禁止の服は最後にまとめる。
 * @param {object} input
 * @param {number[]} input.sceneTagIds 場面タグの id
 * @param {{ id: string, category: string, tagIds: number[] }[]} input.items 服
 * @param {{ taskTagId: number, fashionTagId: number, score: number, isForbidden?: boolean }[]} input.compatRows 相性表
 * @param {Map<number, string>} input.tagNames タグの id → 名前（理由の表示と天気のルールに使う）
 * @param {{ maxTemp: number|null, precipitation: number|null } | null} input.weather
 */
export function scoreSuggestions({ sceneTagIds, items, compatRows, tagNames, weather }) {
  const compatMap = buildCompatMap(compatRows);
  const nameOf = (id) => tagNames.get(id) ?? `#${id}`;

  const scored = items.map((item, index) => {
    const scene = scoreItem(sceneTagIds, item.tagIds, compatMap);
    const sky = weatherScore({ category: item.category, tagNames: item.tagIds.map(nameOf) }, weather);
    const reasons = [
      ...scene.matches.map((row) => ({
        label: `${nameOf(row.taskTagId)} × ${nameOf(row.fashionTagId)}`,
        ...(row.isForbidden ? { forbidden: true } : {}),
        score: row.score,
      })),
      ...sky.reasons,
    ];
    return {
      id: item.id,
      score: scene.score + sky.score,
      forbidden: scene.forbidden || sky.forbidden,
      reasons,
      index,
    };
  });

  // 禁止でないものが先。その中で点数の高い順、同点なら渡された順
  scored.sort((a, b) => Number(a.forbidden) - Number(b.forbidden) || b.score - a.score || a.index - b.index);
  return scored.map(({ index, ...rest }) => rest);
}

/**
 * その日の予定と、その日が期限の未完了タスクに付いた場面タグを、重複なしで集める。
 * @param {string} date YYYY-MM-DD（日本時間）
 * @param {{ starts_at: string, sceneTagIds: number[] }[]} schedules
 * @param {{ due_at: string|null, completed_at: string|null, sceneTagIds: number[] }[]} tasks
 */
export function scenesForDate(date, schedules, tasks) {
  const ids = new Set();
  for (const row of schedules) {
    if (isoToJst(row.starts_at).date === date) row.sceneTagIds.forEach((id) => ids.add(id));
  }
  for (const row of tasks) {
    if (row.completed_at === null && row.due_at && isoToJst(row.due_at).date === date) {
      row.sceneTagIds.forEach((id) => ids.add(id));
    }
  }
  return [...ids];
}

// ---------------------------------------------------------------
// 入力のチェック
// ---------------------------------------------------------------

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const isTagId = (id) => Number.isSafeInteger(id) && id > 0;
const isNumberOrNull = (value) => value === null || (typeof value === "number" && Number.isFinite(value));

/**
 * POST /api/suggestions の body をチェックする。おかしければ { error }
 * body: { date, items: [{ id, category, tagIds }], sceneTagIds?, weather? }
 * - sceneTagIds を省くと、その日の予定・タスクの場面を使う
 * - weather を省くか null なら、天気の点数は足さない
 */
export function suggestionInput(body = {}) {
  const date = typeof body.date === "string" ? body.date : "";
  if (!DATE_PATTERN.test(date)) return { error: "date は YYYY-MM-DD の形にしてください" };

  if (!Array.isArray(body.items)) return { error: "items は服の配列にしてください" };
  if (body.items.length > MAX_ITEMS) return { error: `服は${MAX_ITEMS}着までにしてください` };
  const items = [];
  for (const item of body.items) {
    const tagIds = item?.tagIds ?? [];
    if (typeof item?.id !== "string" || !item.id || item.id.length > 100) return { error: "服の id が正しくありません" };
    if (!CATEGORIES.includes(item.category)) return { error: `カテゴリーは ${CATEGORIES.join(" / ")} のどれかにしてください` };
    if (!Array.isArray(tagIds) || tagIds.length > 20 || !tagIds.every(isTagId)) {
      return { error: "服の tagIds はタグの id の配列にしてください" };
    }
    items.push({ id: item.id, category: item.category, tagIds: [...new Set(tagIds)] });
  }

  let sceneTagIds;
  if (body.sceneTagIds !== undefined) {
    if (!Array.isArray(body.sceneTagIds) || body.sceneTagIds.length > 20 || !body.sceneTagIds.every(isTagId)) {
      return { error: "sceneTagIds はタグの id の配列にしてください" };
    }
    sceneTagIds = [...new Set(body.sceneTagIds)];
  }

  let weather = null;
  if (body.weather !== undefined && body.weather !== null) {
    const { maxTemp = null, precipitation = null } = body.weather;
    if (!isNumberOrNull(maxTemp) || !isNumberOrNull(precipitation)) {
      return { error: "weather の maxTemp・precipitation は数値にしてください" };
    }
    weather = { maxTemp, precipitation };
  }

  return { value: { date, items, sceneTagIds, weather } };
}
