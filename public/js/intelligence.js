// ═══════════════════════════════════════════════════════════════
// EcoSentinel — Decision Intelligence Engine Javascript
// ═══════════════════════════════════════════════════════════════

document.addEventListener('DOMContentLoaded', () => {
  // Constants
  const CITY_COORDINATES = {
    'New Delhi': [28.6139, 77.2090],
    'Mumbai': [19.0760, 72.8777],
    'Bangalore': [12.9716, 77.5946],
    'Chennai': [13.0827, 80.2707],
    'Kolkata': [22.5726, 88.3639],
    'Hyderabad': [17.3850, 78.4867],
    'Pune': [18.5204, 73.8567],
    'Ahmedabad': [23.0225, 72.5714]
  };

  // State
  let currentCity = 'New Delhi';
  let mapInstance = null;
  let mapMarkers = [];
  let currentRole = 'Citizen';
  let simDebounceTimer = null;

  // DOM Elements
  const citySelect = document.getElementById('city-select');
  const healthGauge = document.getElementById('health-gauge');
  const healthVal = document.getElementById('health-val');
  const healthStatus = document.getElementById('health-status');
  const predictionsBody = document.getElementById('predictions-body');
  const decisionsContainer = document.getElementById('decisions-container');
  const recTabsHeader = document.querySelector('.tabs-header');
  const recTabsContent = document.getElementById('recommendations-tabs-content');
  const chatMessages = document.getElementById('chat-messages');
  const chatInput = document.getElementById('chat-input');
  const chatSendBtn = document.getElementById('chat-send-btn');
  const suggestedQueries = document.querySelector('.suggested-queries');
  
  // Sliders
  const tempSlider = document.getElementById('temp-slider');
  const rainSlider = document.getElementById('rain-slider');
  const windSlider = document.getElementById('wind-slider');
  const emissionsSlider = document.getElementById('emissions-slider');
  const tempBadge = document.getElementById('temp-val-badge');
  const rainBadge = document.getElementById('rain-val-badge');
  const windBadge = document.getElementById('wind-val-badge');
  const emissionsBadge = document.getElementById('emissions-val-badge');
  const resetSimBtn = document.getElementById('reset-sim-btn');

  // Stats
  const accuracyRateEl = document.getElementById('accuracy-rate');
  const feedbackCountEl = document.getElementById('feedback-count');
  const feedbackLog = document.getElementById('feedback-log');

  // ──────────────────────────────────────
  // INITIALIZATION
  // ──────────────────────────────────────
  
  initMap();
  loadAllData();
  bindEvents();

  // Socket setup
  if (window.socket) {
    socket.on('liveData', () => {
      // If we aren't in active simulation, pull fresh stats
      if (!isSimActive()) {
        loadAllData();
      }
    });
    socket.on('weatherUpdate', () => {
      if (!isSimActive()) {
        loadAllData();
      }
    });
  }

  // ──────────────────────────────────────
  // DATA LOADING PIPELINE
  // ──────────────────────────────────────

  async function loadAllData() {
    try {
      // 1. Health Score
      const healthRes = await API.get('/intelligence/health-score');
      updateHealthScoreUI(healthRes);

      // 2. Risk Matrix Map
      const riskRes = await API.get('/intelligence/risk-map');
      updateRiskMap(riskRes);

      // 3. Predictions, Decisions, Recommendations for focused city
      updateCityIntelligence();

      // 4. Learning feedback statistics
      loadFeedbackStats();
    } catch (err) {
      console.error('Error loading intelligence data:', err);
    }
  }

  async function updateCityIntelligence() {
    try {
      const city = citySelect.value;
      
      // Predictions
      const predRes = await API.get(`/intelligence/predictions?city=${encodeURIComponent(city)}`);
      renderPredictions(predRes);

      // Decisions
      const decRes = await API.get(`/intelligence/decisions?city=${encodeURIComponent(city)}`);
      renderDecisions(decRes);

      // Recommendations
      const recRes = await API.get(`/intelligence/recommendations?city=${encodeURIComponent(city)}`);
      renderRecommendations(recRes);
    } catch (err) {
      console.error('Error loading city intelligence:', err);
    }
  }

  // ──────────────────────────────────────
  // UI RENDERING HELPERS
  // ──────────────────────────────────────

  function updateHealthScoreUI(health) {
    if (!health) return;
    const score = health.overall;
    healthVal.textContent = score;
    
    // Conic gradient gauge update
    let gaugeColor = 'var(--color-emerald)';
    if (score < 50) {
      gaugeColor = '#e94560';
      healthStatus.innerHTML = `🔴 CRITICAL STRESS`;
      healthStatus.style.color = '#e94560';
    } else if (score < 75) {
      gaugeColor = '#ff9f43';
      healthStatus.innerHTML = `🟠 MODERATE CONCERN`;
      healthStatus.style.color = '#ff9f43';
    } else {
      healthStatus.innerHTML = `🟢 STABLE STATUS`;
      healthStatus.style.color = 'var(--color-emerald)';
    }

    healthGauge.style.background = `conic-gradient(${gaugeColor} ${score * 3.6}deg, rgba(255, 255, 255, 0.05) 0deg)`;
  }

  function renderPredictions(preds) {
    if (!preds || !preds.metrics) return;
    predictionsBody.innerHTML = '';

    Object.entries(preds.metrics).forEach(([key, val]) => {
      const tr = document.createElement('tr');
      const trExplain = document.createElement('tr');
      trExplain.style.display = 'none';

      let riskClass = 'normal';
      if (val.risk === 'HIGH') riskClass = 'danger';
      else if (val.risk === 'MODERATE') riskClass = 'warning';

      tr.innerHTML = `
        <td style="font-weight: 700; color: #fff;">${val.name}</td>
        <td>${val.current} ${val.unit}</td>
        <td>${val.forecast24h} ${val.unit}</td>
        <td>${val.forecast48h} ${val.unit}</td>
        <td>
          <div style="display:flex; align-items:center; gap: 6px;">
            <div style="flex:1; height:4px; background:rgba(255,255,255,0.05); border-radius:var(--radius-full); overflow:hidden; width: 60px;">
              <div style="width: ${val.confidence}%; height:100%; background:var(--color-emerald);"></div>
            </div>
            <span>${val.confidence}%</span>
          </div>
        </td>
        <td><span class="badge badge--${riskClass}">${val.risk}</span></td>
        <td>
          <button class="why-btn" data-key="${key}">Analyze "Why?"</button>
        </td>
      `;

      // Explainability details
      const contribs = val.why.reasons.map(r => `<li>${r}</li>`).join('');
      trExplain.innerHTML = `
        <td colspan="7" style="padding: 0; border: none;">
          <div class="explain-panel" id="explain-${key}">
            <div class="explain-title">🔍 Contributors Weight Diagnosis</div>
            <ul class="explain-list">
              ${contribs}
            </ul>
            <div class="explain-kg">
              🕸️ <strong>Causal Causal Connections (Knowledge Graph):</strong> ${val.why.knowledgeGraph}
            </div>
            <div class="feedback-interactive-buttons">
              <span style="color:var(--color-text-muted); margin-right:4px;">Was prediction correct?</span>
              <button class="fb-btn correct" data-module="prediction" data-item="${preds.city} ${val.name}" data-value="${val.forecast24h} ${val.unit}" data-status="correct" data-conf="${val.confidence}">✓ Yes</button>
              <button class="fb-btn incorrect" data-module="prediction" data-item="${preds.city} ${val.name}" data-value="${val.forecast24h} ${val.unit}" data-status="incorrect" data-conf="${val.confidence}">✗ No</button>
            </div>
          </div>
        </td>
      `;

      predictionsBody.appendChild(tr);
      predictionsBody.appendChild(trExplain);
    });

    // Bind explanation toggles
    document.querySelectorAll('.why-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const key = e.target.getAttribute('data-key');
        const panel = document.getElementById(`explain-${key}`);
        if (panel.style.display === 'block') {
          panel.style.display = 'none';
          e.target.textContent = 'Analyze "Why?"';
        } else {
          panel.style.display = 'block';
          e.target.textContent = 'Hide Analysis';
        }
      });
    });

    // Bind prediction feedback buttons
    document.querySelectorAll('.explain-panel .fb-btn').forEach(btn => {
      btn.addEventListener('click', submitPredictionFeedback);
    });
  }

  function renderDecisions(decisions) {
    if (!decisions) return;
    decisionsContainer.innerHTML = '';

    decisions.forEach(dec => {
      const card = document.createElement('div');
      card.className = 'decision-card';
      
      const levelClass = dec.action === 'NORMAL' ? 'normal' : (dec.action.includes('MONITOR') ? 'warning' : 'critical');
      const actionBadge = dec.action === 'NORMAL' ? 'normal' : (dec.action.includes('MONITOR') ? 'warning' : '');

      card.innerHTML = `
        <div style="display:flex; justify-content:space-between; align-items:flex-start;">
          <h4 class="decision-card__title">${dec.title}</h4>
          <span class="decision-card__action ${actionBadge}">${dec.action}</span>
        </div>
        <div class="decision-card__score-bar">
          <div class="decision-card__score-fill" style="width: ${dec.score * 100}%; background: ${dec.score > 0.65 ? '#e94560' : (dec.score > 0.35 ? '#ff9f43' : 'var(--color-emerald)')};"></div>
        </div>
        <div style="font-size: var(--text-xs); color: var(--color-text-secondary); margin-bottom: var(--space-3);">
          Evidence Score: <strong>${Math.round(dec.score * 100)}%</strong> | Confidence: <strong>${dec.confidence}%</strong>
        </div>
        <div style="font-size: var(--text-xs); line-height: 1.5; color: var(--color-text-muted); margin-bottom: var(--space-3);">
          <strong>Evidences Analyzed:</strong>
          <ul style="margin: 4px 0 0 0; padding-left: var(--space-4);">
            ${dec.evidence.map(e => `<li>${e}</li>`).join('')}
          </ul>
        </div>
        <div style="font-size: var(--text-xs); opacity: 0.8; border-top: 1px solid rgba(255,255,255,0.05); padding-top: var(--space-2);">
          <strong>AI Reasoning:</strong> ${dec.why}
        </div>
        <div class="feedback-interactive-buttons" style="margin-top:var(--space-3); border-top: 1px dashed rgba(255,255,255,0.05); padding-top:var(--space-2);">
          <span style="color:var(--color-text-muted); font-size:10px;">Was decision justified?</span>
          <button class="fb-btn correct" data-module="decision" data-item="${dec.title}" data-value="${dec.action}" data-status="correct" data-conf="${dec.confidence}">✓ Yes</button>
          <button class="fb-btn incorrect" data-module="decision" data-item="${dec.title}" data-value="${dec.action}" data-status="incorrect" data-conf="${dec.confidence}">✗ No</button>
        </div>
      `;

      decisionsContainer.appendChild(card);
    });

    // Bind decision feedback buttons
    document.querySelectorAll('.decision-card .fb-btn').forEach(btn => {
      btn.addEventListener('click', submitPredictionFeedback);
    });
  }

  function renderRecommendations(recs) {
    if (!recs) return;
    recTabsContent.innerHTML = '';
    
    const roles = ['Citizen', 'Schools', 'Farmer', 'Government', 'Industry'];
    
    roles.forEach(role => {
      const panel = document.createElement('div');
      panel.className = `tab-content ${role === currentRole ? 'active' : ''}`;
      panel.id = `tab-${role}`;

      const roleRecs = recs.filter(r => r.role === role);
      if (roleRecs.length === 0) {
        panel.innerHTML = `
          <div class="rec-item">
            <h4 style="color:#fff; font-size: var(--text-sm); margin-bottom: 4px;">🟢 Safe & Clear</h4>
            <p style="font-size: var(--text-sm); opacity: 0.85;">No active environmental safety warning or restrictions for this role at present.</p>
          </div>
        `;
      } else {
        roleRecs.forEach(r => {
          const statusClass = r.status.toLowerCase() === 'critical' ? 'critical' : (r.status.toLowerCase() === 'warning' ? 'warning' : '');
          panel.innerHTML += `
            <div class="rec-item ${statusClass}">
              <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom: 6px;">
                <h4 style="color:#fff; font-size: var(--text-sm); margin: 0;">🎯 Warning Status: ${r.status}</h4>
                <span style="font-size: 11px; opacity:0.6;">Triggered via ${r.sourceDecision}</span>
              </div>
              <p style="font-size: var(--text-sm); opacity: 0.95; line-height: 1.5; color:#fff;">${r.advice}</p>
              <div style="display:flex; justify-content:space-between; align-items:center; margin-top:8px; font-size: 11px; opacity:0.7; border-top:1px dashed rgba(255,255,255,0.05); padding-top:4px;">
                <span>AI Confidence: ${r.confidence}%</span>
                <div class="feedback-interactive-buttons" style="margin:0;">
                  <button class="fb-btn correct" data-module="recommendation" data-item="${role} Advice" data-value="${r.advice.substring(0, 20)}..." data-status="correct" data-conf="${r.confidence}">✓ Safe</button>
                  <button class="fb-btn incorrect" data-module="recommendation" data-item="${role} Advice" data-value="${r.advice.substring(0, 20)}..." data-status="incorrect" data-conf="${r.confidence}">✗ Wrong</button>
                </div>
              </div>
            </div>
          `;
        });
      }

      recTabsContent.appendChild(panel);
    });

    // Bind tab recommendation feedback
    document.querySelectorAll('.rec-item .fb-btn').forEach(btn => {
      btn.addEventListener('click', submitPredictionFeedback);
    });
  }

  // ──────────────────────────────────────
  // MAP FUNCTIONALITY
  // ──────────────────────────────────────

  function initMap() {
    try {
      mapInstance = L.map('risk-map', {
        center: [22.5, 78.5],
        zoom: 4,
        zoomControl: false,
        attributionControl: false
      });

      L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
        maxZoom: 19
      }).addTo(mapInstance);

      // Add Zoom Control at bottom right
      L.control.zoom({ position: 'bottomright' }).addTo(mapInstance);
    } catch (err) {
      console.error('Failed to initialize map:', err);
    }
  }

  function updateRiskMap(risks) {
    if (!mapInstance || !risks) return;

    // Clear existing markers
    mapMarkers.forEach(m => mapInstance.removeLayer(m));
    mapMarkers = [];

    risks.forEach(r => {
      const coords = CITY_COORDINATES[r.city];
      if (!coords) return;

      // Color coding
      let markerColor = '#00d2aa'; // Low
      if (r.level === 'HIGH') markerColor = '#e94560';
      else if (r.level === 'MODERATE') markerColor = '#ff9f43';

      const circle = L.circleMarker(coords, {
        radius: 8 + (r.combined * 12),
        fillColor: markerColor,
        color: '#fff',
        weight: 1,
        opacity: 0.8,
        fillOpacity: 0.6
      }).addTo(mapInstance);

      circle.bindTooltip(`
        <div style="font-family: var(--font-body); padding: 4px; color:#fff; background: rgba(0,0,0,0.85); border-radius: 4px;">
          <strong style="font-size:12px;">${r.city}</strong><br/>
          Combined Stress: <strong>${Math.round(r.combined * 100)}%</strong><br/>
          Stress Status: <strong style="color:${markerColor}">${r.level}</strong>
        </div>
      `, { direction: 'top', className: 'intel-tooltip' });

      circle.on('click', () => {
        citySelect.value = r.city;
        updateCityIntelligence();
        mapInstance.setView(coords, 5);
      });

      mapMarkers.push(circle);
    });
  }

  // ──────────────────────────────────────
  // WHAT-IF SIMULATOR
  // ──────────────────────────────────────

  function bindEvents() {
    // City focus
    citySelect.addEventListener('change', () => {
      updateCityIntelligence();
      const coords = CITY_COORDINATES[citySelect.value];
      if (coords && mapInstance) {
        mapInstance.setView(coords, 5);
      }
    });

    // Tabs navigation
    recTabsHeader.addEventListener('click', (e) => {
      const btn = e.target.closest('.tab-btn');
      if (!btn) return;
      
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      document.querySelectorAll('.tab-content').forEach(c => c.classList.remove('active'));

      btn.classList.add('active');
      currentRole = btn.getAttribute('data-role');
      document.getElementById(`tab-${currentRole}`).classList.add('active');
    });

    // Sliders
    const sliders = [tempSlider, rainSlider, windSlider, emissionsSlider];
    sliders.forEach(slider => {
      slider.addEventListener('input', () => {
        updateSliderBadges();
        triggerSimulation();
      });
    });

    resetSimBtn.addEventListener('click', () => {
      tempSlider.value = 0;
      rainSlider.value = 0;
      windSlider.value = 0;
      emissionsSlider.value = 0;
      updateSliderBadges();
      triggerSimulation();
    });

    // AI Chat Box
    chatSendBtn.addEventListener('click', handleChatSubmit);
    chatInput.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') handleChatSubmit();
    });

    // Suggested queries buttons
    suggestedQueries.addEventListener('click', (e) => {
      const btn = e.target.closest('.suggested-query-btn');
      if (!btn) return;
      
      const query = btn.getAttribute('data-query');
      chatInput.value = query;
      handleChatSubmit();
    });
  }

  function updateSliderBadges() {
    const tVal = parseFloat(tempSlider.value);
    const rVal = parseFloat(rainSlider.value);
    const wVal = parseFloat(windSlider.value);
    const eVal = parseFloat(emissionsSlider.value);

    tempBadge.textContent = `${tVal >= 0 ? '+' : ''}${tVal}°C`;
    rainBadge.textContent = `${rVal >= 0 ? '+' : ''}${rVal}mm`;
    windBadge.textContent = `${wVal >= 0 ? '+' : ''}${wVal} km/h`;
    emissionsBadge.textContent = `${eVal >= 0 ? '+' : ''}${eVal}%`;
  }

  function isSimActive() {
    return parseFloat(tempSlider.value) !== 0 ||
           parseFloat(rainSlider.value) !== 0 ||
           parseFloat(windSlider.value) !== 0 ||
           parseFloat(emissionsSlider.value) !== 0;
  }

  function triggerSimulation() {
    if (simDebounceTimer) clearTimeout(simDebounceTimer);
    
    simDebounceTimer = setTimeout(async () => {
      try {
        const body = {
          city: citySelect.value,
          tempOffset: parseFloat(tempSlider.value),
          rainOffset: parseFloat(rainSlider.value),
          windOffset: parseFloat(windSlider.value),
          emissionsOffset: parseFloat(emissionsSlider.value)
        };

        const res = await API.post('/intelligence/what-if', body);
        
        // Update all UI elements with simulated results
        updateHealthScoreUI(res.health);
        updateRiskMap(res.risks);
        renderPredictions(res.predictions);
        renderDecisions(res.decisions);
        renderRecommendations(res.recommendations);
      } catch (err) {
        console.error('Error running What-if simulator:', err);
      }
    }, 250); // 250ms debounce
  }

  // ──────────────────────────────────────
  // AI CHAT BOT
  // ──────────────────────────────────────

  async function handleChatSubmit() {
    const text = chatInput.value.trim();
    if (!text) return;

    chatInput.value = '';

    // Append User Message
    appendMessage(text, 'user');

    // Scroll to bottom
    chatMessages.scrollTop = chatMessages.scrollHeight;

    // Append Typing Indicator
    const typingBubble = document.createElement('div');
    typingBubble.className = 'chat-bubble chat-bubble--assistant';
    typingBubble.innerHTML = `
      <div class="typing-indicator">
        <span></span><span></span><span></span>
      </div>
    `;
    chatMessages.appendChild(typingBubble);
    chatMessages.scrollTop = chatMessages.scrollHeight;

    try {
      const res = await API.post('/intelligence/chat', { question: text });
      
      // Remove typing bubble
      chatMessages.removeChild(typingBubble);

      // Append assistant answer bubble
      let formatResponse = res.response
        .replace(/\n/g, '<br/>')
        .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
        .replace(/\*(.*?)\*/g, '<em>$1</em>')
        .replace(/• /g, '&bull; ');

      // Add feedback query if this is not a general orchestrator help
      let feedbackButtons = '';
      if (res.module && res.module !== 'orchestrator') {
        const itemText = res.target || `${res.module} answer`;
        feedbackButtons = `
          <div class="feedback-interactive-buttons" style="margin-top:var(--space-3); border-top:1px dashed rgba(255,255,255,0.05); padding-top:var(--space-2);">
            <span style="font-size:10px; color:var(--color-text-muted);">Was this AI reply correct?</span>
            <button class="fb-btn correct" data-module="chat" data-item="Orchestrator: ${itemText}" data-value="Response" data-status="correct" data-conf="90">✓ Correct</button>
            <button class="fb-btn incorrect" data-module="chat" data-item="Orchestrator: ${itemText}" data-value="Response" data-status="incorrect" data-conf="90">✗ Wrong</button>
          </div>
        `;
      }

      const replyEl = document.createElement('div');
      replyEl.className = 'chat-bubble chat-bubble--assistant';
      replyEl.innerHTML = `
        <p>${formatResponse}</p>
        ${feedbackButtons}
      `;
      chatMessages.appendChild(replyEl);

      // Bind feedback events in bubble
      replyEl.querySelectorAll('.fb-btn').forEach(btn => {
        btn.addEventListener('click', submitPredictionFeedback);
      });

      // Special action: if chat simulated a What-if scenario, sync sliders!
      if (res.module === 'what-if' && res.data) {
        // Find top risk or update Map
        updateRiskMap(res.data);
      }

      chatMessages.scrollTop = chatMessages.scrollHeight;
    } catch (err) {
      chatMessages.removeChild(typingBubble);
      appendMessage('Sorry, I encountered an error running the diagnostic models. Please try again.', 'assistant');
      chatMessages.scrollTop = chatMessages.scrollHeight;
    }
  }

  function appendMessage(text, sender) {
    const bubble = document.createElement('div');
    bubble.className = `chat-bubble chat-bubble--${sender}`;
    bubble.innerHTML = `<p>${text.replace(/\n/g, '<br/>')}</p>`;
    chatMessages.appendChild(bubble);
  }

  // ──────────────────────────────────────
  // VERIFICATION & LEARNING FEEDBACK LOOP
  // ──────────────────────────────────────

  async function loadFeedbackStats() {
    try {
      const res = await API.get('/intelligence/model-stats');
      accuracyRateEl.textContent = `${res.accuracyRate}%`;
      feedbackCountEl.textContent = `${res.total} validations`;

      // Log list
      feedbackLog.innerHTML = '';
      if (!res.recent.length) {
        feedbackLog.innerHTML = `<div style="font-size: var(--text-xs); color:var(--color-text-muted);">No validations recorded yet. Provide verification feedback to train models.</div>`;
      } else {
        res.recent.slice(0, 5).forEach(log => {
          const item = document.createElement('div');
          item.className = 'feedback-log-item';
          
          const time = new Date(log.recorded_at).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
          const badgeClass = log.actual_status === 'correct' ? 'correct' : 'incorrect';
          const icon = log.actual_status === 'correct' ? '✓' : '✗';
          
          item.innerHTML = `
            <div>
              <strong>${log.target_item}</strong><br/>
              <span style="opacity:0.6; font-size:10px;">${log.module_name} (${log.confidence}% conf)</span>
            </div>
            <span class="feedback-badge ${badgeClass}">${icon} ${log.actual_status}</span>
          `;
          feedbackLog.appendChild(item);
        });
      }
    } catch (err) {
      console.error('Error loading feedback stats:', err);
    }
  }

  async function submitPredictionFeedback(e) {
    const btn = e.currentTarget;
    const body = {
      module_name: btn.getAttribute('data-module'),
      target_item: btn.getAttribute('data-item'),
      predicted_value: btn.getAttribute('data-value'),
      actual_status: btn.getAttribute('data-status'),
      confidence: parseFloat(btn.getAttribute('data-conf'))
    };

    try {
      const res = await API.post('/intelligence/feedback', body);
      
      // Visual response: disable buttons & show gratitude
      const container = btn.closest('.feedback-interactive-buttons');
      container.innerHTML = `<span style="color:var(--color-emerald); font-size:11px; font-weight:700;">✓ Thanks for training the model! (+2% accuracy weight)</span>`;
      
      // Reload stats
      loadFeedbackStats();
    } catch (err) {
      console.error('Error submitting feedback:', err);
    }
  }
});
