/* ═══════════════════════════════════════════════════════════════
   EcoSentinel — Chart.js Configurations & Helpers
   Shared chart themes, gradient helpers, and default configs
   ═══════════════════════════════════════════════════════════════ */

// ──────────────────────────────────────
// Chart.js Global Defaults
// ──────────────────────────────────────
function initChartDefaults() {
  if (typeof Chart === 'undefined') return;

  Chart.defaults.color = '#9aa5c4';
  Chart.defaults.borderColor = 'rgba(255, 255, 255, 0.06)';
  Chart.defaults.font.family = "'Inter', sans-serif";
  Chart.defaults.font.size = 12;
  Chart.defaults.plugins.legend.labels.usePointStyle = true;
  Chart.defaults.plugins.legend.labels.pointStyle = 'circle';
  Chart.defaults.plugins.legend.labels.padding = 20;
  Chart.defaults.plugins.tooltip.backgroundColor = 'rgba(12, 18, 41, 0.95)';
  Chart.defaults.plugins.tooltip.titleColor = '#eaf0ff';
  Chart.defaults.plugins.tooltip.bodyColor = '#9aa5c4';
  Chart.defaults.plugins.tooltip.borderColor = 'rgba(255, 255, 255, 0.1)';
  Chart.defaults.plugins.tooltip.borderWidth = 1;
  Chart.defaults.plugins.tooltip.cornerRadius = 10;
  Chart.defaults.plugins.tooltip.padding = 12;
  Chart.defaults.plugins.tooltip.displayColors = true;
  Chart.defaults.plugins.tooltip.boxPadding = 4;
  Chart.defaults.elements.point.radius = 0;
  Chart.defaults.elements.point.hoverRadius = 5;
  Chart.defaults.elements.point.hitRadius = 20;
  Chart.defaults.elements.line.tension = 0.4;
  Chart.defaults.elements.line.borderWidth = 2.5;
  Chart.defaults.animation.duration = 1000;
  Chart.defaults.animation.easing = 'easeOutQuart';
}

// ──────────────────────────────────────
// Gradient Helpers
// ──────────────────────────────────────
function createGradient(ctx, colorTop, colorBottom, height = 300) {
  const gradient = ctx.createLinearGradient(0, 0, 0, height);
  gradient.addColorStop(0, colorTop);
  gradient.addColorStop(1, colorBottom);
  return gradient;
}

function emeraldGradient(ctx, h = 300) {
  return createGradient(ctx, 'rgba(0, 212, 170, 0.25)', 'rgba(0, 212, 170, 0.01)', h);
}

function cyanGradient(ctx, h = 300) {
  return createGradient(ctx, 'rgba(0, 180, 216, 0.25)', 'rgba(0, 180, 216, 0.01)', h);
}

function blueGradient(ctx, h = 300) {
  return createGradient(ctx, 'rgba(67, 97, 238, 0.25)', 'rgba(67, 97, 238, 0.01)', h);
}

function dangerGradient(ctx, h = 300) {
  return createGradient(ctx, 'rgba(255, 71, 87, 0.25)', 'rgba(255, 71, 87, 0.01)', h);
}

function warningGradient(ctx, h = 300) {
  return createGradient(ctx, 'rgba(255, 167, 38, 0.25)', 'rgba(255, 167, 38, 0.01)', h);
}

function purpleGradient(ctx, h = 300) {
  return createGradient(ctx, 'rgba(123, 47, 255, 0.25)', 'rgba(123, 47, 255, 0.01)', h);
}

// ──────────────────────────────────────
// Theme Colors
// ──────────────────────────────────────
const CHART_COLORS = {
  emerald: '#00d4aa',
  emeraldLight: '#00f5c4',
  cyan: '#00b4d8',
  cyanLight: '#48cae4',
  blue: '#4361ee',
  blueLight: '#7b93f5',
  purple: '#7b2fff',
  purpleLight: '#a06aff',
  danger: '#ff4757',
  dangerLight: '#ff6b7a',
  warning: '#ffa726',
  warningLight: '#ffcc80',
  text: '#9aa5c4',
  textMuted: '#5a6486',
  grid: 'rgba(255, 255, 255, 0.04)',
};

// ──────────────────────────────────────
// Common Scale Configs
// ──────────────────────────────────────
const commonScales = {
  x: {
    grid: { color: CHART_COLORS.grid, drawBorder: false },
    ticks: { maxTicksLimit: 10, padding: 8 },
  },
  y: {
    grid: { color: CHART_COLORS.grid, drawBorder: false },
    ticks: { padding: 8 },
    beginAtZero: false,
  },
};

