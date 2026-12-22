'use client';

import Link from 'next/link';
import { useEffect, useState, useTransition } from 'react';
import { AppShell } from '@/components/app-shell';
import type { PlannerData } from '@/lib/planner-types';
import { closetStats, useCloset } from '@/lib/closet';
import { formatShortDate, todayJst } from '@/lib/dates';
import { setTaskDone } from '@/lib/planner-actions';

type WeatherData = {
  current: {
    temperature_2m: number;
    apparent_temperature: number;
    weather_code: number;
  };
  daily: {
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: number[];
  };
};

function getWeather(code: number) {
  if (code === 0) return { text: '快晴', icon: '☀' };
  if (code <= 3) return { text: 'くもり', icon: '☁' };
  if (code <= 48) return { text: '霧', icon: '≋' };
  if (code <= 67 || (code >= 80 && code <= 82)) return { text: '雨', icon: '☂' };
  if (code >= 71 && code <= 77) return { text: '雪', icon: '❄' };
  if (code >= 95) return { text: '雷雨', icon: 'ϟ' };
  return { text: 'くもり', icon: '☁' };
}

function getAdvice(temperature: number) {
  if (temperature >= 25) return '半袖など涼しい服装がおすすめです';
  if (temperature >= 20) return '薄手の長袖がおすすめです';
  if (temperature < 15) return '厚手のアウターがおすすめです';
  return '長袖の服がおすすめです';
}

type Props = { initialPlanner: PlannerData; plannerError: string };

