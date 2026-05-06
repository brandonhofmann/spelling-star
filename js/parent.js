import { getSettings, saveSettings, getActiveWordSet, addWordSet, updateWordSet, archiveWordSet, getProgress, getRewards, saveRewards, clearProgress } from './db.js';
import { setMuted } from './audio.js';

// --- Word Validation (exported for tests) ---

export function parseWordInput(input) {
  return input
    .split(/[\n,]+/)
    .map(w => w.trim().toLowerCase().replace(/[‘’]/g, "'"))
    .filter(w => w.length > 0);
}

export function validateWords(words) {
  const errors = [];
  if (words.length < 3) errors.push('Need at least 3 words.');
  if (words.length > 20) errors.push('Maximum 20 words allowed.');

  for (const w of words) {
    if (w.length > 12) {
      errors.push(`"${w}" is too long (max 12 characters).`);
      break;
    }
    if (!/^[a-z]+('[a-z]+)*$/.test(w)) {
      errors.push(`"${w}" has invalid characters — letters and apostrophes only.`);
      break;
    }
  }

  const dupes = words.filter((w, i) => words.indexOf(w) !== i);
  if (dupes.length > 0) {
    errors.push(`Duplicate word: "${dupes[0]}".`);
  }

  return { valid: errors.length === 0, errors };
}

// --- PIN Hashing ---

async function hashPin(pin) {
  const data = new TextEncoder().encode(pin);
  const hash = await crypto.subtle.digest('SHA-256', data);
  return Array.from(new Uint8Array(hash)).map(b => b.toString(16).padStart(2, '0')).join('');
}

// --- Render ---

export async function render(root, db) {
  const settings = await getSettings(db);

  if (!settings.pin) {
    renderPinSetup(root, db, settings);
  } else {
    renderPinEntry(root, db, settings);
  }
}

function renderPinSetup(root, db, settings) {
  root.innerHTML = `
    <div class="screen parent-screen">
      <div class="parent-header">
        <a href="#home" class="parent-back">← Back</a>
        <h2>Set Up PIN</h2>
        <div></div>
      </div>
      <div class="parent-body">
        <p class="parent-info">Choose a 4-digit PIN to protect parent mode.</p>
        <div class="pin-display" id="pin-display"></div>
        <div class="pin-pad" id="pin-pad"></div>
        <p class="parent-error" id="pin-error"></p>
      </div>
    </div>
  `;
  setupPinPad(root, async (pin) => {
    const hashed = await hashPin(pin);
    await saveSettings(db, { ...settings, pin: hashed });
    renderParentDashboard(root, db);
  });
}

function renderPinEntry(root, db, settings) {
  root.innerHTML = `
    <div class="screen parent-screen">
      <div class="parent-header">
        <a href="#home" class="parent-back">← Back</a>
        <h2>Enter PIN</h2>
        <div></div>
      </div>
      <div class="parent-body">
        <div class="pin-display" id="pin-display"></div>
        <div class="pin-pad" id="pin-pad"></div>
        <p class="parent-error" id="pin-error"></p>
      </div>
    </div>
  `;
  setupPinPad(root, async (pin) => {
    const hashed = await hashPin(pin);
    if (hashed === settings.pin) {
      renderParentDashboard(root, db);
    } else {
      const err = document.getElementById('pin-error');
      if (err) err.textContent = 'Wrong PIN. Try again.';
      // Reset display
      const display = document.getElementById('pin-display');
      if (display) display.innerHTML = '○ ○ ○ ○';
    }
  });
}

function setupPinPad(root, onComplete) {
  let entered = '';
  const display = document.getElementById('pin-display');
  const pad = document.getElementById('pin-pad');

  display.innerHTML = '○ ○ ○ ○';
  pad.innerHTML = `
    ${[1,2,3,4,5,6,7,8,9,'',0,'⌫'].map(n => {
      if (n === '') return '<div></div>';
      return `<button class="pin-btn" data-val="${n}">${n}</button>`;
    }).join('')}
  `;

  pad.addEventListener('click', (e) => {
    const btn = e.target.closest('.pin-btn');
    if (!btn) return;
    const val = btn.dataset.val;

    if (val === '⌫') {
      entered = entered.slice(0, -1);
    } else if (entered.length < 4) {
      entered += val;
    }

    const dots = Array.from({ length: 4 }, (_, i) => i < entered.length ? '●' : '○');
    display.innerHTML = dots.join(' ');

    if (entered.length === 4) {
      setTimeout(() => onComplete(entered), 200);
      entered = '';
    }
  });
}

async function renderParentDashboard(root, db) {
  const wordSet = await getActiveWordSet(db);
  const rewards = await getRewards(db);
  const settings = await getSettings(db);

  let progressData = [];
  if (wordSet) {
    progressData = await getProgress(db, wordSet.id);
  }

  root.innerHTML = `
    <div class="screen parent-screen">
      <div class="parent-header">
        <a href="#home" class="parent-back">← Back</a>
        <h2>Parent Mode</h2>
        <div></div>
      </div>
      <div class="parent-tabs">
        <button class="parent-tab parent-tab-active" data-tab="words">Words</button>
        <button class="parent-tab" data-tab="progress">Progress</button>
        <button class="parent-tab" data-tab="settings">Settings</button>
      </div>
      <div class="parent-body" id="parent-content"></div>
    </div>
  `;

  const tabs = root.querySelectorAll('.parent-tab');
  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('parent-tab-active'));
      tab.classList.add('parent-tab-active');
      const content = document.getElementById('parent-content');
      switch (tab.dataset.tab) {
        case 'words': renderWordsTab(content, db, wordSet); break;
        case 'progress': renderProgressTab(content, db, wordSet, progressData, rewards); break;
        case 'settings': renderSettingsTab(content, db, settings); break;
      }
    });
  });

  renderWordsTab(document.getElementById('parent-content'), db, wordSet);
}

