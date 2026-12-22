// コーデ提案に使う天気予報（Open-Meteo）。ホームの天気と同じ場所（福岡）の、日ごとの予報を読む。
// ブラウザから直接呼ぶ。

import type { DayWeather } from "./outfit-types";

const FORECAST_URL =
  "https://api.open-meteo.com/v1/forecast?latitude=33.59&longitude=130.40" +
  "&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FTokyo";

type DailyResponse = {
  daily: {
    time: string[];
    temperature_2m_max: (number | null)[];
    temperature_2m_min: (number | null)[];
    precipitation_probability_max: (number | null)[];
  };
};

// 日付（YYYY-MM-DD）→ その日の天気。予報は今日から7日ぶん
export async function fetchDailyWeather(signal?: AbortSignal): Promise<Map<string, DayWeather>> {
  const response = await fetch(FORECAST_URL, { signal });
  if (!response.ok) throw new Error("天気予報を取得できませんでした");
  const { daily } = (await response.json()) as DailyResponse;

  const result = new Map<string, DayWeather>();
  daily.time.forEach((date, index) => {
    result.set(date, {
      maxTemp: daily.temperature_2m_max[index] ?? null,
      minTemp: daily.temperature_2m_min[index] ?? null,
      precipitation: daily.precipitation_probability_max[index] ?? null,
    });
  });
  return result;
}
