/* ═══════════════════════════════════════════════════════════════
   EcoSentinel — Global App Module
   Navigation, theme management, Socket.io connection, utilities
   ═══════════════════════════════════════════════════════════════ */

// ──────────────────────────────────────
// Socket.io Connection
// ──────────────────────────────────────
let socket = null;

function initSocket() {
  if (typeof io !== 'undefined') {
    socket = io();

    socket.on('connect', () => {
      console.log('🔌 Connected to EcoSentinel server');
      updateConnectionStatus(true);
    });

    socket.on('disconnect', () => {
      console.log('⚠️ Disconnected from server');
      updateConnectionStatus(false);
    });

    socket.on('liveData', (data) => {
      document.dispatchEvent(new CustomEvent('liveData', { detail: data }));
    });

    socket.on('waterUpdate', (data) => {
      document.dispatchEvent(new CustomEvent('waterUpdate', { detail: data }));
    });

    socket.on('newSighting', (data) => {
      document.dispatchEvent(new CustomEvent('newSighting', { detail: data }));
    });

    socket.on('weatherUpdate', (data) => {
      document.dispatchEvent(new CustomEvent('weatherUpdate', { detail: data }));
    });

    socket.on('newDisaster', (data) => {
      document.dispatchEvent(new CustomEvent('newDisaster', { detail: data }));
    });

    socket.on('newAlert', (alert) => {
      document.dispatchEvent(new CustomEvent('newAlert', { detail: alert }));
      showToast(alert.severity, alert.title, alert.message);
    });
  }
}

function updateConnectionStatus(connected) {
  const indicators = document.querySelectorAll('.last-update__dot, .live-badge::before');
  indicators.forEach(el => {
    el.style.background = connected ? 'var(--color-success)' : 'var(--color-danger)';
  });
}

// ──────────────────────────────────────
// Navbar
// ──────────────────────────────────────
function initNavbar() {
  const navbar = document.querySelector('.navbar');
  const toggle = document.querySelector('.navbar__toggle');
  const nav = document.querySelector('.navbar__nav');

  // Scroll effect
  if (navbar) {
    window.addEventListener('scroll', () => {
      navbar.classList.toggle('scrolled', window.scrollY > 20);
    });
  }

  // Mobile toggle
  if (toggle && nav) {
    toggle.addEventListener('click', () => {
      nav.classList.toggle('open');
      const spans = toggle.querySelectorAll('span');
      if (nav.classList.contains('open')) {
        spans[0].style.transform = 'rotate(45deg) translate(5px, 5px)';
        spans[1].style.opacity = '0';
        spans[2].style.transform = 'rotate(-45deg) translate(5px, -5px)';
      } else {
        spans[0].style.transform = '';
        spans[1].style.opacity = '';
        spans[2].style.transform = '';
      }
    });
  }

  // Active link
  const currentPage = window.location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.navbar__link').forEach(link => {
    const href = link.getAttribute('href');
    if (href === currentPage || (currentPage === '' && href === 'index.html')) {
      link.classList.add('active');
    }
  });
}

// ──────────────────────────────────────
// Intersection Observer (Reveal Animations)
// ──────────────────────────────────────
function initRevealAnimations() {
  const elements = document.querySelectorAll('.reveal, .reveal-left, .reveal-right');
  if (!elements.length) return;

  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry, index) => {
      if (entry.isIntersecting) {
        setTimeout(() => {
          entry.target.classList.add('visible');
        }, index * 100);
        observer.unobserve(entry.target);
      }
    });
  }, { threshold: 0.1, rootMargin: '0px 0px -50px 0px' });

  elements.forEach(el => observer.observe(el));
}

