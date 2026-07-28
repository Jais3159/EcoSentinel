/* ═══════════════════════════════════════════════════════════════
   EcoSentinel — Pollution Prediction Module
   City selector, AQI gauge, pollutant breakdown, forecast
   ═══════════════════════════════════════════════════════════════ */

let trendChart = null;
let radarChart = null;
let selectedCity = 'New Delhi';

document.addEventListener('DOMContentLoaded', () => {
  initCitySelector();
  loadPollutionData(selectedCity);
  listenForLiveData();
});

// ──────────────────────────────────────
// City Selector
// ──────────────────────────────────────
function initCitySelector() {
  const pills = document.querySelectorAll('.city-pill');
  pills.forEach(pill => {
    pill.addEventListener('click', () => {
      pills.forEach(p => p.classList.remove('active'));
      pill.classList.add('active');
      selectedCity = pill.dataset.city;
      loadPollutionData(selectedCity);
    });
  });
}

// ──────────────────────────────────────
// Load Pollution Data
// ──────────────────────────────────────
async function loadPollutionData(city) {
  const [current, history, prediction] = await Promise.all([
    API.get(`/pollution?city=${encodeURIComponent(city)}&limit=1`),
    API.get(`/pollution?city=${encodeURIComponent(city)}&limit=56`),
    API.get(`/pollution/predict?city=${encodeURIComponent(city)}`),
  ]);

  if (current && current.length) {
    updateAqiGauge(current[0]);
    updatePollutantCards(current[0]);
    updateHealthAdvisory(current[0].aqi);
  }

  if (history && history.length) {
    updateTrendChart(history, prediction);
  }

  if (prediction) {
    updateForecastCards(prediction);
  }
}

// ──────────────────────────────────────
// AQI Gauge
// ──────────────────────────────────────
function updateAqiGauge(data) {
  const gaugeValue = document.getElementById('aqi-value');
  const gaugeStatus = document.getElementById('aqi-status');
  const gaugeFill = document.getElementById('aqi-gauge-fill');

  if (!gaugeValue) return;

  const cat = getAqiCategory(data.aqi);

  // Animate value
  animateCounter(gaugeValue, data.aqi, 1200);

  // Update status
  if (gaugeStatus) {
    gaugeStatus.textContent = cat.label;
    gaugeStatus.style.color = cat.color;
    gaugeStatus.style.background = cat.color + '18';
  }

  // Update SVG gauge
  if (gaugeFill) {
    const radius = 76;
    const circumference = 2 * Math.PI * radius;
    const progress = Math.min(data.aqi / 500, 1);
    gaugeFill.style.strokeDasharray = circumference;
    gaugeFill.style.strokeDashoffset = circumference * (1 - progress);
    gaugeFill.style.stroke = cat.color;
  }

  // Update info cards
  const infoMap = {
    'info-temp': data.temperature ? `${data.temperature}°C` : '--',
    'info-humidity': data.humidity ? `${data.humidity}%` : '--',
    'info-wind': data.wind_speed ? `${data.wind_speed} km/h` : '--',
    'info-time': data.recorded_at ? formatDateTime(data.recorded_at) : '--',
  };

  Object.entries(infoMap).forEach(([id, val]) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val;
  });
}

// ──────────────────────────────────────
// Pollutant Cards
// ──────────────────────────────────────
function updatePollutantCards(data) {
  const pollutants = [
    { id: 'pm25', label: 'PM2.5', value: data.pm25, max: 250, unit: 'µg/m³', color: '#ff4757' },
    { id: 'pm10', label: 'PM10', value: data.pm10, max: 350, unit: 'µg/m³', color: '#ff6b7a' },
    { id: 'no2', label: 'NO₂', value: data.no2, max: 200, unit: 'ppb', color: '#ffa726' },
    { id: 'so2', label: 'SO₂', value: data.so2, max: 100, unit: 'ppb', color: '#ffcc80' },
    { id: 'o3', label: 'O₃', value: data.o3, max: 150, unit: 'ppb', color: '#00b4d8' },
    { id: 'co', label: 'CO', value: data.co, max: 5, unit: 'mg/m³', color: '#4361ee' },
  ];

  pollutants.forEach(p => {
    const valueEl = document.getElementById(`pollutant-${p.id}`);
    const barEl = document.getElementById(`pollutant-bar-${p.id}`);

    if (valueEl) {
      animateCounter(valueEl, Math.round(p.value * 10) / 10, 1000);
    }

    if (barEl) {
      const pct = Math.min((p.value / p.max) * 100, 100);
      barEl.style.width = pct + '%';
      barEl.style.background = p.color;
    }
  });

  // Update radar chart
  updateRadarChart(data);
}

// ──────────────────────────────────────
// Radar Chart (Pollutant Breakdown)
// ──────────────────────────────────────
function updateRadarChart(data) {
  const labels = ['PM2.5', 'PM10', 'NO₂', 'SO₂', 'O₃', 'CO'];
  const maxValues = [250, 350, 200, 100, 150, 5];
  const values = [data.pm25, data.pm10, data.no2, data.so2, data.o3, data.co];
  const normalized = values.map((v, i) => Math.min((v / maxValues[i]) * 100, 100));

  if (radarChart) {
    radarChart.data.datasets[0].data = normalized;
    radarChart.update();
  } else {
    radarChart = createRadarChart('pollutant-radar', {
      labels,
      datasets: [
        {
          label: selectedCity,
          data: normalized,
          color: CHART_COLORS.emerald,
          bgColor: 'rgba(0, 212, 170, 0.12)',
        },
      ],
      showLegend: false,
      stepSize: 25,
    });
  }
}

