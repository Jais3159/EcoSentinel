/* ═══════════════════════════════════════════════════════════════
   EcoSentinel — Wildlife Tracking Module
   Species sidebar, interactive map, sighting markers, detail panel
   ═══════════════════════════════════════════════════════════════ */

let wildlifeMap = null;
let allSpecies = [];
let allSightings = [];
let sightingMarkers = [];
let selectedSpeciesId = null;
let activeFilter = 'all';

document.addEventListener('DOMContentLoaded', () => {
  initWildlifeMap();
  loadWildlifeData();
  initFilters();
  initSearch();
  listenForWildlifeUpdates();
});

// ──────────────────────────────────────
// Initialize Map
// ──────────────────────────────────────
function initWildlifeMap() {
  const mapEl = document.getElementById('wildlife-map');
  if (!mapEl || typeof L === 'undefined') return;

  wildlifeMap = L.map('wildlife-map', {
    center: [22.0, 80.0],
    zoom: 5,
    zoomControl: true,
    attributionControl: false,
  });

  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
    maxZoom: 18,
  }).addTo(wildlifeMap);
}

// ──────────────────────────────────────
// Load Data
// ──────────────────────────────────────
async function loadWildlifeData() {
  const [species, sightings] = await Promise.all([
    API.get('/wildlife/species'),
    API.get('/wildlife'),
  ]);

  if (species) {
    allSpecies = species;
    renderSpeciesList(species);
  }

  if (sightings) {
    allSightings = sightings;
    renderSightingMarkers(sightings);
  }
}

// ──────────────────────────────────────
// Species List
// ──────────────────────────────────────
function renderSpeciesList(species) {
  const container = document.getElementById('species-list');
  if (!container) return;

  container.innerHTML = species.map(sp => {
    const statusColor = getConservationColor(sp.conservation_status);
    const statusAbbr = getConservationAbbr(sp.conservation_status);

    return `
      <div class="species-card" data-id="${sp.id}" data-type="${sp.type}" onclick="selectSpecies(${sp.id})">
        <div class="species-card__emoji">${sp.image_emoji}</div>
        <div class="species-card__info">
          <div class="species-card__name">${sp.name}</div>
          <div class="species-card__scientific">${sp.scientific_name}</div>
        </div>
        <div class="species-card__status">
          <span class="badge" style="color: ${statusColor}; background: ${statusColor}18; border: 1px solid ${statusColor}30; font-size: 0.65rem;">
            ${statusAbbr}
          </span>
        </div>
      </div>
    `;
  }).join('');
}

// ──────────────────────────────────────
// Sighting Markers
// ──────────────────────────────────────
function renderSightingMarkers(sightings) {
  if (!wildlifeMap) return;

  // Clear existing
  sightingMarkers.forEach(m => wildlifeMap.removeLayer(m));
  sightingMarkers = [];

  sightings.forEach(s => {
    const species = allSpecies.find(sp => sp.id === s.species_id);
    if (!species) return;

    const color = getConservationColor(species.conservation_status);
    const locationName = getRegionName(s.latitude, s.longitude);

    const marker = L.circleMarker([s.latitude, s.longitude], {
      radius: 6 + Math.min(s.count, 6),
      fillColor: color,
      color: color,
      fillOpacity: 0.6,
      weight: 1.5,
    }).addTo(wildlifeMap);

    marker.bindPopup(`
      <div style="font-family: Inter, sans-serif; padding: 4px; min-width: 180px;">
        <div style="font-size: 1.5rem; margin-bottom: 4px;">${species.image_emoji}</div>
        <strong>${species.name}</strong><br>
        <span style="font-size: 0.75rem; font-style: italic; opacity: 0.7">${species.scientific_name}</span>
        <div style="margin-top: 8px; font-size: 0.8rem;">
          <div>📍 Location: <strong>${locationName}</strong></div>
          <div>🔢 Count: <strong>${s.count}</strong></div>
          <div>👤 ${s.observer || 'Unknown'}</div>
          <div>📝 ${s.notes || '--'}</div>
          <div>🕐 ${timeAgo(s.recorded_at)}</div>
        </div>
      </div>
    `);

    marker.speciesId = s.species_id;
    sightingMarkers.push(marker);
  });
}

