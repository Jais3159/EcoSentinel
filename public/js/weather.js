/* ═══════════════════════════════════════════════════════════════
   EcoSentinel — Weather & Climate Module
   City selector, weather cards, hourly charts, 5-day forecasts
   ═══════════════════════════════════════════════════════════════ */

let tempChart = null;
let windChart = null;
let selectedCity = 'New Delhi';

const WEATHER_EMOJIS = {
  'Clear Sky': '☀️',
  'Few Clouds': '🌤️',
  'Scattered Clouds': '⛅',
  'Broken Clouds': '☁️',
  'Light Rain': '🌦️',
  'Moderate Rain': '🌧️',
  'Haze': '🌫️',
  'Mist': '🌫️',
  'Cloudy': '☁️',
  'Overcast': '☁️',
  'Heavy Rain': '⛈️'
};

document.addEventListener('DOMContentLoaded', () => {
  initCitySelector();
  loadWeatherData(selectedCity);
  listenForWeatherUpdates();
});

// ──────────────────────────────────────
// City Selector
// ──────────────────────────────────────
function initCitySelector() {
  const pills = document.querySelectorAll('#weather-city-pills .city-pill');
  pills.forEach(pill => {
    pill.addEventListener('click', () => {
      pills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      selectedCity = pill.dataset.city;
      loadWeatherData(selectedCity);
    });
  });
}

// ──────────────────────────────────────
// Load Weather Data
// ──────────────────────────────────────
async function loadWeatherData(city) {
  const [data, forecastData] = await Promise.all([
    API.get(`/weather?city=${encodeURIComponent(city)}&limit=20`),
    API.get(`/weather/forecast?city=${encodeURIComponent(city)}`)
  ]);

  if (data) {
    if (data.current) {
      updateWeatherCard(data.current);
    }
    if (data.history && data.history.length) {
      initWeatherCharts(data.history);
    }
  }

  if (forecastData && forecastData.forecast) {
    renderForecastCards(forecastData.forecast);
  }
}

// ──────────────────────────────────────
// Update Current Weather Card
// ──────────────────────────────────────
function updateWeatherCard(data) {
  const tempEl = document.getElementById('weather-temp');
  const feelsEl = document.getElementById('weather-feels');
  const descEl = document.getElementById('weather-desc');
  const iconEl = document.getElementById('weather-main-icon');
  const timeEl = document.getElementById('weather-update-time');

  // Metrics
  const humidityEl = document.getElementById('weather-humidity');
  const windEl = document.getElementById('weather-wind-speed');
  const windDegEl = document.getElementById('weather-wind-deg');
  const pressureEl = document.getElementById('weather-pressure');

  if (tempEl) tempEl.textContent = `${Math.round(data.temp)}°C`;
  if (feelsEl) feelsEl.textContent = `Feels Like: ${Math.round(data.feels_like)}°C`;
  if (descEl) descEl.textContent = data.description;
  if (iconEl) iconEl.textContent = WEATHER_EMOJIS[data.description] || '☀️';
  if (timeEl) timeEl.textContent = new Date(data.recorded_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  if (humidityEl) humidityEl.textContent = `${data.humidity}%`;
  if (windEl) windEl.textContent = `${data.wind_speed} km/h`;
  if (windDegEl) windDegEl.textContent = `${data.wind_deg}°`;
  if (pressureEl) pressureEl.textContent = `${Math.round(data.pressure)} hPa`;
}

// ──────────────────────────────────────
// Render Forecast Cards
// ──────────────────────────────────────
function renderForecastCards(forecast) {
  const container = document.getElementById('weather-forecast-grid');
  if (!container) return;

  container.innerHTML = forecast.map(day => {
    const icon = WEATHER_EMOJIS[day.description] || '☀️';
    return `
      <div class="forecast-card" style="display: flex; flex-direction: column; align-items: center; padding: var(--space-4);">
        <div class="forecast-card__day">${day.day}</div>
        <div style="font-size: 2.2rem; margin: var(--space-2) 0;">${icon}</div>
        <div style="font-weight: 700; font-size: var(--text-sm); margin-bottom: 2px;">
          <span style="color: #fff;">${Math.round(day.temp_high)}°</span>
          <span style="color: var(--color-text-muted); font-size: 0.8rem; margin-left: var(--space-1);">${Math.round(day.temp_low)}°</span>
        </div>
        <div style="font-size: 0.75rem; color: var(--color-text-muted); margin-bottom: var(--space-1); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%;">${day.description}</div>
        <div style="font-size: 0.7rem; color: var(--color-cyan-light); display: flex; align-items: center; gap: 2px;">
          <span>💧</span> <span>${day.pop}%</span>
        </div>
      </div>
    `;
  }).join('');
}

// ──────────────────────────────────────
// Initialize Trend Charts
// ──────────────────────────────────────
function initWeatherCharts(history) {
  const reversed = [...history].reverse();
  const labels = reversed.map(d => {
    return new Date(d.recorded_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  });

  const temps = reversed.map(d => d.temp);
  const windSpeeds = reversed.map(d => d.wind_speed);

  // 1. Temp Chart
  if (tempChart) {
    tempChart.data.labels = labels;
    tempChart.data.datasets[0].data = temps;
    tempChart.update();
  } else {
    tempChart = createLineChart('weather-temp-chart', {
      labels,
      datasets: [
        {
          label: 'Temperature (°C)',
          data: temps,
          color: CHART_COLORS.warning,
          gradient: warningGradient,
          fill: true,
        }
      ],
      yScale: { title: { display: true, text: 'Temp (°C)' } }
    });
  }

  // 2. Wind Chart
  if (windChart) {
    windChart.data.labels = labels;
    windChart.data.datasets[0].data = windSpeeds;
    windChart.update();
  } else {
    windChart = createLineChart('weather-wind-chart', {
      labels,
      datasets: [
        {
          label: 'Wind Speed (km/h)',
          data: windSpeeds,
          color: CHART_COLORS.cyan,
          gradient: cyanGradient,
          fill: true,
        }
      ],
      yScale: { title: { display: true, text: 'Speed (km/h)' } }
    });
  }
}

// ──────────────────────────────────────
// Listen for Real-Time Weather Updates
// ──────────────────────────────────────
function listenForWeatherUpdates() {
  document.addEventListener('weatherUpdate', (e) => {
    const data = e.detail;

    // Check if the update matches the selected city
    if (data.city === selectedCity) {
      // Update UI metrics
      updateWeatherCard(data);

      // Add point to temp trend chart
      if (tempChart) {
        const timeLabel = new Date(data.recorded_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        addChartDataPoint(tempChart, timeLabel, [data.temp], 20);
      }

      // Add point to wind speed chart
      if (windChart) {
        const timeLabel = new Date(data.recorded_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        addChartDataPoint(windChart, timeLabel, [data.wind_speed], 20);
      }
    }
  });
}
