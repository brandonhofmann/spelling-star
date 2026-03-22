import { suite, testAsync, assert, assertEqual, assertDeepEqual } from './test-helpers.js';
import {
  openDB,
  getSettings,
  saveSettings,
  addWordSet,
  getActiveWordSet,
  archiveWordSet,
  saveProgress,
  getProgress,
  clearProgress,
  getRewards,
  saveRewards,
} from '../js/db.js';

// Throwaway DB so tests never pollute the real app database.
const TEST_DB = 'spelling-star-test-' + Date.now();

suite('IndexedDB Wrapper');

// Wrap all async tests in a single async IIFE so they run sequentially
(async () => {
  let db;

  await testAsync('openDB creates all 4 stores', async () => {
    db = await openDB(TEST_DB);
    const names = Array.from(db.objectStoreNames);
    assert(names.includes('settings'), 'settings store missing');
    assert(names.includes('wordSets'), 'wordSets store missing');
    assert(names.includes('progress'), 'progress store missing');
    assert(names.includes('rewards'), 'rewards store missing');
    assertEqual(names.length, 4, 'unexpected number of stores');
  });

  await testAsync('getSettings returns default when empty', async () => {
    const s = await getSettings(db);
    assertEqual(s.id, 'app');
    assertEqual(s.pin, null);
    assertEqual(s.installPromptDismissed, false);
    assertEqual(s.soundMuted, false);
    assert(typeof s.createdAt === 'number', 'createdAt should be a number');
  });

  await testAsync('saveSettings / getSettings round-trip', async () => {
    await saveSettings(db, { pin: '1234', soundMuted: true });
    const s = await getSettings(db);
    assertEqual(s.id, 'app');
    assertEqual(s.pin, '1234');
    assertEqual(s.soundMuted, true);
  });

  await testAsync('addWordSet creates a new active set', async () => {
    const id = await addWordSet(db, { name: 'Week 1', words: ['cat', 'bat', 'hat'] });
    assert(typeof id === 'number' && id > 0, `expected numeric id, got ${id}`);
    const active = await getActiveWordSet(db);
    assert(active !== null, 'getActiveWordSet should return the set');
    assertEqual(active.id, id);
    assertEqual(active.name, 'Week 1');
    assertEqual(active.active, true);
    assertDeepEqual(active.words, ['cat', 'bat', 'hat']);
  });

  await testAsync('archiveWordSet deactivates a set', async () => {
    const id = await addWordSet(db, { name: 'Week 2', words: ['dog', 'log', 'fog'] });
    await archiveWordSet(db, id);
    const archived = await new Promise((resolve, reject) => {
      const tx = db.transaction('wordSets', 'readonly');
      const request = tx.objectStore('wordSets').get(id);
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
    assertEqual(archived.active, false, 'archived word set should be inactive');
  });

  await testAsync('saveProgress / getProgress round-trip', async () => {
    const wordSetId = await addWordSet(db, { name: 'Test Set', words: ['run', 'fun', 'sun'] });
    await saveProgress(db, { wordSetId, word: 'run', game: 'spelling', correct: true, attempts: 1 });
    await saveProgress(db, { wordSetId, word: 'fun', game: 'spelling', correct: false, attempts: 3 });
    const progress = await getProgress(db, wordSetId);
    assertEqual(progress.length, 2, 'expected 2 progress records');
    const runRecord = progress.find((r) => r.word === 'run');
    assert(runRecord !== undefined, 'run record missing');
    assertEqual(runRecord.attempts, 1);
  });

  await testAsync('getRewards returns defaults when empty', async () => {
    const r = await getRewards(db);
    assertEqual(r.id, 'player');
    assertEqual(r.totalStars, 0);
    assertEqual(r.currentStreak, 0);
    assertEqual(r.lastPlayedDate, null);
    assertDeepEqual(r.unlockedItems, []);
  });

  await testAsync('saveRewards persists changes', async () => {
    await saveRewards(db, {
      totalStars: 42,
      currentStreak: 7,
      lastPlayedDate: '2026-03-22',
      unlockedItems: ['rocket', 'star'],
    });
    const r = await getRewards(db);
    assertEqual(r.id, 'player');
    assertEqual(r.totalStars, 42);
    assertEqual(r.currentStreak, 7);
    assertEqual(r.lastPlayedDate, '2026-03-22');
    assertDeepEqual(r.unlockedItems, ['rocket', 'star']);
  });

  await testAsync('cleanup test DB', async () => {
    db.close();
    await new Promise((resolve, reject) => {
      const req = indexedDB.deleteDatabase(TEST_DB);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
      req.onblocked = () => resolve();
    });
    assert(true, 'test DB deleted without error');
  });
})();
