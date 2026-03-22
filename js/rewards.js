export const UNLOCKABLES = [
  { id: 'bg-ocean', name: 'Ocean Theme', type: 'background', cost: 5 },
  { id: 'bg-forest', name: 'Forest Theme', type: 'background', cost: 10 },
  { id: 'bg-sunset', name: 'Sunset Theme', type: 'background', cost: 15 },
  { id: 'acc-crown', name: 'Star Crown', type: 'accessory', cost: 8 },
  { id: 'acc-rainbow', name: 'Rainbow Trail', type: 'accessory', cost: 12 },
  { id: 'acc-wings', name: 'Sparkle Wings', type: 'accessory', cost: 20 },
  { id: 'cel-confetti', name: 'Confetti Burst', type: 'celebration', cost: 6 },
  { id: 'cel-fireworks', name: 'Fireworks', type: 'celebration', cost: 15 },
];

const STREAK_MILESTONES = { 3: 3, 5: 5, 7: 10 };

export function calcStarsEarned(isPerfect) {
  return isPerfect ? 3 : 1;
}

export function updateStreak(lastPlayedDate, currentStreak, todayStr) {
  if (!lastPlayedDate) {
    return { currentStreak: 1, lastPlayedDate: todayStr, bonusStars: 0 };
  }
  if (lastPlayedDate === todayStr) {
    return { currentStreak, lastPlayedDate: todayStr, bonusStars: 0 };
  }

  const last = new Date(lastPlayedDate + 'T00:00:00');
  const today = new Date(todayStr + 'T00:00:00');
  const diffDays = Math.round((today - last) / (1000 * 60 * 60 * 24));

  if (diffDays === 1) {
    const newStreak = currentStreak + 1;
    const bonusStars = STREAK_MILESTONES[newStreak] || 0;
    return { currentStreak: newStreak, lastPlayedDate: todayStr, bonusStars };
  }

  // Missed a day — reset
  return { currentStreak: 1, lastPlayedDate: todayStr, bonusStars: 0 };
}

export function getUnlockableItems(totalStars) {
  return UNLOCKABLES.filter(item => item.cost <= totalStars);
}

export function getTodayStr() {
  const d = new Date();
  return d.getFullYear() + '-' +
    String(d.getMonth() + 1).padStart(2, '0') + '-' +
    String(d.getDate()).padStart(2, '0');
}