export default function HomeDashboard({ initialPlanner, plannerError }: Props) {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [error, setError] = useState('');
  const [date, setDate] = useState('');
  const [liked, setLiked] = useState(false);
  const closet = closetStats(useCloset().items);
  const [planner, setPlanner] = useState(initialPlanner);
  const [taskError, setTaskError] = useState(plannerError);
  const [pending, startTransition] = useTransition();

  // 今日の予定（なければ、これからの予定を2件）。タスクは未完了・期限の近い順に4件
  const todayDate = todayJst();
  const upcoming = [...planner.schedules]
    .filter((item) => item.date >= todayDate)
    .sort((a, b) => a.date.localeCompare(b.date) || (a.time ?? '').localeCompare(b.time ?? ''));
  const todaysEvents = upcoming.filter((item) => item.date === todayDate);
  const homeEvents = todaysEvents.length ? todaysEvents : upcoming.slice(0, 2);
  const homeTasks = [...planner.tasks]
    .sort((a, b) => Number(a.done) - Number(b.done) || (a.due ?? '9999').localeCompare(b.due ?? '9999'))
    .slice(0, 4);
  const doneCount = planner.tasks.filter((task) => task.done).length;

  function toggleTask(id: number, done: boolean) {
    startTransition(async () => {
      const result = await setTaskDone(id, done);
      if (result.ok) {
        setPlanner(result.data);
        setTaskError('');
      } else {
        setTaskError(result.error);
      }
    });
  }

  useEffect(() => {
    const updateDate = () => {
      setDate(new Intl.DateTimeFormat('ja-JP', {
        year: 'numeric',
        month: 'long',
        day: 'numeric',
        weekday: 'long',
        timeZone: 'Asia/Tokyo',
      }).format(new Date()));
    };
    updateDate();
    const dateTimer = window.setInterval(updateDate, 60_000);
    const controller = new AbortController();

    fetch(
      'https://api.open-meteo.com/v1/forecast?latitude=33.59&longitude=130.40&current=temperature_2m,apparent_temperature,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FTokyo',
      { signal: controller.signal },
    )
      .then((response) => {
        if (!response.ok) throw new Error('天気情報の取得に失敗しました');
        return response.json();
      })
      .then((data: WeatherData) => setWeather(data))
      .catch((reason: unknown) => {
        if (reason instanceof Error && reason.name !== 'AbortError') {
          setError(reason.message);
        }
      });

      return () => {
        window.clearInterval(dateTimer);
        controller.abort();
      };
  }, []);

  const temperature = weather?.current.temperature_2m;
  const today = weather ? getWeather(weather.current.weather_code) : null;

  return (
    <AppShell
      eyebrow="HOME / DAILY DASHBOARD"
      title="おはようございます"
      subtitle={`${date || '今日'} — 今日も、自分らしいスタイルで。`}
    >
        <div className="dashboard-grid">
          <div className="left-column">
            <section className="card weather-card">
              <div className="card-head">
                <h2><span>☼</span> 今日の天気</h2>
                <strong>FUKUOKA, JP</strong>
              </div>

              {error ? (
                <p className="weather-message" role="alert">{error}</p>
              ) : !weather ? (
                <p className="weather-message">天気情報を取得中...</p>
              ) : (
                <>
                  <div className="weather-main">
                    <div className="weather-symbol" aria-label={today?.text}>{today?.icon}</div>
                    <div className="weather-divider" />
                    <div className="weather-info">
                      <p className="location">📍 福岡市</p>
                      <div className="temperature-row">
                        <strong className="temperature">{temperature?.toFixed(1)}°C</strong>
                        <div className="high-low">
                          <span>最高 {weather.daily.temperature_2m_max[0]?.toFixed(1)}°</span>
                          <span>最低 {weather.daily.temperature_2m_min[0]?.toFixed(1)}°</span>
                        </div>
                      </div>
                      <p className="weather-detail">
                        {today?.text} ・ 体感 {weather.current.apparent_temperature.toFixed(1)}°C ・
                        降水確率 {weather.daily.precipitation_probability_max[0]}%
                      </p>
                    </div>
                  </div>

                  <div className="weather-advice">
                    <span>♧</span>
                    <div>
                      <strong>服装のアドバイス</strong>
                      <p>{getAdvice(temperature ?? 20)}</p>
                    </div>
                  </div>

                </>
              )}
            </section>

            <section className="card outfit-card">
              <div className="card-head">
                <h2><span>♧</span> 今日のコーディネート</h2>
                <strong>DAILY LOOK / 01</strong>
              </div>
              <div className="outfit-feature">
                <div className="outfit-image" role="img" aria-label="モノトーンのファッションイメージ" />
                <div className="outfit-copy">
                  <div className="eyebrow">THE DAILY EDIT</div>
                  <h3>MONOCHROME LOOK</h3>
                  <p>大学・普段のお出かけ向け</p>
                  <div className="pills">
                    <span>動きやすさ ◎</span>
                    <span>気温に対応</span>
                  </div>
                  <div className="bullets">
                    <strong>コーデのポイント</strong>
                    <ul>
                      <li>ジャケットで大人っぽく、Tシャツでカジュアルに。</li>
                      <li>気温に合わせてインナーで調整。</li>
                      <li>シンプルな色合わせで幅広いシーンに。</li>
                    </ul>
                  </div>
                  <div className="outfit-actions">
                    <button
                      className="heart"
                      type="button"
                      aria-label={liked ? 'お気に入りを解除' : 'お気に入り'}
                      aria-pressed={liked}
                      onClick={() => setLiked((value) => !value)}
                    >
                      {liked ? '♥' : '♡'}
                    </button>
                    <Link className="outline-button" href="/outfits">コーデを見る →</Link>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <div className="right-column">
            <section className="card">
              <div className="card-head">
                <h2><span>▦</span> 今日の予定</h2>
                <Link className="head-action" href="/schedule">すべて見る →</Link>
              </div>
              {homeEvents.length === 0 && (
                <p className="weather-detail">{plannerError || '今日の予定はありません。'}</p>
              )}
              {homeEvents.map((item) => (
                <div className="event" key={item.id}>
                  <time>{item.time ?? '終日'}</time>
                  <div className="timeline"><i /></div>
                  <div>
                    <strong>{item.title}</strong>
                    <p>{[item.date === todayDate ? '' : formatShortDate(item.date), item.memo].filter(Boolean).join('・') || '　'}</p>
                  </div>
                </div>
              ))}
            </section>

            <section className="card">
              <div className="card-head">
                <h2><span>☑</span> 今日のタスク</h2>
                <strong>{doneCount} / {planner.tasks.length} 完了</strong>
              </div>
              {taskError && <p className="weather-detail" role="alert">{taskError}</p>}
              {homeTasks.length === 0 && !taskError && <p className="weather-detail">タスクはまだありません。</p>}
              {homeTasks.map((task) => (
                <div className={`task${task.done ? ' done' : ''}`} key={task.id}>
                  <button
                    type="button"
                    aria-label={task.done ? '完了を解除' : '完了にする'}
                    aria-pressed={task.done}
                    disabled={pending}
                    onClick={() => toggleTask(task.id, !task.done)}
                  >
                    {task.done ? '✓' : ''}
                  </button>
                  <span>{task.title}</span>
                  <Link href="/schedule" aria-label={`「${task.title}」を予定・タスクで見る`}><i>›</i></Link>
                </div>
              ))}
              <Link className="plus-row" href="/schedule">タスク一覧を見る　＋</Link>
            </section>

            <section className="card">
              <div className="card-head">
                <h2><span>◈</span> MY CLOSET</h2>
                <Link className="head-action" href="/closet">クローゼット →</Link>
              </div>
              <div className="stat-row">
                <div className="stat"><span>登録アイテム</span><strong>{closet.count}</strong><small>ITEMS</small></div>
                <div className="stat"><span>お気に入り</span><strong>{closet.favorites}</strong><small>FAVORITES</small></div>
                <div className="stat"><span>よく登録した色</span><strong title={closet.topColor}>{closet.topColor}</strong><small>TOP COLOR</small></div>
              </div>
            </section>
          </div>
        </div>
    </AppShell>
  );
}
