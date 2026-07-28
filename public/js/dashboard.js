/* ═══════════════════════════════════════════════════════════════
   EcoSentinel — Dashboard Module
   KPI cards, real-time charts, alerts feed, mini map
   ═══════════════════════════════════════════════════════════════ */

let pollutionChart = null;
let waterChart = null;
let speciesChart = null;

document.addEventListener('DOMContentLoaded', async () => {
  await loadDashboardData();
  initDashboardCharts();
  initAlertsFeed();
  initMiniMap();
  listenForLiveData();
});

// ──────────────────────────────────────
// Load KPI Data
// ──────────────────────────────────────
async function loadDashboardData() {
  const data = await API.get('/dashboard/summary');
  if (!data) return;

  // Animate KPI counters
  const kpiElements = {
    'kpi-stations': { value: data.totalStations || 18, suffix: '' },
    'kpi-aqi': { value: data.avgAqi || 127, suffix: '' },
    'kpi-species': { value: data.totalSpecies || 25, suffix: '' },
    'kpi-alerts': { value: data.activeAlerts || 4, suffix: '' },
  };

  Object.entries(kpiElements).forEach(([id, config]) => {
    const el = document.getElementById(id);
    if (el) animateCounter(el, config.value, 1500, config.suffix);
  });

  // Update last update time
  const lastUpdate = document.getElementById('last-update-time');
  if (lastUpdate) {
    lastUpdate.textContent = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }
}

// ──────────────────────────────────────
// Dashboard Charts
// ──────────────────────────────────────
async function initDashboardCharts() {
  // 1. Pollution Trend Chart
  const pollutionData = await API.get('/pollution?city=New Delhi&limit=24');
  if (pollutionData && pollutionData.length) {
    const labels = pollutionData.map(d => {
      const date = new Date(d.recorded_at);
      return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    }).reverse();
    const aqiValues = pollutionData.map(d => d.aqi).reverse();
    const pm25Values = pollutionData.map(d => d.pm25).reverse();

    pollutionChart = createLineChart('pollution-chart', {
      labels,
      datasets: [
        {
          label: 'AQI',
          data: aqiValues,
          color: CHART_COLORS.warning,
          gradient: warningGradient,
          fill: true,
        },
        {
          label: 'PM2.5',
          data: pm25Values,
          color: CHART_COLORS.danger,
          gradient: dangerGradient,
          fill: true,
        },
      ],
      yScale: { title: { display: true, text: 'Value' } },
    });
  }

  // 2. Water Quality Trend
  const waterData = await API.get('/water?limit=20');
  if (waterData && waterData.length) {
    const labels = waterData.map(d => {
      const date = new Date(d.recorded_at);
      return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
    }).reverse();
    const wqiValues = waterData.map(d => d.wqi).reverse();
    const phValues = waterData.map(d => d.ph * 10).reverse(); // scale for visual

    waterChart = createLineChart('water-chart', {
      labels,
      datasets: [
        {
          label: 'WQI',
          data: wqiValues,
          color: CHART_COLORS.cyan,
          gradient: cyanGradient,
          fill: true,
        },
        {
          label: 'pH (×10)',
          data: phValues,
          color: CHART_COLORS.blue,
          gradient: blueGradient,
          fill: true,
        },
      ],
      yScale: { title: { display: true, text: 'Index' } },
    });
  }

  // 3. Species Distribution Doughnut
  const speciesData = await API.get('/wildlife/species');
  if (speciesData && speciesData.length) {
    const typeCounts = {};
    speciesData.forEach(s => {
      typeCounts[s.type] = (typeCounts[s.type] || 0) + 1;
    });

    speciesChart = createDoughnutChart('species-chart', {
      labels: Object.keys(typeCounts).map(t => t.charAt(0).toUpperCase() + t.slice(1)),
      data: Object.values(typeCounts),
      colors: [CHART_COLORS.emerald, CHART_COLORS.cyan, CHART_COLORS.blue, CHART_COLORS.purple, CHART_COLORS.warning],
      showLegend: true,
    });
  }
}

