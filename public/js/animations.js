/**
 * public/js/animations.js
 * ---------------------------------------------------------------------------
 * Signature Magical Task Completion Animation & Motivational Feedback.
 * Triggers ONLY when a pending task transitions to completed.
 */

const MOTIVATIONAL_MESSAGES = [
  'YAY! Another task completed! ✨',
  "You're making progress! Keep going! 🌟",
  'One step closer to your goals! 💜',
  'Look at you being productive! 🚀',
  'Awesome momentum! Proud of you! 🎉',
  'Small steps lead to big dreams! 🌈'
];

const CONFETTI_COLORS = ['#7c3aed', '#ec4899', '#10b981', '#f59e0b', '#3b82f6', '#a78bfa'];
const SPARKLE_SYMBOLS = ['✨', '⭐', '🌟', '💜', '💫'];

/**
 * Triggers sparkling stars and colorful confetti around a target DOM element.
 * @param {HTMLElement} targetEl - The checkbox or task card element.
 */
function triggerSparkleAndConfetti(targetEl) {
  const rect = targetEl ? targetEl.getBoundingClientRect() : { left: window.innerWidth / 2, top: window.innerHeight / 2, width: 24, height: 24 };
  const originX = rect.left + rect.width / 2;
  const originY = rect.top + rect.height / 2;

  // 1. Spawn sparkling stars
  for (let i = 0; i < 10; i++) {
    const star = document.createElement('span');
    star.className = 'sparkle-particle';
    star.textContent = SPARKLE_SYMBOLS[i % SPARKLE_SYMBOLS.length];
    const angle = (Math.PI * 2 * i) / 10 + (Math.random() * 0.4 - 0.2);
    const distance = 45 + Math.random() * 55;
    star.style.left = `${originX}px`;
    star.style.top = `${originY}px`;
    star.style.setProperty('--tx', `${Math.cos(angle) * distance}px`);
    star.style.setProperty('--ty', `${Math.sin(angle) * distance - 15}px`);
    document.body.appendChild(star);
    setTimeout(() => star.remove(), 950);
  }

  // 2. Spawn colorful confetti pieces
  for (let i = 0; i < 18; i++) {
    const piece = document.createElement('span');
    piece.className = 'confetti-piece';
    piece.style.backgroundColor = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
    piece.style.left = `${originX}px`;
    piece.style.top = `${originY}px`;
    const cx = (Math.random() - 0.5) * 180;
    const cy = (Math.random() - 0.7) * 160 + 30;
    piece.style.setProperty('--cx', `${cx}px`);
    piece.style.setProperty('--cy', `${cy}px`);
    document.body.appendChild(piece);
    setTimeout(() => piece.remove(), 1250);
  }
}

/**
 * Displays a motivational toast notification.
 * @param {string} message - Main text to display.
 * @param {string} subtext - Optional secondary text (e.g., XP gained).
 * @param {boolean} isCelebration - Whether to style as a completion celebration.
 */
function showToast(message, subtext = '', isCelebration = false) {
  let container = document.getElementById('toastContainer');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toastContainer';
    container.className = 'toast-container';
    document.body.appendChild(container);
  }

  const toast = document.createElement('div');
  toast.className = `toast ${isCelebration ? 'celebration' : ''}`;
  toast.innerHTML = `
    <div style="font-size:1.35rem;">${isCelebration ? '🎉' : '✨'}</div>
    <div>
      <div style="font-weight:700;font-size:0.92rem;color:#1e1b3a;">${message}</div>
      ${subtext ? `<div style="font-size:0.8rem;color:#646182;margin-top:2px;">${subtext}</div>` : ''}
    </div>
  `;

  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    toast.style.transform = 'translateX(24px)';
    toast.style.transition = 'all 0.3s ease';
    setTimeout(() => toast.remove(), 300);
  }, 3600);
}

/**
 * Grand celebration when ALL tasks in the workspace are completed.
 */
function triggerAllTasksCompletedCelebration() {
  // Multi-burst confetti across the top of the screen
  for (let i = 0; i < 45; i++) {
    const piece = document.createElement('span');
    piece.className = 'confetti-piece';
    piece.style.backgroundColor = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
    piece.style.left = `${Math.random() * window.innerWidth}px`;
    piece.style.top = `${Math.random() * 140}px`;
    piece.style.setProperty('--cx', `${(Math.random() - 0.5) * 200}px`);
    piece.style.setProperty('--cy', `${180 + Math.random() * 240}px`);
    document.body.appendChild(piece);
    setTimeout(() => piece.remove(), 1400);
  }

  showToast(
    'INCREDIBLE! Every single task is completed! 🏆✨',
    'You crushed your entire to-do list! Take a moment to celebrate!',
    true
  );
}

/**
 * Main entry point called after a pending -> completed transition succeeds.
 */
function celebrateTaskCompletion(cardElement, xpGained = 0, newlyUnlocked = [], allCompleted = false) {
  if (cardElement) {
    cardElement.classList.add('celebrating');
    const checkbox = cardElement.querySelector('.task-checkbox');
    if (checkbox) checkbox.classList.add('checked');
    triggerSparkleAndConfetti(checkbox || cardElement);
  } else {
    triggerSparkleAndConfetti(null);
  }

  const randomMsg = MOTIVATIONAL_MESSAGES[Math.floor(Math.random() * MOTIVATIONAL_MESSAGES.length)];
  const xpText = xpGained > 0 ? `+${xpGained} XP earned!` : 'Progress saved!';
  showToast(randomMsg, xpText, true);

  if (Array.isArray(newlyUnlocked) && newlyUnlocked.length > 0) {
    newlyUnlocked.forEach((badge, idx) => {
      setTimeout(() => {
        showToast(`Achievement Unlocked: ${badge.title} 🏅`, badge.description, true);
      }, (idx + 1) * 700);
    });
  }

  if (allCompleted) {
    setTimeout(triggerAllTasksCompletedCelebration, 500);
  }
}

window.TaskFlowAnimations = {
  celebrateTaskCompletion,
  showToast,
  triggerSparkleAndConfetti,
  triggerAllTasksCompletedCelebration
};
