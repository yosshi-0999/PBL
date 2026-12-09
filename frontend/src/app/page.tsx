'use client';

import { useEffect, useState } from 'react';

type WeatherData = {
  current: {
    temperature_2m: number;
    weather_code: number;
  };
  daily: {
    temperature_2m_max: number[];
    temperature_2m_min: number[];
    precipitation_probability_max: number[];
  };
};

function getWeather(code: number) {
  if (code === 0) {
    return { text: '快晴', icon: '☀️' };
  }
  if (code <= 3) {
    return { text: 'くもり', icon: '☁️' };
  }
  if (code <= 48) {
    return { text: '霧', icon: '🌫️' };
  }
  if (code <= 67 || (code >= 80 && code <= 82)) {
    return { text: '雨', icon: '🌧️' };
  }
  if (code >= 71 && code <= 77) {
    return { text: '雪', icon: '❄️' };
  }
  if (code >= 95) {
    return { text: '雷雨', icon: '⛈️' };
  }
  return { text: 'くもり', icon: '☁️' };
}

function getAdvice(temperature: number) {
  if (temperature >= 25) {
    return '半袖など涼しい服装がおすすめです';
  }
  if (temperature >= 20) {
    return '薄手の長袖がおすすめです';
  }
  if (temperature < 15) {
    return '厚手のアウターがおすすめです';
  }
  return '長袖の服がおすすめです';
}

export default function Home() {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();

    fetch(
      'https://api.open-meteo.com/v1/forecast?latitude=33.59&longitude=130.40&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Asia%2FTokyo',
      { signal: controller.signal },
    )
      .then((response) => {
        if (!response.ok) {
          throw new Error('天気情報の取得に失敗しました');
        }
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

  if (error) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#111827] px-6 text-white">
        <p role="alert">{error}</p>
      </main>
    );
  }

  if (!weather) {
    return (
      <main className="flex min-h-screen items-center justify-center bg-[#111827] text-white">
        <h2>天気情報を取得中...</h2>
      </main>
    );
  }

  const temperature = weather.current.temperature_2m;
  const today = getWeather(weather.current.weather_code);

  return (
    <main className="min-h-screen bg-[#111827] px-6 py-8 font-sans text-white">
      <div className="mx-auto max-w-[750px]">
        <h1 className="text-3xl font-bold">おはようございます</h1>
        <p className="mt-2 text-[#d1d5db]">今日の天気を確認しましょう</p>

        <section className="mt-6 rounded-[15px] bg-[#263445] p-6 sm:p-8">
          <h2 className="text-2xl font-bold">🌤️ 今日の天気</h2>
          <p className="mt-3 text-[#d1d5db]">📍 福岡市</p>

          <div className="mt-5 flex flex-wrap items-center gap-6 sm:flex-nowrap">
            <span aria-label={today.text} className="text-[65px] leading-none">
              {today.icon}
            </span>

            <div>
              <p className="text-5xl font-bold">{temperature}℃</p>
              <p className="mt-2 text-[#d1d5db]">{today.text}</p>
            </div>

            <div className="text-[#d1d5db]">
              <p>最高 {weather.daily.temperature_2m_max[0]}℃</p>
              <p>最低 {weather.daily.temperature_2m_min[0]}℃</p>
              <p>降水確率 {weather.daily.precipitation_probability_max[0]}%</p>
            </div>
          </div>

          <hr className="my-6 border-[#596679]" />

          <h3 className="text-xl font-bold">👕 今日の服装アドバイス</h3>
          <p className="mt-2 text-[#d1d5db]">{getAdvice(temperature)}</p>
        </section>
      </div>
    </main>
  );
}
