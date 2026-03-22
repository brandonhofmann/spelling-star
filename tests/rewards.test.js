import { suite, test, assert, assertEqual } from './test-helpers.js';
import { calcStarsEarned, updateStreak, getUnlockableItems, UNLOCKABLES } from '../js/rewards.js';

suite('rewards.js');

test('calcStarsEarned: complete game gives 1 star', () => {
  assertEqual(calcStarsEarned(false), 1);
});

test('calcStarsEarned: perfect game gives 3 stars', () => {
  assertEqual(calcStarsEarned(true), 3);
});

test('updateStreak: first play sets streak to 1', () => {
  const result = updateStreak(null, 0, '2026-03-22');
  assertEqual(result.currentStreak, 1);
  assertEqual(result.lastPlayedDate, '2026-03-22');
  assertEqual(result.bonusStars, 0);
});

test('updateStreak: same day does not change streak', () => {
  const result = updateStreak('2026-03-22', 3, '2026-03-22');
  assertEqual(result.currentStreak, 3);
  assertEqual(result.bonusStars, 0);
});

test('updateStreak: next day increments streak', () => {
  const result = updateStreak('2026-03-22', 2, '2026-03-23');
  assertEqual(result.currentStreak, 3);
  assertEqual(result.bonusStars, 3); // 3-day milestone
});

test('updateStreak: skipped day resets streak to 1', () => {
  const result = updateStreak('2026-03-20', 5, '2026-03-22');
  assertEqual(result.currentStreak, 1);
  assertEqual(result.bonusStars, 0);
});

test('updateStreak: 5-day milestone gives 5 bonus stars', () => {
  const result = updateStreak('2026-03-21', 4, '2026-03-22');
  assertEqual(result.currentStreak, 5);
  assertEqual(result.bonusStars, 5);
});

test('updateStreak: 7-day milestone gives 10 bonus stars', () => {
  const result = updateStreak('2026-03-21', 6, '2026-03-22');
  assertEqual(result.currentStreak, 7);
  assertEqual(result.bonusStars, 10);
});

test('updateStreak: day 8 gives no bonus', () => {
  const result = updateStreak('2026-03-21', 7, '2026-03-22');
  assertEqual(result.currentStreak, 8);
  assertEqual(result.bonusStars, 0);
});

test('getUnlockableItems: 0 stars unlocks nothing', () => {
  const items = getUnlockableItems(0);
  assertEqual(items.length, 0);
});

test('getUnlockableItems: 10 stars unlocks first tier', () => {
  const items = getUnlockableItems(10);
  assert(items.length > 0, 'Should unlock at least one item');
  assert(items.every(i => i.cost <= 10), 'All items should cost <= 10');
});
