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

function App() {
  const [weather, setWeather] = useState<WeatherData | null>(null);

  useEffect(() => {
  fetch('https://api.open-meteo.com/v1/forecast?latitude=33.69&longitude=130.43&current=temperature_2m,weather_code&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,weather_code&forecast_days=2&timezone=Asia%2FTokyo')
    .then((response) => {
      console.log('通信結果:', response.status);
      return response.json();
    })
    .then((data) => {
      console.log(data);
      setWeather(data);
    })
    .catch((error) => {
      console.log('エラー:', error);
    });
}, []);

  if (!weather) {
    return <h2>天気情報を取得中...</h2>;
  }

  // 天気コードから天気とアイコンを決める
  function getWeather(code: number) {
    if (code === 0) {
      return { text: '快晴', icon: '☀️' };
    } else if (code <= 3) {
      return { text: 'くもり', icon: '☁️' };
    } else if (code <= 48) {
      return { text: '霧', icon: '🌫️' };
    } else if (code <= 67 || (code >= 80 && code <= 82)) {
      return { text: '雨', icon: '🌧️' };
    } else if (code <= 77) {
      return { text: '雪', icon: '❄️' };
    } else if (code >= 95) {
      return { text: '雷雨', icon: '⛈️' };
    }

    return { text: 'くもり', icon: '☁️' };
  }

  // 今日の天気
  const today = getWeather(weather.current.weather_code);
  const temperature = weather.current.temperature_2m;

  // 明日の天気
  const tomorrow = getWeather(weather.daily.weather_code?.[1] ?? weather.daily.weather_code[0])

  // 服装のアドバイス
  let advice = '長袖の服がおすすめ';

  if (temperature >= 25) {
    advice = '半袖など涼しい服装がおすすめ';
  } else if (temperature >= 20) {
    advice = '薄手の長袖がおすすめ';
  } else if (temperature < 15) {
    advice = '厚手のアウターがおすすめ';
  }

  // 今日の日付
  const date = new Date().toLocaleDateString('ja-JP', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    weekday: 'long'
  });

  return (
    <div style={{
      backgroundColor: '#171717',
      color: 'white',
      minHeight: '100vh',
      padding: '30px',
      fontFamily: 'sans-serif'
    }}>

      <p style={{
        color: '#AAAAAA',
        letterSpacing: '3px',
        fontSize: '12px'
      }}>
        MONO FIT. / HOME / DAILY DASHBOARD
      </p>

      <h1 style={{ fontSize: '38px',color: '#FFFFFF' }}>
        おはようございます
      </h1>

      <p style={{ color: '#BBBBBB' }}>
        {date} — 今日も、自分らしいスタイルで。
      </p>

      {/* 今日の天気 */}
      <div style={{
        border: '1px solid #555555',
        borderRadius: '20px',
        padding: '30px',
        maxWidth: '750px',
        marginTop: '30px'
      }}>

        <div style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center'
        }}>
          <h2 style={{ fontSize: '38px',color: '#FFFFFF' }}>⚙ 今日の天気</h2>
          <span style={{ color: '#FFFFFF', fontSize: '12px' }}>
            FUKUOKA, JP
          </span>
        </div>

        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '30px',
          marginTop: '25px',
          marginBottom: '25px'
        }}>

          <div style={{
            flex: 1,
            textAlign: 'center',
            fontSize: '75px'
          }}>
            {today.icon}
          </div>

          <div style={{
            flex: 2,
            borderLeft: '1px solid #666666',
            paddingLeft: '25px'
          }}>
            <p>📍 福岡市東区和白</p>

            <div style={{
              display: 'flex',
              alignItems: 'center',
              flexWrap: 'wrap',
              gap: '15px'
            }}>
              <h1 style={{
                fontSize: '55px',
                margin: '0',color:'#FFFFFF'
              }}>
                {temperature}℃
              </h1>

              <span style={{ color: '#CCCCCC' }}>
                最高 {weather.daily.temperature_2m_max[0]}° /
                最低 {weather.daily.temperature_2m_min[0]}°
              </span>
            </div>

            <p style={{ color: '#CCCCCC' }}>
              {today.text} ・ 降水確率
              {weather.daily.precipitation_probability_max[0]}%
            </p>
          </div>
        </div>

        <hr style={{ borderColor: '#555555' }} />

        {/* 明日の天気 */}
        <div style={{ marginTop: '20px', marginBottom: '20px' }}>
          <h3>明日の天気</h3>

          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '15px',
            backgroundColor: '#292929',
            borderRadius: '12px',
            padding: '15px 20px'
          }}>

            <span style={{ fontSize: '45px' }}>
              {tomorrow.icon}
            </span>

            <div style={{ flex: 1 }}>
              <h3 style={{ margin: '5px 0' }}>
                {tomorrow.text}
              </h3>

              <p style={{
                color: '#CCCCCC',
                fontSize: '14px',
                margin: '5px 0'
              }}>
                最高 {weather.daily.temperature_2m_max[1]}° /
                最低 {weather.daily.temperature_2m_min[1]}°
              </p>
            </div>

            <div style={{ textAlign: 'right' }}>
              <h2 style={{ margin: '0',color:'#FFFFFF' }}>
                {weather.daily.precipitation_probability_max[1]}%
              </h2>
              <small style={{ color: '#AAAAAA' }}>
                降水確率
              </small>
            </div>

          </div>
        </div>

        <hr style={{ borderColor: '#555555' }} />

        {/* 服装のアドバイス */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '20px',
          marginTop: '20px'
        }}>
          <span style={{ fontSize: '40px' }}>♧</span>

          <div>
            <h3 style={{ margin: '5px 0' }}>
              服装のアドバイス
            </h3>

            <p style={{ color: '#CCCCCC', margin: '5px 0' }}>
              {advice}
            </p>
          </div>
        </div>

      </div>
    </div>
  );
}

export default App;