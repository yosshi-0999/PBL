'use client';

import { useEffect, useState, type ReactNode } from 'react';

type WeatherData = {
  current: {
    temperature_2m: number;
    weather_code: number;
  };
  daily: {
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: number[];
    weather_code: number[];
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

export default function HomeDashboard({ accountControl }: { accountControl: ReactNode }) {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [error, setError] = useState('');
  const date = new Intl.DateTimeFormat('ja-JP', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
    timeZone: 'Asia/Tokyo',
  }).format(new Date());

  useEffect(() => {
    const controller = new AbortController();

    fetch(
      'https://api.open-meteo.com/v1/forecast?latitude=33.69&longitude=130.43&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code&forecast_days=2&timezone=Asia%2FTokyo',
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

    return () => controller.abort();
  }, []);

  const temperature = weather?.current.temperature_2m;
  const today = weather ? getWeather(weather.current.weather_code) : null;
  const tomorrow = weather
    ? getWeather(weather.daily.weather_code?.[1] ?? weather.daily.weather_code[0])
    : null;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">MONO FIT.</div>
        <nav className="nav" aria-label="メインメニュー">
          <button className="nav-item active" type="button"><span>⌂</span>ホーム</button>
          <button className="nav-item" type="button"><span>▦</span>予定・タスク</button>
          <button className="nav-item" type="button"><span>♧</span>コーデ</button>
          <button className="nav-item" type="button"><span>♧</span>クローゼット</button>
        </nav>
        <div className="side-bottom">
          自分らしい毎日を、<br />もっとおしゃれに。
          <span>STYLE YOUR EVERYDAY.</span>
        </div>
      </aside>

      <main className="main">
        <header className="topbar">
          <div>
            <div className="eyebrow">MONO FIT. / HOME / DAILY DASHBOARD</div>
            <h1>おはようございます</h1>
            <p className="subtitle">{date || '今日'} — 今日も、自分らしいスタイルで。</p>
          </div>
          {accountControl}
        </header>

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
                        {today?.text} ・ 降水確率 {weather.daily.precipitation_probability_max[0]}%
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

                  <div className="tomorrow-weather">
                    <h3>明日の天気</h3>
                    <div>
                      <span className="tomorrow-icon" aria-label={tomorrow?.text}>{tomorrow?.icon}</span>
                      <div>
                        <strong>{tomorrow?.text}</strong>
                        <p>
                          最高 {weather.daily.temperature_2m_max[1]}° /
                          最低 {weather.daily.temperature_2m_min[1]}°
                        </p>
                      </div>
                      <div className="rain-chance">
                        <strong>{weather.daily.precipitation_probability_max[1]}%</strong>
                        <small>降水確率</small>
                      </div>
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
                    <button className="heart" type="button" aria-label="お気に入り">♡</button>
                    <button className="outline-button" type="button">コーデを見る →</button>
                  </div>
                </div>
              </div>
            </section>
          </div>

          <div className="right-column">
            <section className="card">
              <div className="card-head">
                <h2><span>▦</span> 今日の予定</h2>
                <button className="head-action" type="button">すべて見る →</button>
              </div>
              <div className="event">
                <time>09:00</time>
                <div className="timeline"><i /></div>
                <div><strong>大学の授業</strong><p>情報工学・動きやすい服装</p></div>
              </div>
              <div className="event">
                <time>18:00</time>
                <div className="timeline"><i /></div>
                <div><strong>アルバイト</strong><p>着替え・持ち物を確認</p></div>
              </div>
            </section>

            <section className="card">
              <div className="card-head">
                <h2><span>☑</span> 今日のタスク</h2>
                <strong>1 / 3 完了</strong>
              </div>
              <div className="task done"><button type="button" aria-label="完了を解除">✓</button><span>レポートを提出する</span><i>›</i></div>
              <div className="task"><button type="button" aria-label="完了にする" /><span>明日の服を準備する</span><i>›</i></div>
              <div className="task"><button type="button" aria-label="完了にする" /><span>バイトの持ち物を確認</span><i>›</i></div>
              <button className="plus-row" type="button">タスク一覧を見る　＋</button>
            </section>

            <section className="card">
              <div className="card-head">
                <h2><span>◈</span> MY CLOSET</h2>
                <button className="head-action" type="button">クローゼット →</button>
              </div>
              <div className="stat-row">
                <div className="stat"><span>登録アイテム</span><strong>24</strong><small>ITEMS</small></div>
                <div className="stat"><span>お気に入り</span><strong>08</strong><small>FAVORITES</small></div>
                <div className="stat"><span>よく着る色</span><strong>B/W</strong><small>MONOCHROME</small></div>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
}