function renderWordsTab(container, db, wordSet) {
  const currentWords = wordSet ? wordSet.words.join('\n') : '';

  container.innerHTML = `
    <div class="parent-section">
      <h3>${wordSet ? 'Current Words' : 'Add Words'}</h3>
      <p class="parent-hint">Enter 3-20 words, one per line or comma-separated. Apostrophes OK (what's, don't).</p>
      <textarea class="parent-textarea" id="word-input" rows="8" placeholder="cat&#10;dog&#10;what's">${currentWords}</textarea>
      <p class="parent-error" id="word-error"></p>
      <div class="parent-actions">
        ${wordSet
          ? `<button class="btn btn-secondary" id="update-words">Update Words</button>
             <button class="btn btn-primary" id="push-new">Push New Words</button>`
          : `<button class="btn btn-primary" id="save-words">Save Words</button>`
        }
      </div>
    </div>
  `;

  const input = document.getElementById('word-input');
  const error = document.getElementById('word-error');

  const handleSave = async (isNew) => {
    const words = parseWordInput(input.value);
    const result = validateWords(words);
    if (!result.valid) {
      error.textContent = result.errors.join(' ');
      return;
    }
    error.textContent = '';

    if (isNew && wordSet) {
      if (!confirm('This will start a new set. Her current progress will be saved to history.')) return;
      await archiveWordSet(db, wordSet.id);
      await clearProgress(db, wordSet.id);
    }

    if (isNew || !wordSet) {
      const today = new Date();
      const name = 'Week of ' + today.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
      await addWordSet(db, { name, words });
    } else {
      await updateWordSet(db, wordSet.id, { words });
    }

    renderParentDashboard(document.querySelector('#game-root'), db);
  };

  document.getElementById('save-words')?.addEventListener('click', () => handleSave(true));
  document.getElementById('update-words')?.addEventListener('click', () => handleSave(false));
  document.getElementById('push-new')?.addEventListener('click', () => handleSave(true));
}

