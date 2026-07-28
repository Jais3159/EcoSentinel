/* ═══════════════════════════════════════════════════════════════
   EcoSentinel — Water Quality Module
   Interactive map, station panel, water metrics, charts
   ═══════════════════════════════════════════════════════════════ */

let waterMap = null;
let waterTrendChart = null;
let selectedStation = null;
let stationMarkers = [];

document.addEventListener('DOMContentLoaded', () => {
  initWaterMap();
  loadStations();
  listenForWaterUpdates();
});

// ──────────────────────────────────────
// Initialize Map
// ──────────────────────────────────────
function initWaterMap() {
  const mapEl = document.getElementById('water-map');
  if (!mapEl || typeof L === 'undefined') return;

  waterMap = L.map('water-map', {
    center: [22.0, 78.0],
    zoom: 5,
    zoomControl: true,
    attributionControl: false,
  });

  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    maxZoom: 18,
  }).addTo(waterMap);
}

// ──────────────────────────────────────
// Load Stations
// ──────────────────────────────────────
async function loadStations() {
  const stations = await API.get('/water/stations');
  if (!stations) return;

  const listContainer = document.getElementById('station-list');

  // Add markers to map
  stations.forEach((station, index) => {
    const wqiCat = getWqiCategory(station.latest_wqi || 60);

    // Map marker
    if (waterMap) {
      const marker = L.circleMarker([station.latitude, station.longitude], {
        radius: 10,
        fillColor: wqiCat.color,
        color: '#fff',
        fillOpacity: 0.8,
        weight: 2,
      }).addTo(waterMap);

      marker.bindPopup(`
        <div style="font-family: Inter, sans-serif; padding: 4px; min-width: 160px;">
          <strong>${station.name}</strong><br>
          <span style="font-size: 0.8rem; opacity: 0.7">${station.water_body}</span><br>
          <div style="margin-top: 6px;">
            <span style="font-size: 1.5rem; font-weight: 700; color: ${wqiCat.color}">${station.latest_wqi || '--'}</span>
            <span style="font-size: 0.75rem; opacity: 0.7"> WQI</span><br>
            <span style="font-size: 0.75rem; color: ${wqiCat.color}">${wqiCat.label}</span>
          </div>
        </div>
      `);

      marker.on('click', () => selectStation(station));
      stationMarkers.push({ marker, station });
    }

    // Station list item
    if (listContainer) {
      const div = document.createElement('div');
      div.className = 'station-item';
      div.dataset.stationId = station.id;
      div.innerHTML = `
        <div class="station-item__marker" style="background: ${wqiCat.color}; box-shadow: 0 0 6px ${wqiCat.color}"></div>
        <div class="station-item__info">
          <div class="station-item__name">${station.name}</div>
          <div class="station-item__body-name">${station.water_body} · ${station.type}</div>
        </div>
        <div class="station-item__wqi" style="color: ${wqiCat.color}">${station.latest_wqi || '--'}</div>
      `;
      div.addEventListener('click', () => selectStation(station));
      listContainer.appendChild(div);
    }
  });

  // Auto-select first station
  if (stations.length) selectStation(stations[0]);
}

// ──────────────────────────────────────
// Select Station
// ──────────────────────────────────────
async function selectStation(station) {
  selectedStation = station;

  // Update active state in list
  document.querySelectorAll('.station-item').forEach(el => {
    el.classList.toggle('active', el.dataset.stationId == station.id);
  });

  // Pan map
  if (waterMap) {
    waterMap.setView([station.latitude, station.longitude], 8, { animate: true });
  }

  // Load station readings
  const readings = await API.get(`/water?station_id=${station.id}&limit=20`);
  if (!readings || !readings.length) return;

  const latest = readings[0];

  // Update panel
  updateStationPanel(station, latest);
  updateWaterChart(readings);
  updateWaterGauge(latest.wqi);
}

// ──────────────────────────────────────
// Update Station Panel
// ──────────────────────────────────────
function updateStationPanel(station, latest) {
  const nameEl = document.getElementById('panel-station-name');
  const locationEl = document.getElementById('panel-station-location');

  if (nameEl) nameEl.textContent = station.name;
  if (locationEl) locationEl.textContent = `${station.water_body} · ${station.type.charAt(0).toUpperCase() + station.type.slice(1)}`;

  // Update metrics
  const metrics = {
    'metric-ph': { value: latest.ph, suffix: '' },
    'metric-turbidity': { value: latest.turbidity, suffix: ' NTU' },
    'metric-do': { value: latest.dissolved_oxygen, suffix: ' mg/L' },
    'metric-conductivity': { value: latest.conductivity, suffix: ' µS/cm' },
    'metric-temp': { value: latest.temperature, suffix: '°C' },
    'metric-tds': { value: latest.tds, suffix: ' mg/L' },
  };

  Object.entries(metrics).forEach(([id, config]) => {
    const el = document.getElementById(id);
    if (el) el.textContent = config.value.toFixed(1) + config.suffix;
  });
}

