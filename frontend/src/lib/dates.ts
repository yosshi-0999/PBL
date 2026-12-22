// 日本時間の日付（YYYY-MM-DD）を扱う小さな関数

// 今日の日付（日本時間）
export function todayJst() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Asia/Tokyo" }).format(new Date());
}

export function isoDate(year: number, monthIndex: number, day: number) {
  const date = new Date(Date.UTC(year, monthIndex, day));
  return date.toISOString().slice(0, 10);
}

// 例：addDays("2026-12-31", 1) → "2027-01-01"
export function addDays(value: string, days: number) {
  const [year, month, day] = value.split("-").map(Number);
  return isoDate(year, month - 1, day + days);
}

function toDate(value: string) {
  return new Date(`${value}T00:00:00+09:00`);
}

// 例：12/22(火)
export function formatShortDate(value: string | null) {
  if (!value) return "日付未設定";
  return toDate(value).toLocaleDateString("ja-JP", {
    month: "numeric",
    day: "numeric",
    weekday: "short",
    timeZone: "Asia/Tokyo",
  });
}

// 例：2026年12月22日(火)
export function formatLongDate(value: string) {
  return toDate(value).toLocaleDateString("ja-JP", {
    year: "numeric",
    month: "long",
    day: "numeric",
    weekday: "short",
    timeZone: "Asia/Tokyo",
  });
}

// 月曜はじまりのカレンダーに並べる日付（前後の月の日も含めて 7 の倍数）
export function calendarDays(year: number, monthIndex: number) {
  const firstWeekday = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay();
  const offset = (firstWeekday + 6) % 7;
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const total = Math.ceil((offset + daysInMonth) / 7) * 7;
  return Array.from({ length: total }, (_, index) => {
    const day = index - offset + 1;
    return { date: isoDate(year, monthIndex, day), inMonth: day >= 1 && day <= daysInMonth };
  });
}