// ──────────────────────────────────────
// Select Species
// ──────────────────────────────────────
function selectSpecies(id) {
  selectedSpeciesId = id;
  const species = allSpecies.find(s => s.id === id);
  if (!species) return;

  // Highlight in list
  document.querySelectorAll('.species-card').forEach(card => {
    card.classList.toggle('active', card.dataset.id == id);
  });

  // Filter map markers
  sightingMarkers.forEach(m => {
    if (m.speciesId === id) {
      m.setStyle({ fillOpacity: 0.9, weight: 3, radius: 10 });
    } else {
      m.setStyle({ fillOpacity: 0.15, weight: 1, radius: 4 });
    }
  });

  // Get sightings for this species
  const speciesSightings = allSightings.filter(s => s.species_id === id);

  // Fit map to sightings
  if (speciesSightings.length && wildlifeMap) {
    const bounds = L.latLngBounds(speciesSightings.map(s => [s.latitude, s.longitude]));
    wildlifeMap.fitBounds(bounds, { padding: [50, 50], maxZoom: 8 });
  }

  // Show detail panel
  showSpeciesDetail(species, speciesSightings);
}

// ──────────────────────────────────────
// Species Detail Panel
// ──────────────────────────────────────
function showSpeciesDetail(species, sightings) {
  const panel = document.getElementById('species-detail');
  if (!panel) return;

  const statusColor = getConservationColor(species.conservation_status);
  const totalCount = sightings.reduce((sum, s) => sum + s.count, 0);
  const regions = [...new Set(sightings.map(s => s.observer))].length;

  panel.innerHTML = `
    <button class="species-detail__close" onclick="closeSpeciesDetail()">×</button>
    <div class="species-detail__header">
      <div class="species-detail__emoji">${species.image_emoji}</div>
      <div>
        <div class="species-detail__name">${species.name}</div>
        <div class="species-detail__scientific">${species.scientific_name}</div>
      </div>
    </div>
    <div class="species-detail__stats">
      <div class="species-detail__stat">
        <div class="species-detail__stat-value" style="color: ${statusColor}">${species.conservation_status}</div>
        <div class="species-detail__stat-label">Conservation</div>
      </div>
      <div class="species-detail__stat">
        <div class="species-detail__stat-value">${species.population_estimate ? species.population_estimate.toLocaleString() : '--'}</div>
        <div class="species-detail__stat-label">Est. Population</div>
      </div>
      <div class="species-detail__stat">
        <div class="species-detail__stat-value">${totalCount}</div>
        <div class="species-detail__stat-label">Sightings</div>
      </div>
    </div>
    <div class="species-detail__desc">
      ${species.description || ''}
      <br><br>
      <strong>Habitat:</strong> ${species.habitat}
    </div>
  `;

  panel.classList.add('visible');
}

function closeSpeciesDetail() {
  const panel = document.getElementById('species-detail');
  if (panel) panel.classList.remove('visible');

  // Reset markers
  sightingMarkers.forEach(m => {
    m.setStyle({ fillOpacity: 0.6, weight: 1.5, radius: 6 });
  });

  document.querySelectorAll('.species-card').forEach(c => c.classList.remove('active'));
  selectedSpeciesId = null;
}

// ──────────────────────────────────────
// Filters
// ──────────────────────────────────────
function initFilters() {
  document.querySelectorAll('.species-filter').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.species-filter').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      activeFilter = btn.dataset.type;
      applyFilters();
    });
  });
}

function applyFilters() {
  let filtered = allSpecies;
  if (activeFilter !== 'all') {
    filtered = allSpecies.filter(s => s.type === activeFilter);
  }

  // Also apply search
  const searchInput = document.getElementById('species-search');
  if (searchInput && searchInput.value.trim()) {
    const query = searchInput.value.toLowerCase();
    filtered = filtered.filter(s =>
      s.name.toLowerCase().includes(query) ||
      s.scientific_name.toLowerCase().includes(query)
    );
  }

  renderSpeciesList(filtered);

  // Filter markers
  const filteredIds = new Set(filtered.map(s => s.id));
  sightingMarkers.forEach(m => {
    if (filteredIds.has(m.speciesId)) {
      m.setStyle({ fillOpacity: 0.6 });
    } else {
      m.setStyle({ fillOpacity: 0.05 });
    }
  });

  closeSpeciesDetail();
}

