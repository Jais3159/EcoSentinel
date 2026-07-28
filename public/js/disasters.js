/* ═══════════════════════════════════════════════════════════════
   EcoSentinel — Disaster Command Center Module
   Disaster map, incident feed, reporting form
   ═══════════════════════════════════════════════════════════════ */

let disastersMap = null;
let activeDisasters = [];
let disasterMarkers = [];

const DISASTER_ICONS = {
  flood: '🌊',
  fire: '🔥',
  cyclone: '🌀',
  landslide: '⛰️',
  heatwave: '🥵'
};

const DISASTER_COLORS = {
  flood: '#4361ee',
  fire: '#ff6b7a',
  cyclone: '#00b4d8',
  landslide: '#ffa726',
  heatwave: '#ff4757'
};

document.addEventListener('DOMContentLoaded', () => {
  initDisastersMap();
  loadDisasterAlerts();
  initReportForm();
  listenForDisasterUpdates();
});

// ──────────────────────────────────────
// Initialize Leaflet Map
// ──────────────────────────────────────
function initDisastersMap() {
  const mapEl = document.getElementById('disasters-map');
  if (!mapEl || typeof L === 'undefined') return;

  disastersMap = L.map('disasters-map', {
    center: [22.0, 78.0],
    zoom: 5,
    zoomControl: true,
    attributionControl: false,
  });

  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    maxZoom: 18,
  }).addTo(disastersMap);
}

// ──────────────────────────────────────
// Load Active Alerts
// ──────────────────────────────────────
async function loadDisasterAlerts() {
  const data = await API.get('/disasters');
  if (!data) return;

  activeDisasters = data;
  renderDisasterAlerts(data);
  plotDisasterMarkers(data);
}

// ──────────────────────────────────────
// Render Incident Feed Cards
// ──────────────────────────────────────
function renderDisasterAlerts(incidents) {
  const container = document.getElementById('disaster-alerts-list');
  const countEl = document.getElementById('active-disasters-count');

  if (!container) return;

  if (countEl) countEl.textContent = incidents.length;

  if (!incidents.length) {
    container.innerHTML = `
      <div style="text-align: center; padding: var(--space-8); opacity: 0.5; font-size: var(--text-sm);">
        🟢 No active disaster alerts currently.
      </div>
    `;
    return;
  }

  container.innerHTML = incidents.map(inc => {
    const icon = DISASTER_ICONS[inc.type] || '🚨';
    const indicatorClass = inc.severity === 'critical' ? 'critical' : 'warning';
    const date = new Date(inc.recorded_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    const day = new Date(inc.recorded_at).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });

    return `
      <div class="incident-card" data-id="${inc.id}" onclick="focusDisaster(${inc.latitude}, ${inc.longitude}, ${inc.id})">
        <div class="incident-card__indicator ${indicatorClass}"></div>
        <div class="incident-card__header">
          <div class="incident-card__title" style="display: flex; align-items: center; gap: 6px;">
            <span>${icon}</span>
            <span>${inc.title}</span>
          </div>
          <span class="badge badge-${inc.severity === 'critical' ? 'danger' : 'warning'}" style="font-size: 0.65rem; padding: 2px 6px;">
            ${inc.severity.toUpperCase()}
          </span>
        </div>
        <div class="incident-card__desc">${inc.description}</div>
        <div class="incident-card__meta">
          <span>📍 ${inc.location_name}</span>
          <span>👤 ${inc.reporter_name} · ${day} ${date}</span>
        </div>
      </div>
    `;
  }).join('');
}

// ──────────────────────────────────────
// Plot Markers on Map
// ──────────────────────────────────────
function plotDisasterMarkers(incidents) {
  if (!disastersMap) return;

  // Clear existing
  disasterMarkers.forEach(m => disastersMap.removeLayer(m));
  disasterMarkers = [];

  incidents.forEach(inc => {
    const icon = DISASTER_ICONS[inc.type] || '🚨';
    const color = DISASTER_COLORS[inc.type] || '#ff4757';
    
    // Create circle pulse marker style
    const marker = L.circleMarker([inc.latitude, inc.longitude], {
      radius: inc.severity === 'critical' ? 12 : 9,
      fillColor: color,
      color: '#fff',
      fillOpacity: 0.75,
      weight: 2,
    }).addTo(disastersMap);

    marker.bindPopup(`
      <div style="font-family: Inter, sans-serif; padding: 4px; min-width: 200px;">
        <div style="font-size: 1.5rem; margin-bottom: 4px;">${icon}</div>
        <strong style="color: #fff; font-size: var(--text-sm);">${inc.title}</strong><br>
        <span style="font-size: 0.8rem; opacity: 0.7; color: ${color}; font-weight: 600;">📍 ${inc.location_name}</span>
        <div style="margin-top: 6px; font-size: 0.75rem; line-height: 1.4; opacity: 0.85;">
          ${inc.description}
        </div>
        <div style="margin-top: 8px; font-size: 0.7rem; opacity: 0.5; border-top: 1px solid rgba(255,255,255,0.06); padding-top: 6px;">
          Reported by: ${inc.reporter_name}
        </div>
      </div>
    `);

    marker.disasterId = inc.id;
    disasterMarkers.push(marker);
  });
}

// ──────────────────────────────────────
// Focus Sighting on Map Click
// ──────────────────────────────────────
function focusDisaster(lat, lng, id) {
  if (!disastersMap) return;

  disastersMap.setView([lat, lng], 8, { animate: true });
  
  const markerObj = disasterMarkers.find(m => m.disasterId === id);
  if (markerObj) {
    markerObj.openPopup();
  }

  // Highlight list card
  document.querySelectorAll('.incident-card').forEach(card => {
    card.classList.toggle('active', card.dataset.id == id);
  });
}

// ──────────────────────────────────────
// Form Reporting Handler
// ──────────────────────────────────────
function initReportForm() {
  const form = document.getElementById('disaster-report-form');
  if (!form) return;

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    const title = document.getElementById('report-title').value;
    const type = document.getElementById('report-type').value;
    const severity = document.getElementById('report-severity').value;
    const location_name = document.getElementById('report-location').value;
    const latitude = parseFloat(document.getElementById('report-lat').value);
    const longitude = parseFloat(document.getElementById('report-lng').value);
    const description = document.getElementById('report-desc').value;
    const reporter_name = document.getElementById('report-name').value || 'Public Volunteer';

    const payload = {
      title,
      type,
      severity,
      location_name,
      latitude,
      longitude,
      description,
      reporter_name
    };

    const res = await API.post('/disasters/report', payload);

    if (res) {
      // Clear form
      form.reset();
      showToast('success', 'Incident Reported', 'Your disaster report has been broadcast successfully.');
    } else {
      showToast('critical', 'Report Failed', 'Failed to submit report. Check connection.');
    }
  });
}

// ──────────────────────────────────────
// Listen for Socket Events
// ──────────────────────────────────────
function listenForDisasterUpdates() {
  document.addEventListener('newDisaster', (e) => {
    const disaster = e.detail;
    
    // Add to active local array
    activeDisasters.unshift(disaster);
    
    // Refresh alerts and map markers
    renderDisasterAlerts(activeDisasters);
    plotDisasterMarkers(activeDisasters);

    // Pan to newly reported disaster on map
    if (disastersMap) {
      disastersMap.setView([disaster.latitude, disaster.longitude], 7, { animate: true });
      const markerObj = disasterMarkers.find(m => m.disasterId === disaster.id);
      if (markerObj) {
        setTimeout(() => markerObj.openPopup(), 600);
      }
    }
  });
}