// ──────────────────────────────────────
// Alerts Feed
// ──────────────────────────────────────
async function initAlertsFeed() {
  const alerts = await API.get('/alerts');
  const container = document.getElementById('alerts-feed');
  const countBadge = document.getElementById('alerts-count');

  if (!alerts || !container) return;

  if (countBadge) countBadge.textContent = alerts.length;

  container.innerHTML = alerts.map(alert => `
    <div class="alert-item">
      <div class="alert-item__indicator ${alert.severity}"></div>
      <div class="alert-item__content">
        <div class="alert-item__title">${alert.title}</div>
        <div class="alert-item__message">${alert.message}</div>
        <div class="alert-item__meta">
          <span class="badge badge-${alert.severity === 'critical' ? 'danger' : alert.severity === 'warning' ? 'warning' : 'info'}">
            ${alert.severity.toUpperCase()}
          </span>
          <span>${alert.source || 'System'}</span>
          <span>${timeAgo(alert.created_at)}</span>
        </div>
      </div>
    </div>
  `).join('');
}

// ──────────────────────────────────────
// Mini Map (Leaflet)
// ──────────────────────────────────────
async function initMiniMap() {
  const mapEl = document.getElementById('mini-map');
  if (!mapEl || typeof L === 'undefined') return;

  const map = L.map('mini-map', {
    center: [22.0, 78.0],
    zoom: 5,
    zoomControl: false,
    attributionControl: false,
  });

  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    maxZoom: 18,
  }).addTo(map);

  // Load pollution markers
  const cities = await API.get('/pollution/cities');
  if (cities) {
    cities.forEach(city => {
      const cat = getAqiCategory(city.latest_aqi);
      const marker = L.circleMarker([city.latitude, city.longitude], {
        radius: 8,
        fillColor: cat.color,
        color: cat.color,
        fillOpacity: 0.7,
        weight: 2,
      }).addTo(map);

      marker.bindPopup(`
        <div style="font-family: Inter, sans-serif; padding: 4px;">
          <strong>${city.city}</strong><br>
          <span style="font-size: 1.5rem; font-weight: 700; color: ${cat.color}">${city.latest_aqi}</span>
          <span style="font-size: 0.75rem; opacity: 0.7"> AQI</span><br>
          <span style="font-size: 0.75rem; color: ${cat.color}">${cat.label}</span>
        </div>
      `);
    });
  }
}

// ──────────────────────────────────────
// Live Data Listener
// ──────────────────────────────────────
function listenForLiveData() {
  document.addEventListener('liveData', (e) => {
    const data = e.detail;

    // Update AQI KPI
    const aqiEl = document.getElementById('kpi-aqi');
    if (aqiEl && data.pollution) {
      aqiEl.textContent = data.pollution.aqi;
    }

    // Update chart with new data point
    if (pollutionChart && data.pollution) {
      const now = new Date();
      const label = now.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
      addChartDataPoint(pollutionChart, label, [data.pollution.aqi, data.pollution.pm25], 24);
    }

    // Update timestamp
    const lastUpdate = document.getElementById('last-update-time');
    if (lastUpdate) {
      lastUpdate.textContent = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    }
  });

  // Listen for live water updates on dashboard
  document.addEventListener('waterUpdate', (e) => {
    const data = e.detail;
    if (waterChart) {
      const label = data.name.replace(' Station', '').replace(' Monitor', '').replace(' Unit', '');
      addChartDataPoint(waterChart, label, [data.wqi, data.ph * 10], 20);
    }
  });

  // Listen for wildlife sighting updates to update distribution doughnut chart
  document.addEventListener('newSighting', (e) => {
    const data = e.detail;
    if (speciesChart && data.type) {
      const label = data.type.charAt(0).toUpperCase() + data.type.slice(1);
      const idx = speciesChart.data.labels.indexOf(label);
      if (idx !== -1) {
        speciesChart.data.datasets[0].data[idx]++;
        speciesChart.update('none');
      }

      // Increment species tracked KPI count
      const kpiSpecies = document.getElementById('kpi-species');
      if (kpiSpecies) {
        const currentVal = parseInt(kpiSpecies.textContent) || 0;
        kpiSpecies.textContent = currentVal + 1;
      }
    }
  });

  // Listen for new alerts
  document.addEventListener('newAlert', () => {
    initAlertsFeed(); // Refresh alerts
    const kpiAlerts = document.getElementById('kpi-alerts');
    if (kpiAlerts) {
      const currentVal = parseInt(kpiAlerts.textContent) || 0;
      kpiAlerts.textContent = currentVal + 1;
    }
  });
}