// ──────────────────────────────────────
// Search
// ──────────────────────────────────────
function initSearch() {
  const searchInput = document.getElementById('species-search');
  if (!searchInput) return;

  let debounceTimer;
  searchInput.addEventListener('input', () => {
    clearTimeout(debounceTimer);
    debounceTimer = setTimeout(applyFilters, 250);
  });
}

// ──────────────────────────────────────
// Listen for Live Wildlife Sightings
// ──────────────────────────────────────
function listenForWildlifeUpdates() {
  document.addEventListener('newSighting', (e) => {
    const s = e.detail;
    allSightings.push(s);

    // If map is initialized, add marker
    if (wildlifeMap) {
      const color = getConservationColor(s.conservation_status);
      const marker = L.circleMarker([s.latitude, s.longitude], {
        radius: 6 + Math.min(s.count, 6),
        fillColor: color,
        color: color,
        fillOpacity: 0.8,
        weight: 2,
      }).addTo(wildlifeMap);

      marker.bindPopup(`
        <div style="font-family: Inter, sans-serif; padding: 4px; min-width: 180px;">
          <div style="font-size: 1.5rem; margin-bottom: 4px;">${s.emoji}</div>
          <strong>${s.species_name}</strong><br>
          <span style="font-size: 0.75rem; font-style: italic; opacity: 0.7">${s.scientific_name}</span>
          <div style="margin-top: 8px; font-size: 0.8rem;">
            <div>📍 Location: <strong>${s.location_name}</strong></div>
            <div>🔢 Count: <strong>${s.count}</strong></div>
            <div>👤 ${s.observer || 'Unknown'}</div>
            <div>🕐 Just now</div>
          </div>
        </div>
      `);

      marker.speciesId = s.species_id;
      sightingMarkers.push(marker);

      // Animation: briefly pan to the sighting and show popup if not locked on a specific species selection
      if (!selectedSpeciesId) {
        wildlifeMap.setView([s.latitude, s.longitude], 6, { animate: true });
        marker.openPopup();
        setTimeout(() => marker.closePopup(), 4000);
      }
    }

    // Update detail panel if this species is currently selected
    if (selectedSpeciesId === s.species_id) {
      const species = allSpecies.find(sp => sp.id === s.species_id);
      const speciesSightings = allSightings.filter(s => s.species_id === selectedSpeciesId);
      showSpeciesDetail(species, speciesSightings);
    }
  });
}

// ──────────────────────────────────────
// Helper: Resolve coordinates to reserve name
// ──────────────────────────────────────
function getRegionName(lat, lng) {
  const regions = [
    { name: 'Jim Corbett National Park', lat: 29.5300, lng: 78.7747 },
    { name: 'Ranthambore National Park', lat: 26.0173, lng: 76.5026 },
    { name: 'Kaziranga National Park', lat: 26.5775, lng: 93.1711 },
    { name: 'Sundarbans Tiger Reserve', lat: 21.9497, lng: 88.8987 },
    { name: 'Gir Forest National Park', lat: 21.1243, lng: 70.7934 },
    { name: 'Bandipur National Park', lat: 11.6693, lng: 76.6305 },
    { name: 'Periyar National Park', lat: 9.4681, lng: 77.2252 },
    { name: 'Kanha National Park', lat: 22.3369, lng: 80.6115 },
    { name: 'Western Ghats Reserve', lat: 12.0000, lng: 75.5000 },
    { name: 'Andaman Islands Marine Reserve', lat: 11.7401, lng: 92.6586 }
  ];
  let closest = null;
  let minD = Infinity;
  for (const r of regions) {
    const d = Math.hypot(r.lat - lat, r.lng - lng);
    if (d < minD) {
      minD = d;
      closest = r;
    }
  }
  return closest ? closest.name : 'Unknown Reserve';
}
