// タスクに合う服の点数計算
//
// タスクに付いた「タスクタグ」（タスク内容・シチュエーション）と、
// 服に付いた「ファッションタグ」（形状・色・TPO）を相性表で突き合わせて点数を出す。
//
// - 点数 = タスクタグ × ファッションタグ のすべての組み合わせについて、相性表の点数 α を足したもの
// - 相性表にない組み合わせは 0 点
// - 禁止（isForbidden）の組み合わせを1つでも含む服は、候補から外す
//
// DB を使わない純粋な関数にしてあるので、相性表や服のデータをどこから持ってきても使える。

/**
 * @typedef {object} CompatRow 相性表の1行
 * @property {number} taskTagId     タスクタグの id
 * @property {number} fashionTagId  ファッションタグの id
 * @property {number} score         相性点 α（-5〜+5）
 * @property {boolean} [isForbidden] true ならこのタスクではその服を使わない
 */

/**
 * @typedef {object} Item 服
 * @property {number|string} id
 * @property {number[]} tagIds  服に付いたファッションタグの id
 */

/**
 * @typedef {object} ItemScore 1着ぶんの計算結果
 * @property {number|string} itemId
 * @property {number} score       合計点
 * @property {boolean} forbidden  禁止の組み合わせを含むか
 * @property {CompatRow[]} matches 点数に効いた相性表の行（理由の表示に使える）
 */

const keyOf = (taskTagId, fashionTagId) => `${taskTagId}:${fashionTagId}`;

/**
 * 相性表を、組み合わせから引ける Map にする。同じ組み合わせが複数あれば後の行で上書きする。
 * @param {CompatRow[]} compatRows
 * @returns {Map<string, CompatRow>}
 */
export function buildCompatMap(compatRows) {
  const map = new Map();
  for (const row of compatRows) {
    map.set(keyOf(row.taskTagId, row.fashionTagId), row);
  }
  return map;
}

/**
 * 1着の点数を計算する。同じタグ id が重複していても1回だけ数える。
 * @param {number[]} taskTagIds
 * @param {number[]} itemTagIds
 * @param {Map<string, CompatRow>} compatMap buildCompatMap の結果
 * @returns {Omit<ItemScore, "itemId">}
 */
export function scoreItem(taskTagIds, itemTagIds, compatMap) {
  let score = 0;
  let forbidden = false;
  const matches = [];

  for (const taskTagId of new Set(taskTagIds)) {
    for (const fashionTagId of new Set(itemTagIds)) {
      const row = compatMap.get(keyOf(taskTagId, fashionTagId));
      if (!row) continue;
      score += row.score;
      if (row.isForbidden) forbidden = true;
      matches.push(row);
    }
  }

  return { score, forbidden, matches };
}

/**
 * タスクに合う順に服を並べる。
 * 点数の高い順。同点なら渡された順のまま。禁止の服は既定で外す。
 * @param {number[]} taskTagIds
 * @param {Item[]} items
 * @param {CompatRow[]} compatRows
 * @param {{ includeForbidden?: boolean }} [options] includeForbidden が true なら禁止の服も最後にまとめて返す
 * @returns {ItemScore[]}
 */
export function rankItems(taskTagIds, items, compatRows, { includeForbidden = false } = {}) {
  const compatMap = buildCompatMap(compatRows);
  const scored = items.map((item) => ({ itemId: item.id, ...scoreItem(taskTagIds, item.tagIds, compatMap) }));

  const allowed = scored.filter((s) => !s.forbidden).sort((a, b) => b.score - a.score);
  if (!includeForbidden) return allowed;

  const forbidden = scored.filter((s) => s.forbidden).sort((a, b) => b.score - a.score);
  return [...allowed, ...forbidden];
}
