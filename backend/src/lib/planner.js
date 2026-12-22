// 予定・タスクの、画面でのデータの形と DB の行の形を変換する。
// 画面では日本時間の「日付（YYYY-MM-DD）」「時刻（HH:MM）」で扱い、DB には timestamptz で保存する。
// 入力のチェックもここで行う。DB を使わない関数なのでテストしやすい。

export const PRIORITIES = ["high", "normal", "low"];

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^\d{2}:\d{2}$/;
const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

// 日本時間の日付・時刻を timestamptz の文字列にする。存在しない日付なら null。
export function jstToIso(date, time = "00:00") {
  if (!DATE_PATTERN.test(date) || !TIME_PATTERN.test(time)) return null;
  const value = new Date(`${date}T${time}:00+09:00`);
  if (Number.isNaN(value.getTime())) return null;
  // 2月30日のような日付は Date が繰り上げてしまうので、元に戻して一致するか確かめる
  const back = isoToJst(value.toISOString());
  if (back.date !== date || back.time !== time) return null;
  return value.toISOString();
}

// timestamptz の文字列を、日本時間の日付・時刻にする
export function isoToJst(iso) {
  const jst = new Date(new Date(iso).getTime() + JST_OFFSET_MS).toISOString();
  return { date: jst.slice(0, 10), time: jst.slice(11, 16) };
}

function text(value) {
  return typeof value === "string" ? value.trim() : "";
}

function checkTitle(value, label) {
  const title = text(value);
  if (!title) return { error: `${label}を入力してください` };
  if (title.length > 100) return { error: `${label}は100文字までにしてください` };
  return { title };
}

// 予定・タスクに付ける場面タグの id の一覧をチェックする。重複は1つにまとめる。
// 送られてこなければ { tagIds: undefined }（タグは変更しない）。おかしければ { error }
export const MAX_SCENE_TAGS = 5;

export function parseSceneTagIds(value) {
  if (value === undefined) return { tagIds: undefined };
  const message = "sceneTagIds はタグの id の配列にしてください";
  if (!Array.isArray(value)) return { error: message };
  const tagIds = [...new Set(value)];
  if (!tagIds.every((id) => Number.isSafeInteger(id) && id > 0)) return { error: message };
  if (tagIds.length > MAX_SCENE_TAGS) return { error: `場面は${MAX_SCENE_TAGS}つまでにしてください` };
  return { tagIds };
}

function checkMemo(value) {
  const memo = text(value);
  if (memo.length > 1000) return { error: "メモは1000文字までにしてください" };
  return { memo: memo || null };
}

// ---------------------------------------------------------------
// 予定
// ---------------------------------------------------------------

export const SCHEDULE_COLUMNS = "id, title, starts_at, ends_at, is_all_day, location, memo";

// DB の行 → 画面の形 { id, title, date, time（終日なら null）, memo, sceneTagIds }
export function scheduleFromRow(row, sceneTagIds = []) {
  const { date, time } = isoToJst(row.starts_at);
  const end = row.ends_at ? isoToJst(row.ends_at) : null;
  return { id: row.id, title: row.title, date, time: row.is_all_day ? null : time, endDate: end?.date ?? "", endTime: end?.time ?? "", location: row.location ?? "", memo: row.memo ?? "", sceneTagIds };
}

// 画面の形 { title, date, time?, memo? } → DB に書く値。おかしければ { error }
export function scheduleInput(body = {}) {
  const title = checkTitle(body.title, "予定名");
  if (title.error) return title;

  const time = text(body.time);
  const startsAt = jstToIso(text(body.date), time || "00:00");
  if (!startsAt) return { error: "日付・時刻の形式が正しくありません" };

  const memo = checkMemo(body.memo);
  if (memo.error) return memo;
  const location = text(body.location);
  if (location.length > 100) return { error: "場所は100文字までにしてください" };
  const endDate = text(body.endDate);
  const endTime = text(body.endTime);
  let endsAt = null;
  if (endDate || endTime) {
    endsAt = jstToIso(endDate || text(body.date), endTime || "00:00");
    if (!endsAt || endsAt < startsAt) return { error: "終了日時は開始日時以降にしてください" };
  }

  return { value: { title: title.title, starts_at: startsAt, is_all_day: !time, memo: memo.memo, ...("location" in body ? { location: location || null } : {}), ...("endDate" in body || "endTime" in body ? { ends_at: endsAt } : {}) } };
}

// ---------------------------------------------------------------
// タスク
// ---------------------------------------------------------------

export const TASK_COLUMNS = "id, title, due_at, priority, completed_at, schedule_id, memo";

// DB の行 → 画面の形 { id, title, due（日付。なければ null）, priority, done, sceneTagIds }
export function taskFromRow(row, sceneTagIds = []) {
  return {
    id: row.id,
    title: row.title,
    due: row.due_at ? isoToJst(row.due_at).date : null,
    priority: row.priority,
    done: row.completed_at !== null,
    scheduleId: row.schedule_id ?? null,
    memo: row.memo ?? "",
    sceneTagIds,
  };
}

// 画面の形 → DB に書く値。おかしければ { error }
// partial が true なら、送られてきた項目だけをチェックして返す（完了の切り替えなど）
export function taskInput(body = {}, { partial = false, now = new Date() } = {}) {
  const value = {};
  if ("scheduleId" in body) {
    const id = body.scheduleId === null || body.scheduleId === "" ? null : parseId(body.scheduleId);
    if (id === null && body.scheduleId !== null && body.scheduleId !== "") return { error: "予定の指定が正しくありません" };
    value.schedule_id = id;
  }
  if ("memo" in body) {
    const memo = checkMemo(body.memo);
    if (memo.error) return memo;
    value.memo = memo.memo;
  }

  if (!partial || "title" in body) {
    const title = checkTitle(body.title, "タスク名");
    if (title.error) return title;
    value.title = title.title;
  }

  if (!partial || "due" in body) {
    const due = text(body.due);
    if (due) {
      const dueAt = jstToIso(due);
      if (!dueAt) return { error: "期限の日付が正しくありません" };
      value.due_at = dueAt;
    } else {
      value.due_at = null;
    }
  }

  if (!partial || "priority" in body) {
    const priority = body.priority ?? "normal";
    if (!PRIORITIES.includes(priority)) return { error: `優先度は ${PRIORITIES.join(" / ")} のどれかにしてください` };
    value.priority = priority;
  }

  if ("done" in body) {
    if (typeof body.done !== "boolean") return { error: "done は true か false にしてください" };
    value.completed_at = body.done ? now.toISOString() : null;
  }

  if (Object.keys(value).length === 0) return { error: "変更する項目がありません" };
  return { value };
}

// URL の :id を正の整数にする。おかしければ null
export function parseId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}
