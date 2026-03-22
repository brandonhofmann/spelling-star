import { openDB, getSettings } from './db.js';
import { setMuted } from './audio.js';

const root = document.getElementById('game-root');
let db = null;

const routes = {
  'home': () => import('./home.js').then(m => m.render(root, db)),
  'game/wordsearch': () => import('./games/wordsearch.js').then(m => m.render(root, db)),
  'game/jumble': () => import('./games/jumble.js').then(m => m.render(root, db)),
  'game/lostletters': () => import('./games/lostletters.js').then(m => m.render(root, db)),
  'game/hangman': () => import('./games/hangman.js').then(m => m.render(root, db)),
  'game/spellingtest': () => import('./games/spellingtest.js').then(m => m.render(root, db)),
  'parent': () => import('./parent.js').then(m => m.render(root, db)),
};

function navigate() {
  const hash = location.hash.slice(1) || 'home';
  const handler = routes[hash];
  if (handler) {
    handler();
  } else {
    location.hash = '#home';
  }
}

function showError() {
  root.innerHTML = `
    <div class="screen" style="justify-content: center; padding: 32px; text-align: center;">
      <div style="font-size: 64px; margin-bottom: 16px;">⭐</div>
      <h1 style="color: var(--gold); margin-bottom: 16px;">Oops!</h1>
      <p style="font-size: 1.1rem; line-height: 1.6; max-width: 300px;">
        Spelling Star needs to be added to your home screen to save your words and progress.
      </p>
      <button class="btn btn-primary" style="margin-top: 24px;" onclick="location.reload()">
        Try Again
      </button>
    </div>
  `;
}

async function init() {
  try {
    db = await openDB();
    // Load sound preference
    const settings = await getSettings(db);
    setMuted(!!settings.soundMuted);
  } catch (e) {
    console.error('Failed to open DB:', e);
    showError();
    return;
  }

  window.addEventListener('hashchange', navigate);
  navigate();
}

// Register service worker and check for updates
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').then(reg => {
    // Only show update banner for actual updates, not first install
    if (!navigator.serviceWorker.controller) return; // First install — no existing worker

    reg.addEventListener('updatefound', () => {
      const newWorker = reg.installing;
      newWorker.addEventListener('statechange', () => {
        if (newWorker.state === 'activated') {
          const banner = document.createElement('div');
          banner.className = 'install-banner';
          banner.innerHTML = `
            <p>New version available!</p>
            <button class="install-dismiss" onclick="location.reload()">Update</button>
          `;
          document.body.prepend(banner);
        }
      });
    });
  }).catch(() => {});
}

init();