// ──────────────────────────────────────
// Trend Chart with Prediction
// ──────────────────────────────────────
function updateTrendChart(history, prediction) {
  const historyReversed = [...history].reverse();

  const labels = historyReversed.map(d => {
    const date = new Date(d.recorded_at);
    return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  });

  const aqiValues = historyReversed.map(d => d.aqi);

  // Add prediction data
  let predLabels = [];
  let predValues = [];

  if (prediction && prediction.forecast) {
    predLabels = prediction.forecast.map(d => d.date);
    predValues = prediction.forecast.map(d => d.predicted_aqi);
  }

  const allLabels = [...labels, ...predLabels];
  const historicalData = [...aqiValues, ...new Array(predLabels.length).fill(null)];
  const predictionData = [...new Array(labels.length - 1).fill(null), aqiValues[aqiValues.length - 1], ...predValues];

  if (trendChart) {
    trendChart.data.labels = allLabels;
    trendChart.data.datasets[0].data = historicalData;
    trendChart.data.datasets[1].data = predictionData;
    trendChart.update();
  } else {
    trendChart = createLineChart('trend-chart', {
      labels: allLabels,
      datasets: [
        {
          label: 'Historical AQI',
          data: historicalData,
          color: CHART_COLORS.warning,
          gradient: warningGradient,
          fill: true,
        },
        {
          label: 'Predicted AQI',
          data: predictionData,
          color: CHART_COLORS.purple,
          gradient: purpleGradient,
          fill: true,
          borderDash: [6, 4],
        },
      ],
      yScale: { title: { display: true, text: 'AQI' } },
    });
  }
}

// ──────────────────────────────────────
// Forecast Cards
// ──────────────────────────────────────
function updateForecastCards(prediction) {
  const container = document.getElementById('forecast-grid');
  if (!container || !prediction.forecast) return;

  container.innerHTML = prediction.forecast.map(day => {
    const cat = getAqiCategory(day.predicted_aqi);
    return `
      <div class="forecast-card">
        <div class="forecast-card__day">${day.day || day.date}</div>
        <div class="forecast-card__aqi" style="color: ${cat.color}">${day.predicted_aqi}</div>
        <div class="forecast-card__status" style="color: ${cat.color}; background: ${cat.color}18">${cat.label}</div>
      </div>
    `;
  }).join('');
}

// ──────────────────────────────────────
// Health Advisory
// ──────────────────────────────────────
function updateHealthAdvisory(aqi) {
  const container = document.getElementById('health-advisory');
  if (!container) return;

  const cat = getAqiCategory(aqi);
  let advice = {};

  if (aqi <= 50) {
    advice = {
      icon: '😊',
      title: 'Air quality is Good',
      message: 'Air quality is satisfactory and poses little or no risk to health. Enjoy outdoor activities!',
      recommendations: ['Ideal for outdoor sports', 'Open windows for fresh air', 'Good day for a walk'],
    };
  } else if (aqi <= 100) {
    advice = {
      icon: '😐',
      title: 'Air quality is Moderate',
      message: 'Air quality is acceptable. However, some pollutants may be a moderate concern for sensitive individuals.',
      recommendations: ['Limit prolonged outdoor exertion', 'Sensitive groups take precautions', 'Monitor air quality updates'],
    };
  } else if (aqi <= 200) {
    advice = {
      icon: '😷',
      title: 'Air quality is Unhealthy',
      message: 'Everyone may begin to experience health effects. Members of sensitive groups may experience more serious effects.',
      recommendations: ['Wear N95 mask outdoors', 'Use air purifiers indoors', 'Limit outdoor activity', 'Keep windows closed'],
    };
  } else {
    advice = {
      icon: '🚨',
      title: 'Air quality is Hazardous',
      message: 'Health alert: everyone may experience serious health effects. Stay indoors and avoid all outdoor physical activities.',
      recommendations: ['Stay indoors', 'Seal windows & doors', 'Use HEPA air purifiers', 'Seek medical help if needed'],
    };
  }

  container.innerHTML = `
    <div class="advisory-card ${cat.class}">
      <div class="advisory-card__icon">${advice.icon}</div>
      <div>
        <div class="advisory-card__title">${advice.title}</div>
        <div class="advisory-card__message">${advice.message}</div>
        <ul class="advisory-card__recommendations">
          ${advice.recommendations.map(r => `<li>✓ ${r}</li>`).join('')}
        </ul>
      </div>
    </div>
  `;
}

// ──────────────────────────────────────
// Live Data Listener
// ──────────────────────────────────────
function listenForLiveData() {
  document.addEventListener('liveData', (e) => {
    const data = e.detail;
    let cityData = null;

    if (selectedCity === 'New Delhi' && data.pollution) {
      cityData = data.pollution;
    } else if (data.allCities && data.allCities[selectedCity]) {
      cityData = data.allCities[selectedCity];
    }

    if (cityData) {
      updateAqiGauge(cityData);
      updatePollutantCards(cityData);
      updateHealthAdvisory(cityData.aqi);
    }
  });
}
