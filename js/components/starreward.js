import { renderMascot } from './mascot.js';
import { calcStarsEarned, updateStreak, getTodayStr } from '../rewards.js';
import { getRewards, saveRewards } from '../db.js';

const MESSAGES = [
  'Amazing work!', 'You did it!', 'Spelling magic!',
  'Incredible!', 'So smart!', 'Wonderful!', 'Superstar!',
];

export async function showRewardScreen(root, db, isPerfect, gameName) {
  const starsEarned = calcStarsEarned(isPerfect);
  const rewards = await getRewards(db);
  const today = getTodayStr();
  const streakResult = updateStreak(rewards.lastPlayedDate, rewards.currentStreak, today);

  const totalNewStars = starsEarned + streakResult.bonusStars;
  const newTotal = rewards.totalStars + totalNewStars;

  await saveRewards(db, {
    totalStars: newTotal,
    currentStreak: streakResult.currentStreak,
    lastPlayedDate: streakResult.lastPlayedDate,
    unlockedItems: rewards.unlockedItems,
  });

  const message = MESSAGES[Math.floor(Math.random() * MESSAGES.length)];
  const expression = isPerfect ? 'excited' : 'happy';
  const starIcons = '⭐'.repeat(starsEarned);

  root.innerHTML = `
    <div class="screen reward-screen">
      <div class="stars-bg"></div>
      <div class="reward-content">
        ${renderMascot(expression, 100)}
        <div class="reward-stars">${starIcons}</div>
        <h2 class="reward-message">${message}</h2>
        <div class="reward-details">
          <span>+${starsEarned} star${starsEarned > 1 ? 's' : ''}</span>
          ${streakResult.bonusStars > 0 ? `<span class="reward-bonus">+${streakResult.bonusStars} streak bonus!</span>` : ''}
          <span class="reward-streak">🔥 ${streakResult.currentStreak} day streak</span>
        </div>
        <div class="reward-total">⭐ ${newTotal} total stars</div>
        <div class="reward-actions">
          <button class="btn btn-secondary" data-action="replay">Play Again</button>
          <button class="btn btn-primary" data-action="home">Home</button>
        </div>
      </div>
    </div>
  `;

  root.querySelector('[data-action="replay"]').addEventListener('click', () => {
    location.hash = `#game/${gameName}`;
    window.dispatchEvent(new HashChangeEvent('hashchange'));
  });
  root.querySelector('[data-action="home"]').addEventListener('click', () => {
    location.hash = '#home';
  });
}