// ──────────────────────────────────────
// Toast Notifications
// ──────────────────────────────────────
function showToast(type, title, message, duration = 5000) {
  let container = document.querySelector('.toast-container');
  if (!container) {
    container = document.createElement('div');
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast ${type}`;

  const icons = { critical: '🔴', warning: '🟡', info: '🔵', success: '🟢' };

  toast.innerHTML = `
    <span class="toast__icon">${icons[type] || '📌'}</span>
    <div class="toast__content">
      <strong>${title}</strong>
      <p style="margin-top:2px;opacity:0.8;font-size:0.8rem">${message}</p>
    </div>
  `;

  container.appendChild(toast);

  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(100%)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, duration);
}

// ──────────────────────────────────────
// Animated Counters
// ──────────────────────────────────────
function animateCounter(element, target, duration = 1500, suffix = '') {
  const start = 0;
  const startTime = performance.now();

  function update(currentTime) {
    const elapsed = currentTime - startTime;
    const progress = Math.min(elapsed / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3); // easeOutCubic
    const current = Math.round(start + (target - start) * eased);

    element.textContent = current.toLocaleString() + suffix;

    if (progress < 1) {
      requestAnimationFrame(update);
    }
  }

  requestAnimationFrame(update);
}

// ──────────────────────────────────────
// Particle Background (Landing page)
// ──────────────────────────────────────
function initParticles(canvasId) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;

  const ctx = canvas.getContext('2d');
  let particles = [];
  let animationId;

  function resize() {
    canvas.width = canvas.parentElement.offsetWidth;
    canvas.height = canvas.parentElement.offsetHeight;
  }

  class Particle {
    constructor() {
      this.reset();
    }

    reset() {
      this.x = Math.random() * canvas.width;
      this.y = Math.random() * canvas.height;
      this.size = Math.random() * 2 + 0.5;
      this.speedX = (Math.random() - 0.5) * 0.5;
      this.speedY = (Math.random() - 0.5) * 0.5;
      this.opacity = Math.random() * 0.5 + 0.1;
      this.color = Math.random() > 0.5 ? '0, 212, 170' : '0, 180, 216';
    }

    update() {
      this.x += this.speedX;
      this.y += this.speedY;

      if (this.x < 0 || this.x > canvas.width) this.speedX *= -1;
      if (this.y < 0 || this.y > canvas.height) this.speedY *= -1;
    }

    draw() {
      ctx.beginPath();
      ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
      ctx.fillStyle = `rgba(${this.color}, ${this.opacity})`;
      ctx.fill();
    }
  }

  function init() {
    resize();
    particles = [];
    const count = Math.min(80, Math.floor((canvas.width * canvas.height) / 15000));
    for (let i = 0; i < count; i++) {
      particles.push(new Particle());
    }
  }

  function drawConnections() {
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = particles[i].x - particles[j].x;
        const dy = particles[i].y - particles[j].y;
        const distance = Math.sqrt(dx * dx + dy * dy);

        if (distance < 150) {
          const opacity = (1 - distance / 150) * 0.15;
          ctx.beginPath();
          ctx.moveTo(particles[i].x, particles[i].y);
          ctx.lineTo(particles[j].x, particles[j].y);
          ctx.strokeStyle = `rgba(0, 212, 170, ${opacity})`;
          ctx.lineWidth = 0.5;
          ctx.stroke();
        }
      }
    }
  }

  function animate() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    particles.forEach(p => {
      p.update();
      p.draw();
    });

    drawConnections();
    animationId = requestAnimationFrame(animate);
  }

  window.addEventListener('resize', () => {
    cancelAnimationFrame(animationId);
    init();
    animate();
  });

  init();
  animate();
}

// ──────────────────────────────────────
// API Helpers
// ──────────────────────────────────────
const API = {
  async get(endpoint) {
    try {
      const res = await fetch(`/api${endpoint}`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      console.error(`API Error [${endpoint}]:`, err);
      return null;
    }
  },

  async post(endpoint, data) {
    try {
      const res = await fetch(`/api${endpoint}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.json();
    } catch (err) {
      console.error(`API Error [${endpoint}]:`, err);
      return null;
    }
  }
};

// ──────────────────────────────────────
// Utility Functions
// ──────────────────────────────────────
function formatDate(dateStr) {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
}

function formatTime(dateStr) {
  const date = new Date(dateStr);
  return date.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
}

function formatDateTime(dateStr) {
  return `${formatDate(dateStr)} ${formatTime(dateStr)}`;
}

function timeAgo(dateStr) {
  const now = new Date();
  const then = new Date(dateStr);
  const diffMs = now - then;
  const diffMins = Math.floor(diffMs / 60000);

  if (diffMins < 1) return 'just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  return `${diffDays}d ago`;
}

function getAqiCategory(aqi) {
  if (aqi <= 50) return { label: 'Good', color: '#00d4aa', class: 'good' };
  if (aqi <= 100) return { label: 'Moderate', color: '#ffa726', class: 'moderate' };
  if (aqi <= 150) return { label: 'Unhealthy (Sensitive)', color: '#ff8a65', class: 'unhealthy' };
  if (aqi <= 200) return { label: 'Unhealthy', color: '#ff4757', class: 'unhealthy' };
  if (aqi <= 300) return { label: 'Very Unhealthy', color: '#7b2fff', class: 'hazardous' };
  return { label: 'Hazardous', color: '#8b0000', class: 'hazardous' };
}

function getWqiCategory(wqi) {
  if (wqi >= 80) return { label: 'Excellent', color: '#00d4aa' };
  if (wqi >= 60) return { label: 'Good', color: '#48cae4' };
  if (wqi >= 40) return { label: 'Fair', color: '#ffa726' };
  if (wqi >= 20) return { label: 'Poor', color: '#ff4757' };
  return { label: 'Critical', color: '#8b0000' };
}

function getConservationColor(status) {
  const map = {
    'Critically Endangered': '#ff4757',
    'Endangered': '#ff6b7a',
    'Vulnerable': '#ffa726',
    'Near Threatened': '#ffcc80',
    'Least Concern': '#00d4aa',
  };
  return map[status] || '#9aa5c4';
}

function getConservationAbbr(status) {
  const map = {
    'Critically Endangered': 'CR',
    'Endangered': 'EN',
    'Vulnerable': 'VU',
    'Near Threatened': 'NT',
    'Least Concern': 'LC',
  };
  return map[status] || '??';
}

// ──────────────────────────────────────
// Gauge SVG Generator
// ──────────────────────────────────────
function createGaugeSVG(value, max, color, size = 120) {
  const radius = (size - 16) / 2;
  const circumference = 2 * Math.PI * radius;
  const progress = Math.min(value / max, 1);
  const dashOffset = circumference * (1 - progress);

  return `
    <svg width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
      <circle cx="${size / 2}" cy="${size / 2}" r="${radius}"
        class="gauge__track" stroke-width="8" fill="none" stroke="rgba(255,255,255,0.05)" />
      <circle cx="${size / 2}" cy="${size / 2}" r="${radius}"
        class="gauge__fill" stroke-width="8" fill="none" stroke="${color}"
        stroke-linecap="round"
        stroke-dasharray="${circumference}"
        stroke-dashoffset="${dashOffset}"
        transform="rotate(-90 ${size / 2} ${size / 2})"
        style="transition: stroke-dashoffset 1.5s ease" />
    </svg>
  `;
}

// ──────────────────────────────────────
// Initialization
// ──────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  initNavbar();
  initRevealAnimations();
  initSocket();
});
