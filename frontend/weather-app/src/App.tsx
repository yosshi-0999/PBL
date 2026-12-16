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
    weather_code: number[];
  };
};

function getWeather(code: number) {
  if (code === 0) return { text: '快晴', icon: '☀️' };
  if (code <= 3) return { text: 'くもり', icon: '☁️' };
  if (code <= 48) return { text: '霧', icon: '🌫️' };
  if (code <= 67 || (code >= 80 && code <= 82)) return { text: '雨', icon: '🌧️' };
  if (code >= 71 && code <= 77) return { text: '雪', icon: '❄️' };
  if (code >= 95) return { text: '雷雨', icon: '⛈️' };
  return { text: 'くもり', icon: '☁️' };
}

function getAdvice(temperature: number) {
  if (temperature >= 25) return '半袖など涼しい服装がおすすめ';
  if (temperature >= 20) return '薄手の長袖がおすすめ';
  if (temperature < 15) return '厚手のアウターがおすすめ';
  return '長袖の服がおすすめ';
}

function App() {
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [error, setError] = useState('');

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

  const date = new Date().toLocaleDateString('ja-JP', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long',
  });

  if (error) {
    return <main role="alert" style={styles.centerMessage}>天気情報の取得に失敗しました</main>;
  }

  if (!weather) {
    return <main style={styles.centerMessage}><h2>天気情報を取得中...</h2></main>;
  }

  const today = getWeather(weather.current.weather_code);
  const tomorrow = getWeather(weather.daily.weather_code?.[1] ?? weather.daily.weather_code[0]);
  const temperature = weather.current.temperature_2m;

  return (
    <div style={styles.page}>
      <p style={styles.eyebrow}>MONO FIT. / HOME / DAILY DASHBOARD</p>
      <h1 style={styles.title}>おはようございます</h1>
      <p style={styles.subtitle}>{date} — 今日も、自分らしいスタイルで。</p>

      <div style={styles.card}>
        <div style={styles.cardHeader}>
          <h2 style={styles.cardTitle}>⚙ 今日の天気</h2>
          <span style={styles.locationLabel}>FUKUOKA, JP</span>
        </div>

        <div style={styles.weatherMain}>
          <div style={styles.todayIcon}>{today.icon}</div>
          <div style={styles.weatherInfo}>
            <p>📍 福岡市東区和白</p>
            <div style={styles.temperatureRow}>
              <h1 style={styles.temperature}>{temperature}℃</h1>
              <span style={styles.muted}>
                最高 {weather.daily.temperature_2m_max[0]}° /
                最低 {weather.daily.temperature_2m_min[0]}°
              </span>
            </div>
            <p style={styles.muted}>
              {today.text} ・ 降水確率 {weather.daily.precipitation_probability_max[0]}%
            </p>
          </div>
        </div>

        <hr style={styles.divider} />

        <div style={styles.tomorrowSection}>
          <h3>明日の天気</h3>
          <div style={styles.tomorrowCard}>
            <span style={styles.tomorrowIcon}>{tomorrow.icon}</span>
            <div style={styles.tomorrowInfo}>
              <h3 style={styles.smallHeading}>{tomorrow.text}</h3>
              <p style={styles.smallMuted}>
                最高 {weather.daily.temperature_2m_max[1]}° /
                最低 {weather.daily.temperature_2m_min[1]}°
              </p>
            </div>
            <div style={styles.rainChance}>
              <h2 style={styles.rainNumber}>{weather.daily.precipitation_probability_max[1]}%</h2>
              <small style={styles.smallMuted}>降水確率</small>
            </div>
          </div>
        </div>

        <hr style={styles.divider} />

        <div style={styles.advice}>
          <span style={styles.adviceIcon}>♧</span>
          <div>
            <h3 style={styles.smallHeading}>服装のアドバイス</h3>
            <p style={{ ...styles.smallMuted, margin: '5px 0' }}>{getAdvice(temperature)}</p>
          </div>
        </div>
      </div>
    </div>
  );
}

const styles = {
  centerMessage: { minHeight: '100vh', backgroundColor: '#171717', color: 'white', display: 'grid', placeItems: 'center' },
  page: { backgroundColor: '#171717', color: 'white', minHeight: '100vh', padding: '30px', fontFamily: 'sans-serif' },
  eyebrow: { color: '#AAAAAA', letterSpacing: '3px', fontSize: '12px' },
  title: { fontSize: '38px', color: '#FFFFFF' },
  subtitle: { color: '#BBBBBB' },
  card: { border: '1px solid #555555', borderRadius: '20px', padding: '30px', maxWidth: '750px', marginTop: '30px' },
  cardHeader: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
  cardTitle: { fontSize: '38px', color: '#FFFFFF', margin: 0 },
  locationLabel: { color: '#FFFFFF', fontSize: '12px' },
  weatherMain: { display: 'flex', alignItems: 'center', gap: '30px', margin: '25px 0' },
  todayIcon: { flex: 1, textAlign: 'center', fontSize: '75px' },
  weatherInfo: { flex: 2, borderLeft: '1px solid #666666', paddingLeft: '25px' },
  temperatureRow: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '15px' },
  temperature: { fontSize: '55px', margin: 0, color: '#FFFFFF' },
  muted: { color: '#CCCCCC' },
  divider: { borderColor: '#555555' },
  tomorrowSection: { margin: '20px 0' },
  tomorrowCard: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '15px', backgroundColor: '#292929', borderRadius: '12px', padding: '15px 20px' },
  tomorrowIcon: { fontSize: '45px' },
  tomorrowInfo: { flex: 1 },
  smallHeading: { margin: '5px 0' },
  smallMuted: { color: '#CCCCCC', fontSize: '14px', margin: '5px 0' },
  rainChance: { textAlign: 'right' },
  rainNumber: { margin: 0, color: '#FFFFFF' },
  advice: { display: 'flex', alignItems: 'center', gap: '20px', marginTop: '20px' },
  adviceIcon: { fontSize: '40px' },
} as const;

export default App;
