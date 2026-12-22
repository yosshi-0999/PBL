"use client";

import Link from "next/link";
import { useEffect, useState, useTransition } from "react";
import { AppShell } from "@/components/app-shell";
import { buildOutfit, useCloset, type OutfitPiece } from "@/lib/closet";
import { addDays, formatShortDate, todayJst } from "@/lib/dates";
import { suggestOutfit } from "@/lib/outfit-actions";
import type { DayWeather, SuggestionResponse } from "@/lib/outfit-types";
import type { TagOption } from "@/lib/planner-types";
import { fetchDailyWeather } from "@/lib/weather";

const AUTO = "auto"; // 場面を、その日の予定・タスクから決める

function weatherText(weather: DayWeather | undefined) {
  if (!weather) return "天気：予報なし";
  const parts = [
    weather.maxTemp !== null && `最高 ${Math.round(weather.maxTemp)}℃`,
    weather.minTemp !== null && `最低 ${Math.round(weather.minTemp)}℃`,
    weather.precipitation !== null && `降水 ${weather.precipitation}%`,
  ].filter(Boolean);
  return `天気：${parts.join(" / ") || "予報なし"}`;
}

function scoreText(score: number) {
  return score > 0 ? `+${score}` : String(score);
}

export function OutfitsView({ sceneTags }: { sceneTags: TagOption[] }) {
  const { items, ready } = useCloset();
  const today = todayJst();
  const lastForecastDay = addDays(today, 6);

  const [date, setDate] = useState(today);
  const [scene, setScene] = useState(AUTO);
  const [forecast, setForecast] = useState<Map<string, DayWeather> | null>(null);
  const [weatherError, setWeatherError] = useState("");
  const [result, setResult] = useState<{ pieces: OutfitPiece[]; response: SuggestionResponse } | null>(null);
  const [message, setMessage] = useState("日付と場面を確認して「コーデを提案する」を押してください。");
  const [pending, startTransition] = useTransition();

  // 天気予報（今日から7日ぶん）を読む
  useEffect(() => {
    const controller = new AbortController();
    fetchDailyWeather(controller.signal)
      .then(setForecast)
      .catch((error: unknown) => {
        if (!controller.signal.aborted) {
          setWeatherError(error instanceof Error ? error.message : "天気予報を取得できませんでした");
        }
      });
    return () => controller.abort();
  }, []);

  const dayWeather = forecast?.get(date);
  const untagged = items.filter((item) => !item.tagIds?.length).length;

  function makeOutfit() {
    if (items.length === 0) {
      setResult(null);
      setMessage("クローゼットに服がありません。先に服を登録してください。");
      return;
    }
    const request = {
      date,
      items: items.map((item) => ({ id: item.id, category: item.category, tagIds: item.tagIds ?? [] })),
      sceneTagIds: scene === AUTO ? undefined : [Number(scene)],
      weather: dayWeather ? { maxTemp: dayWeather.maxTemp, precipitation: dayWeather.precipitation } : null,
    };

    startTransition(async () => {
      const response = await suggestOutfit(request);
      if (!response.ok) {
        setResult(null);
        setMessage(response.error);
        return;
      }
      const pieces = buildOutfit(items, response.data.items);
      setResult({ pieces, response: response.data });

      const notes: string[] = [];
      if (response.data.scenes.length === 0) {
        notes.push("この日の予定・タスクに場面が付いていないため、場面の点数は入っていません（予定・タスク画面で場面を付けられます）。");
      }
      if (!response.data.weather) notes.push("天気予報がないため、天気の点数は入っていません。");
      if (pieces.length === 0) notes.push("条件に合う服がありませんでした。");
      setMessage(notes.join(" ") || "点数の高い服を、カテゴリーごとに1着ずつ選びました。");
    });
  }

  return (
    <AppShell
      eyebrow="OUTFITS / THE DAILY EDIT"
      title="コーディネート"
      subtitle="気温と気分に合わせて、自分らしい一着を。"
    >
      <section className="card outfit-tool">
        <div className="card-head">
          <h2>
            <span>♧</span> 手持ちの服でコーデをつくる
          </h2>
        </div>
        <p className="muted">
          その日の予定・タスクの場面と天気から、クローゼットの服に点数を付けて組み合わせを提案します。
        </p>
        <div className="toolbar outfit-controls">
          <label className="small muted" htmlFor="outfitDate">
            日付
          </label>
          <input
            id="outfitDate"
            type="date"
            className="outfit-date"
            min={today}
            max={lastForecastDay}
            value={date}
            onChange={(event) => setDate(event.target.value || today)}
          />
          <label className="small muted" htmlFor="outfitScene">
            場面
          </label>
          <select
            id="outfitScene"
            className="outfit-select"
            value={scene}
            onChange={(event) => setScene(event.target.value)}
          >
            <option value={AUTO}>この日の予定・タスクから</option>
            {sceneTags.map((tag) => (
              <option key={tag.id} value={tag.id}>
                {tag.name}
              </option>
            ))}
          </select>
          <button type="button" className="chip active" onClick={makeOutfit} disabled={!ready || pending}>
            {pending ? "計算中…" : result ? "もう一度提案する" : "コーデを提案する"}
          </button>
        </div>

        <div className="outfit-context">
          <span>{formatShortDate(date)}</span>
          <span>{weatherError ? "天気：取得できませんでした" : forecast ? weatherText(dayWeather) : "天気：読み込み中…"}</span>
          {result && (
            <span>
              場面：{result.response.scenes.length ? result.response.scenes.map((tag) => tag.name).join("・") : "なし"}
            </span>
          )}
        </div>

        <div className="small muted" aria-live="polite">
          {message}
          {untagged > 0 && ` 服の種類が未設定の服が ${untagged} 着あります。クローゼットで設定すると提案が正確になります。`}
        </div>

        {result && result.pieces.length > 0 && (
          <div className="outfit-result">
            {result.pieces.map(({ item, suggestion }) => (
              <article key={item.id} className="outfit-piece">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={item.image} alt={item.name} />
                <div>
                  <strong>{item.name}</strong>
                  <span className="muted">{item.category}</span>
                  <span className="outfit-score">{scoreText(suggestion.score)} 点</span>
                  {suggestion.reasons.length > 0 && (
                    <ul className="outfit-reasons">
                      {suggestion.reasons.map((reason) => (
                        <li key={reason.label} className={(reason.score ?? 0) < 0 ? "minus" : "plus"}>
                          {reason.label} {reason.score !== undefined && scoreText(reason.score)}
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
        <div className="actions">
          <Link className="outline-button" href="/closet">
            クローゼットに服を登録する →
          </Link>
          <Link className="outline-button" href="/schedule">
            予定・タスクに場面を付ける →
          </Link>
        </div>
      </section>
    </AppShell>
  );
}