// ──────────────────────────────────────
// Water Trend Chart
// ──────────────────────────────────────
function updateWaterChart(readings) {
  const reversed = [...readings].reverse();
  const labels = reversed.map(r => {
    const d = new Date(r.recorded_at);
    return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
  });

  const datasets = [
    {
      label: 'pH',
      data: reversed.map(r => r.ph),
      color: CHART_COLORS.emerald,
      gradient: emeraldGradient,
      fill: true,
    },
    {
      label: 'DO (mg/L)',
      data: reversed.map(r => r.dissolved_oxygen),
      color: CHART_COLORS.cyan,
      gradient: cyanGradient,
      fill: true,
    },
    {
      label: 'Turbidity (NTU)',
      data: reversed.map(r => r.turbidity),
      color: CHART_COLORS.warning,
      gradient: warningGradient,
      fill: true,
    },
  ];

  if (waterTrendChart) {
    waterTrendChart.data.labels = labels;
    datasets.forEach((ds, i) => {
      if (waterTrendChart.data.datasets[i]) {
        waterTrendChart.data.datasets[i].data = ds.data;
      }
    });
    waterTrendChart.update();
  } else {
    waterTrendChart = createLineChart('water-trend-chart', {
      labels,
      datasets,
      yScale: { title: { display: true, text: 'Value' } },
    });
  }
}

// ──────────────────────────────────────
// WQI Gauge
// ──────────────────────────────────────
function updateWaterGauge(wqi) {
  const gaugeContainer = document.getElementById('wqi-gauge');
  if (!gaugeContainer) return;

  const cat = getWqiCategory(wqi);

  gaugeContainer.innerHTML = `
    <div class="gauge" style="margin: 0 auto;">
      ${createGaugeSVG(wqi, 100, cat.color, 140)}
      <div class="gauge__value" style="position:absolute;top:50%;left:50%;transform:translate(-50%,-50%);text-align:center;">
        <div class="gauge__number" style="color: ${cat.color}; font-size: 2rem;">${Math.round(wqi)}</div>
        <div class="gauge__label">${cat.label}</div>
      </div>
    </div>
  `;
}

// ──────────────────────────────────────
// Listen for Live Water Updates
// ──────────────────────────────────────
function listenForWaterUpdates() {
  document.addEventListener('waterUpdate', (e) => {
    const data = e.detail;

    // 1. Update station WQI in the sidebar list
    const stationItem = document.querySelector(`.station-item[data-station-id="${data.station_id}"]`);
    if (stationItem) {
      const wqiEl = stationItem.querySelector('.station-item__wqi');
      if (wqiEl) wqiEl.textContent = Math.round(data.wqi);

      const markerEl = stationItem.querySelector('.station-item__marker');
      const cat = getWqiCategory(data.wqi);
      if (markerEl) {
        markerEl.style.background = cat.color;
        markerEl.style.boxShadow = `0 0 6px ${cat.color}`;
      }
      if (wqiEl) wqiEl.style.color = cat.color;
    }

    // 2. Update Map Marker popup content
    const markerObj = stationMarkers.find(sm => sm.station.id === data.station_id);
    if (markerObj && markerObj.marker) {
      const cat = getWqiCategory(data.wqi);
      markerObj.marker.setStyle({ fillColor: cat.color });
      markerObj.marker.setPopupContent(`
        <div style="font-family: Inter, sans-serif; padding: 4px; min-width: 160px;">
          <strong>${data.name}</strong><br>
          <span style="font-size: 0.8rem; opacity: 0.7">${data.water_body}</span><br>
          <div style="margin-top: 6px;">
            <span style="font-size: 1.5rem; font-weight: 700; color: ${cat.color}">${Math.round(data.wqi)}</span>
            <span style="font-size: 0.75rem; opacity: 0.7"> WQI</span><br>
            <span style="font-size: 0.75rem; color: ${cat.color}">${cat.label}</span>
          </div>
        </div>
      `);
    }

    // 3. If this station is currently selected, update panel & charts
    if (selectedStation && selectedStation.id === data.station_id) {
      // Update Metrics Panel
      updateStationPanel(selectedStation, data);

      // Update WQI Gauge
      updateWaterGauge(data.wqi);

      // Add Data Point to Trend Chart
      if (waterTrendChart) {
        const timeLabel = new Date(data.recorded_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
        addChartDataPoint(waterTrendChart, timeLabel, [data.ph, data.dissolved_oxygen, data.turbidity], 20);
      }
    }
  });
}
