import { getActiveWordSet, getProgress, getRewards, getSettings, saveSettings } from './db.js';
import { renderMascot } from './components/mascot.js';
import { unlockAudio } from './audio.js';

const GAMES = [
  { id: 'wordsearch', name: 'Word Search', icon: '🔍', hash: '#game/wordsearch' },
  { id: 'jumble', name: 'Jumble', icon: '🔀', hash: '#game/jumble' },
  { id: 'lostletters', name: 'Lost Letters', icon: '🔤', hash: '#game/lostletters' },
  { id: 'hangman', name: 'Hangman', icon: '⭐', hash: '#game/hangman' },
  { id: 'spellingtest', name: 'Spelling Test', icon: '🔊', hash: '#game/spellingtest' },
];

export async function render(root, db) {
  const wordSet = await getActiveWordSet(db);
  const rewards = await getRewards(db);
  const settings = await getSettings(db);

  const playedGames = new Set();
  if (wordSet) {
    const progress = await getProgress(db, wordSet.id);
    progress.forEach(p => playedGames.add(p.game));
  }

  const hasWords = wordSet && wordSet.words.length > 0;

  const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const installMsg = isIOS
    ? 'Tap <strong>Share</strong> then <strong>Add to Home Screen</strong> for the best experience!'
    : 'Add Spelling Star to your home screen for the best experience!';
  const installBanner = !settings.installPromptDismissed && !window.navigator.standalone ? `
    <div class="install-banner" id="install-banner">
      <p>${installMsg}</p>
      <button class="install-dismiss" data-action="dismiss-install">Got it</button>
    </div>
  ` : '';

  root.innerHTML = `
    <div class="screen home-screen">
      <div class="stars-bg"></div>
      ${installBanner}
      <button class="home-gear" data-action="parent" aria-label="Parent Mode">⚙️</button>
      <div class="home-content">
        ${renderMascot('happy', 120)}
        <h1 class="home-title">Spelling Star</h1>
        ${hasWords
          ? `<p class="home-set-name">${wordSet.name}</p>`
          : `<p class="home-set-name" style="color: var(--pink);">No words yet — tap ⚙️ to add some!</p>`
        }
        <div class="home-stats">
          <span class="home-stat">⭐ ${rewards.totalStars}</span>
          ${rewards.currentStreak > 0 ? `<span class="home-stat">🔥 ${rewards.currentStreak}</span>` : ''}
        </div>
      </div>
      <div class="home-games">
        ${GAMES.map(g => {
          const played = playedGames.has(g.id);
          return `
            <a class="home-game-btn${hasWords ? '' : ' home-game-btn-disabled'}"
              ${hasWords ? `href="${g.hash}"` : ''}
              data-game="${g.id}">
              <span class="home-game-icon">${g.icon}</span>
              <span class="home-game-name">${g.name}</span>
              ${played ? '<span class="home-game-check">✓</span>' : ''}
            </a>
          `;
        }).join('')}
      </div>
    </div>
  `;

  root.addEventListener('click', unlockAudio, { once: true });

  root.querySelector('[data-action="dismiss-install"]')?.addEventListener('click', async () => {
    document.getElementById('install-banner')?.remove();
    await saveSettings(db, { ...settings, installPromptDismissed: true });
  });

  root.querySelector('[data-action="parent"]').addEventListener('click', () => {
    location.hash = '#parent';
  });
}