function renderProgressTab(container, db, wordSet, progressData, rewards) {
  if (!wordSet) {
    container.innerHTML = '<div class="parent-section"><p>No words added yet.</p></div>';
    return;
  }

  // Build per-word stats
  const wordStats = {};
  for (const word of wordSet.words) {
    wordStats[word] = { attempts: 0, successes: 0, games: new Set() };
  }
  for (const p of progressData) {
    if (wordStats[p.word]) {
      wordStats[p.word].attempts += p.attempts;
      wordStats[p.word].successes += p.successes;
      wordStats[p.word].games.add(p.game);
    }
  }

  const today = new Date().toISOString().split('T')[0];
  const playedToday = progressData.some(p => {
    const d = new Date(p.lastPlayed).toISOString().split('T')[0];
    return d === today;
  });

  container.innerHTML = `
    <div class="parent-section">
      <h3>Progress — ${wordSet.name}</h3>
      <div class="progress-overview">
        <span>⭐ ${rewards.totalStars} stars</span>
        <span>🔥 ${rewards.currentStreak} day streak</span>
        <span>${playedToday ? '✅ Practiced today' : '⬜ Not yet today'}</span>
      </div>
      <h4>Word Strength</h4>
      <div class="word-strength-list">
        ${wordSet.words.map(w => {
          const s = wordStats[w];
          const pct = s.attempts > 0 ? Math.round((s.successes / s.attempts) * 100) : 0;
          const color = s.attempts === 0 ? 'var(--text-dim)' : pct >= 80 ? 'var(--green)' : pct >= 50 ? 'var(--yellow)' : 'var(--red)';
          return `
            <div class="word-strength-item">
              <span class="word-strength-word">${w}</span>
              <div class="word-strength-bar">
                <div class="word-strength-fill" style="width: ${pct}%; background: ${color};"></div>
              </div>
              <span class="word-strength-pct" style="color: ${color};">${s.attempts > 0 ? pct + '%' : '—'}</span>
            </div>
          `;
        }).join('')}
      </div>
    </div>
  `;
}

function renderSettingsTab(container, db, settings) {
  container.innerHTML = `
    <div class="parent-section">
      <h3>Settings</h3>
      <button class="btn btn-secondary parent-setting-btn" id="change-pin">Change PIN</button>
      <button class="btn btn-secondary parent-setting-btn" id="toggle-sound">
        Sound Effects: ${settings.soundMuted ? 'OFF' : 'ON'}
      </button>
      <button class="btn btn-secondary parent-setting-btn" id="reset-rewards">Reset Stars & Rewards</button>
      <button class="btn btn-secondary parent-setting-btn" style="border-color: var(--red); color: var(--red);" id="clear-all">
        Clear All Data
      </button>
    </div>
  `;

  document.getElementById('change-pin').addEventListener('click', async () => {
    await saveSettings(db, { ...settings, pin: null });
    render(document.querySelector('#game-root'), db);
  });

  document.getElementById('toggle-sound').addEventListener('click', async () => {
    const newMuted = !settings.soundMuted;
    setMuted(newMuted);
    await saveSettings(db, { ...settings, soundMuted: newMuted });
    renderSettingsTab(container, db, { ...settings, soundMuted: newMuted });
  });

  document.getElementById('reset-rewards').addEventListener('click', async () => {
    if (!confirm('Reset all stars and unlocked items?')) return;
    await saveRewards(db, { totalStars: 0, currentStreak: 0, lastPlayedDate: null, unlockedItems: [] });
    alert('Stars and rewards reset.');
  });

  document.getElementById('clear-all').addEventListener('click', async () => {
    if (!confirm('Delete ALL data? This cannot be undone.')) return;
    if (!confirm('Are you sure?')) return;
    const dbNames = await indexedDB.databases?.() || [];
    for (const d of dbNames) {
      if (d.name?.startsWith('spelling-star')) indexedDB.deleteDatabase(d.name);
    }
    location.reload();
  });
}