// ──────────────────────────────────────
// Create Line Chart
// ──────────────────────────────────────
function createLineChart(canvasId, config) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return null;

  const ctx = canvas.getContext('2d');

  const defaults = {
    type: 'line',
    data: {
      labels: config.labels || [],
      datasets: (config.datasets || []).map(ds => ({
        label: ds.label || '',
        data: ds.data || [],
        borderColor: ds.color || CHART_COLORS.emerald,
        backgroundColor: ds.gradient ? ds.gradient(ctx) : 'transparent',
        fill: ds.fill !== undefined ? ds.fill : true,
        tension: ds.tension || 0.4,
        borderWidth: ds.borderWidth || 2.5,
        pointRadius: ds.pointRadius || 0,
        pointHoverRadius: ds.pointHoverRadius || 5,
        pointBackgroundColor: ds.color || CHART_COLORS.emerald,
        borderDash: ds.borderDash || [],
        ...ds.extra,
      })),
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          display: config.showLegend !== undefined ? config.showLegend : true,
          position: 'top',
          align: 'end',
        },
        tooltip: config.tooltip || {},
      },
      scales: {
        x: {
          ...commonScales.x,
          ...(config.xScale || {}),
        },
        y: {
          ...commonScales.y,
          ...(config.yScale || {}),
        },
      },
      ...(config.options || {}),
    },
  };

  return new Chart(ctx, defaults);
}

// ──────────────────────────────────────
// Create Bar Chart
// ──────────────────────────────────────
function createBarChart(canvasId, config) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return null;

  const ctx = canvas.getContext('2d');

  return new Chart(ctx, {
    type: 'bar',
    data: {
      labels: config.labels || [],
      datasets: (config.datasets || []).map(ds => ({
        label: ds.label || '',
        data: ds.data || [],
        backgroundColor: ds.colors || ds.color || CHART_COLORS.emerald,
        borderRadius: ds.borderRadius || 6,
        borderSkipped: false,
        barThickness: ds.barThickness || 'flex',
        maxBarThickness: ds.maxBarThickness || 40,
        ...ds.extra,
      })),
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: config.showLegend || false },
      },
      scales: {
        x: {
          ...commonScales.x,
          grid: { display: false },
          ...(config.xScale || {}),
        },
        y: {
          ...commonScales.y,
          ...(config.yScale || {}),
        },
      },
      ...(config.options || {}),
    },
  });
}

// ──────────────────────────────────────
// Create Doughnut Chart
// ──────────────────────────────────────
function createDoughnutChart(canvasId, config) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return null;

  return new Chart(canvas, {
    type: 'doughnut',
    data: {
      labels: config.labels || [],
      datasets: [{
        data: config.data || [],
        backgroundColor: config.colors || [CHART_COLORS.emerald, CHART_COLORS.cyan, CHART_COLORS.blue, CHART_COLORS.purple],
        borderWidth: 0,
        spacing: 3,
        borderRadius: 4,
      }],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      cutout: config.cutout || '70%',
      plugins: {
        legend: {
          display: config.showLegend !== undefined ? config.showLegend : true,
          position: 'bottom',
          labels: { padding: 16 },
        },
      },
      ...(config.options || {}),
    },
  });
}

// ──────────────────────────────────────
// Create Radar Chart
// ──────────────────────────────────────
function createRadarChart(canvasId, config) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return null;

  const ctx = canvas.getContext('2d');

  return new Chart(ctx, {
    type: 'radar',
    data: {
      labels: config.labels || [],
      datasets: (config.datasets || []).map(ds => ({
        label: ds.label || '',
        data: ds.data || [],
        borderColor: ds.color || CHART_COLORS.emerald,
        backgroundColor: ds.bgColor || 'rgba(0, 212, 170, 0.1)',
        borderWidth: 2,
        pointRadius: 3,
        pointBackgroundColor: ds.color || CHART_COLORS.emerald,
        ...ds.extra,
      })),
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      scales: {
        r: {
          grid: { color: 'rgba(255, 255, 255, 0.06)' },
          angleLines: { color: 'rgba(255, 255, 255, 0.06)' },
          pointLabels: { color: '#9aa5c4', font: { size: 11 } },
          ticks: {
            display: false,
            stepSize: config.stepSize || 20,
          },
          beginAtZero: true,
        },
      },
      plugins: {
        legend: {
          display: config.showLegend !== undefined ? config.showLegend : true,
          position: 'top',
        },
      },
      ...(config.options || {}),
    },
  });
}

// ──────────────────────────────────────
// Update Chart Data
// ──────────────────────────────────────
function updateChartData(chart, labels, datasets) {
  if (!chart) return;

  chart.data.labels = labels;
  datasets.forEach((ds, i) => {
    if (chart.data.datasets[i]) {
      chart.data.datasets[i].data = ds.data;
      if (ds.borderColor) chart.data.datasets[i].borderColor = ds.borderColor;
    }
  });
  chart.update('none');
}

// ──────────────────────────────────────
// Add Data Point (real-time)
// ──────────────────────────────────────
function addChartDataPoint(chart, label, dataPoints, maxPoints = 30) {
  if (!chart) return;

  chart.data.labels.push(label);
  dataPoints.forEach((value, i) => {
    if (chart.data.datasets[i]) {
      chart.data.datasets[i].data.push(value);
    }
  });

  // Remove oldest points if exceeding max
  while (chart.data.labels.length > maxPoints) {
    chart.data.labels.shift();
    chart.data.datasets.forEach(ds => ds.data.shift());
  }

  chart.update('none');
}

// Init on load
document.addEventListener('DOMContentLoaded', initChartDefaults);
