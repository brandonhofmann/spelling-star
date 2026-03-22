// IndexedDB wrapper — thin async API over all four stores.
// All functions return Promises.

const DB_VERSION = 1;

/**
 * Opens (or creates) the IndexedDB database with all four object stores.
 * @param {string} [name='spelling-star'] - Database name.
 * @returns {Promise<IDBDatabase>}
 */
export function openDB(name = 'spelling-star') {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;

      // settings — single record keyed by 'id' (always 'app')
      if (!db.objectStoreNames.contains('settings')) {
        db.createObjectStore('settings', { keyPath: 'id' });
      }

      // wordSets — auto-increment numeric id
      if (!db.objectStoreNames.contains('wordSets')) {
        db.createObjectStore('wordSets', { keyPath: 'id', autoIncrement: true });
      }

      // progress — compound key [wordSetId, word, game]
      if (!db.objectStoreNames.contains('progress')) {
        db.createObjectStore('progress', { keyPath: ['wordSetId', 'word', 'game'] });
      }

      // rewards — single record keyed by 'id' (always 'player')
      if (!db.objectStoreNames.contains('rewards')) {
        db.createObjectStore('rewards', { keyPath: 'id' });
      }
    };

    request.onsuccess = (event) => resolve(event.target.result);
    request.onerror = (event) => reject(event.target.error);
  });
}

// ---------------------------------------------------------------------------
// Settings
// ---------------------------------------------------------------------------

const DEFAULT_SETTINGS = () => ({
  id: 'app',
  pin: null,
  installPromptDismissed: false,
  soundMuted: false,
  createdAt: Date.now(),
});

/**
 * Returns the settings record, or a default object if none exists yet.
 * @param {IDBDatabase} db
 * @returns {Promise<Object>}
 */
export function getSettings(db) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('settings', 'readonly');
    const store = tx.objectStore('settings');
    const request = store.get('app');
    request.onsuccess = () => resolve(request.result ?? DEFAULT_SETTINGS());
    request.onerror = () => reject(request.error);
  });
}

/**
 * Persists the settings record, merging `data` over the `{ id: 'app' }` base.
 * @param {IDBDatabase} db
 * @param {Object} data
 * @returns {Promise<void>}
 */
export function saveSettings(db, data) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('settings', 'readwrite');
    const store = tx.objectStore('settings');
    const record = { id: 'app', createdAt: Date.now(), ...data };
    const request = store.put(record);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

// ---------------------------------------------------------------------------
// Word Sets
// ---------------------------------------------------------------------------

/**
 * Adds a new active word set.
 * @param {IDBDatabase} db
 * @param {{ name: string, words: string[] }} param1
 * @returns {Promise<number>} The auto-generated id of the new record.
 */
export function addWordSet(db, { name, words }) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('wordSets', 'readwrite');
    const store = tx.objectStore('wordSets');
    const record = { name, words, createdAt: Date.now(), active: true };
    const request = store.add(record);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/**
 * Returns the first active word set found, or null if none exists.
 * @param {IDBDatabase} db
 * @returns {Promise<Object|null>}
 */
export function getActiveWordSet(db) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('wordSets', 'readonly');
    const store = tx.objectStore('wordSets');
    const request = store.getAll();
    request.onsuccess = () => {
      const active = (request.result ?? []).find((ws) => ws.active) ?? null;
      resolve(active);
    };
    request.onerror = () => reject(request.error);
  });
}

/**
 * Fetches a word set by id, merges `updates`, then writes it back.
 * @param {IDBDatabase} db
 * @param {number} id
 * @param {Object} updates
 * @returns {Promise<void>}
 */
export function updateWordSet(db, id, updates) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('wordSets', 'readwrite');
    const store = tx.objectStore('wordSets');
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      const existing = getReq.result;
      if (!existing) {
        reject(new Error(`Word set ${id} not found`));
        return;
      }
      const updated = { ...existing, ...updates };
      const putReq = store.put(updated);
      putReq.onsuccess = () => resolve();
      putReq.onerror = () => reject(putReq.error);
    };
    getReq.onerror = () => reject(getReq.error);
  });
}

/**
 * Marks a word set as inactive (archived).
 * @param {IDBDatabase} db
 * @param {number} id
 * @returns {Promise<void>}
 */
export function archiveWordSet(db, id) {
  return updateWordSet(db, id, { active: false });
}

// ---------------------------------------------------------------------------
// Progress
// ---------------------------------------------------------------------------

/**
 * Upserts a progress record. The compound key [wordSetId, word, game] is
 * derived automatically from the record itself.
 * @param {IDBDatabase} db
 * @param {{ wordSetId: number, word: string, game: string, [key: string]: any }} record
 * @returns {Promise<void>}
 */
export function saveProgress(db, record) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('progress', 'readwrite');
    const store = tx.objectStore('progress');
    const request = store.put(record);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

/**
 * Returns all progress records that belong to `wordSetId`.
 * @param {IDBDatabase} db
 * @param {number} wordSetId
 * @returns {Promise<Object[]>}
 */
export function getProgress(db, wordSetId) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('progress', 'readonly');
    const store = tx.objectStore('progress');
    const request = store.getAll();
    request.onsuccess = () => {
      const filtered = (request.result ?? []).filter((r) => r.wordSetId === wordSetId);
      resolve(filtered);
    };
    request.onerror = () => reject(request.error);
  });
}

/**
 * Deletes all progress records belonging to `wordSetId`.
 * @param {IDBDatabase} db
 * @param {number} wordSetId
 * @returns {Promise<void>}
 */
export function clearProgress(db, wordSetId) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('progress', 'readwrite');
    const store = tx.objectStore('progress');
    const getReq = store.getAll();
    getReq.onsuccess = () => {
      const matching = (getReq.result ?? []).filter((r) => r.wordSetId === wordSetId);
      let pending = matching.length;
      if (pending === 0) { resolve(); return; }
      let hasError = false;
      for (const record of matching) {
        const key = [record.wordSetId, record.word, record.game];
        const delReq = store.delete(key);
        delReq.onsuccess = () => { if (--pending === 0 && !hasError) resolve(); };
        delReq.onerror = () => {
          if (!hasError) { hasError = true; reject(delReq.error); }
        };
      }
    };
    getReq.onerror = () => reject(getReq.error);
  });
}

// ---------------------------------------------------------------------------
// Rewards
// ---------------------------------------------------------------------------

const DEFAULT_REWARDS = () => ({
  id: 'player',
  totalStars: 0,
  currentStreak: 0,
  lastPlayedDate: null,
  unlockedItems: [],
});

/**
 * Returns the rewards record, or a default object if none exists yet.
 * @param {IDBDatabase} db
 * @returns {Promise<Object>}
 */
export function getRewards(db) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('rewards', 'readonly');
    const store = tx.objectStore('rewards');
    const request = store.get('player');
    request.onsuccess = () => resolve(request.result ?? DEFAULT_REWARDS());
    request.onerror = () => reject(request.error);
  });
}

/**
 * Persists the rewards record, merging `data` over the `{ id: 'player' }` base.
 * @param {IDBDatabase} db
 * @param {Object} data
 * @returns {Promise<void>}
 */
export function saveRewards(db, data) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction('rewards', 'readwrite');
    const store = tx.objectStore('rewards');
    const record = { id: 'player', ...data };
    const request = store.put(record);
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}
