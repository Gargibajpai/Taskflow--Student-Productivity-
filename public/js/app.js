/**
 * public/js/app.js
 * ---------------------------------------------------------------------------
 * Shared application utilities: Fetch API client, theme/settings loader,
 * motivational quotes, internship countdown, and navigation helpers.
 */

const DAILY_QUOTES = [
  '“Small steps every day add up to big results. Keep showing up!”',
  '“Focus on progress, not perfection. You are doing great!”',
  '“Your future self will thank you for the effort you put in today.”',
  '“Discipline is choosing between what you want now and what you want most.”',
  '“Dream big, plan smart, execute consistently.”',
  '“Every completed task is a victory worth celebrating!”'
];

/**
 * Wrapper around Fetch API for communicating with the Express backend.
 */
async function apiRequest(url, options = {}) {
  const config = {
    headers: { 'Content-Type': 'application/json', ...(options.headers || {}) },
    ...options
  };

  const response = await fetch(url, config);
  const payload = await response.json().catch(() => ({}));

  if (!response.ok) {
    throw new Error(payload.message || `Request failed (${response.status})`);
  }
  return payload;
}

/**
 * Escapes HTML special characters to prevent XSS when rendering user text.
 */
function escapeHtml(str) {
  if (str === null || str === undefined) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Formats a YYYY-MM-DD date string into a readable format (e.g., 20 Dec 2026).
 */
function formatDate(dateStr) {
  if (!dateStr) return 'No deadline';
  const clean = String(dateStr).slice(0, 10);
  const [y, m, d] = clean.split('-').map(Number);
  if (!y || !m || !d) return dateStr;
  const dateObj = new Date(y, m - 1, d);
  return dateObj.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });
}

/**
 * Calculates days remaining until a target YYYY-MM-DD date (e.g., 2026-12-20).
 */
function getDaysRemaining(targetDateStr) {
  const clean = String(targetDateStr).slice(0, 10);
  const [y, m, d] = clean.split('-').map(Number);
  const target = new Date(y, m - 1, d);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diffMs = target - today;
  return Math.ceil(diffMs / (1000 * 60 * 60 * 24));
}

/**
 * Loads user settings & gamification stats and updates sidebar/topbar UI.
 */
async function syncUserHeaderAndTheme() {
  try {
    const res = await apiRequest('/api/settings');
    const settings = res.data;
    if (!settings) return;

    // Apply saved theme & accent color
    if (settings.theme) {
      document.body.setAttribute('data-theme', settings.theme);
    }
    if (settings.accent_color) {
      document.documentElement.style.setProperty('--accent', settings.accent_color);
    }

    // Update user name & avatar initial
    const nameEls = document.querySelectorAll('[data-user-name]');
    nameEls.forEach((el) => {
      el.textContent = settings.display_name || 'Student';
    });

    const avatarEl = document.getElementById('userAvatar');
    if (avatarEl && settings.display_name) {
      avatarEl.textContent = settings.display_name.trim().charAt(0).toUpperCase();
    }

    // Update XP & Streak pills
    const xpEl = document.getElementById('topbarXp');
    if (xpEl) xpEl.textContent = `${settings.xp_points || 0} XP`;

    const streakEl = document.getElementById('topbarStreak');
    if (streakEl) streakEl.textContent = `${settings.current_streak || 0} Day Streak`;

    // Sidebar level progress (every 100 XP = 1 Level)
    const xp = Number(settings.xp_points) || 0;
    const level = Math.floor(xp / 100) + 1;
    const levelProgress = xp % 100;

    const levelEl = document.getElementById('sidebarLevel');
    const xpLabelEl = document.getElementById('sidebarXpLabel');
    const xpBarEl = document.getElementById('sidebarXpBar');

    if (levelEl) levelEl.textContent = `Level ${level}`;
    if (xpLabelEl) xpLabelEl.textContent = `${xp} XP`;
    if (xpBarEl) xpBarEl.style.width = `${Math.max(8, levelProgress)}%`;
  } catch (err) {
    console.warn('Could not sync user settings:', err.message);
  }
}

/**
 * Initializes shared UI interactions on every page.
 */
function initAppShell() {
  // Mobile sidebar drawer toggle
  const menuBtn = document.getElementById('mobileMenuBtn');
  const sidebar = document.getElementById('sidebar');
  if (menuBtn && sidebar) {
    menuBtn.addEventListener('click', () => {
      sidebar.classList.toggle('open');
    });

    document.addEventListener('click', (e) => {
      if (
        window.innerWidth <= 820 &&
        sidebar.classList.contains('open') &&
        !sidebar.contains(e.target) &&
        !menuBtn.contains(e.target)
      ) {
        sidebar.classList.remove('open');
      }
    });
  }

  // Current date display
  const currentDateEl = document.getElementById('currentDateDisplay');
  if (currentDateEl) {
    currentDateEl.textContent = new Date().toLocaleDateString('en-IN', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
      year: 'numeric'
    });
  }

  // Motivational quote rotation
  const quoteEl = document.getElementById('motivationalQuote');
  if (quoteEl) {
    let idx = Math.floor(Math.random() * DAILY_QUOTES.length);
    quoteEl.textContent = DAILY_QUOTES[idx];
    const refreshQuoteBtn = document.getElementById('refreshQuoteBtn');
    if (refreshQuoteBtn) {
      refreshQuoteBtn.addEventListener('click', () => {
        idx = (idx + 1) % DAILY_QUOTES.length;
        quoteEl.textContent = DAILY_QUOTES[idx];
      });
    }
  }

  // Internship countdown (20 December 2026)
  const countdownEl = document.getElementById('internshipCountdownDays');
  if (countdownEl) {
    const daysLeft = getDaysRemaining('2026-12-20');
    countdownEl.textContent = daysLeft > 0 ? `${daysLeft} Days` : daysLeft === 0 ? 'Today!' : 'Deadline Passed';
  }

  // Render Lucide icons if loaded
  if (window.lucide) {
    window.lucide.createIcons();
  }

  syncUserHeaderAndTheme();
}

document.addEventListener('DOMContentLoaded', initAppShell);

window.TaskFlowApp = {
  apiRequest,
  escapeHtml,
  formatDate,
  getDaysRemaining,
  syncUserHeaderAndTheme
};
