import { getActiveWordSet, saveProgress } from '../db.js';
import { renderMascot } from '../components/mascot.js';
import { renderLetterButtons } from '../components/letterbuttons.js';
import { showRewardScreen } from '../components/starreward.js';
import { playCorrect, playWrong, playTap, playCelebrate } from '../audio.js';

const MAX_WRONG = 6;

const SPARKLE_STATES = [
  '✨⭐✨', // 0 wrong
  '✨⭐',   // 1 wrong
  '⭐✨',   // 2
  '⭐',     // 3
  '☆✨',    // 4
  '☆',      // 5
  '·',       // 6 - no sparkle
];

export async function render(root, db) {
  const wordSet = await getActiveWordSet(db);
  if (!wordSet) { location.hash = '#home'; return; }

  const words = [...wordSet.words];
  let wordIndex = 0;
  let totalMistakes = 0;

  function playWord() {
    const word = words[wordIndex].toUpperCase();
    const guessed = new Set();
    let wrongCount = 0;

    renderGame();

    function renderGame() {
      const revealed = word.split('').map(c => /[A-Z]/.test(c) ? (guessed.has(c) ? c : '_') : c);
      const won = !revealed.includes('_');
      const lost = wrongCount >= MAX_WRONG;
      const expression = lost ? 'sad' : won ? 'excited' : wrongCount > 3 ? 'encouraging' : 'happy';

      root.innerHTML = `
        <div class="screen hangman-screen">
          <div class="stars-bg"></div>
          <div class="jumble-header">
            <a href="#home" class="parent-back">← Back</a>
            <span class="jumble-progress">${wordIndex + 1} / ${words.length}</span>
            <div></div>
          </div>
          <div class="hangman-sparkle">${SPARKLE_STATES[wrongCount]}</div>
          <div class="jumble-mascot">
            ${renderMascot(expression, 100)}
          </div>
          <div class="hangman-word">
            ${revealed.map(c => `<span class="hangman-letter">${c}</span>`).join('')}
          </div>
          <div class="hangman-status">
            ${wrongCount > 0 ? `<span class="hangman-wrong">${wrongCount}/${MAX_WRONG} wrong</span>` : ''}
          </div>
          ${won ? `
            <div class="hangman-result hangman-win">Correct! 🎉</div>
            <button class="btn btn-primary" id="next-word">Next →</button>
          ` : lost ? `
            <div class="hangman-result hangman-lose">The word was: <strong>${word}</strong></div>
            <button class="btn btn-primary" id="next-word">Next →</button>
          ` : `
            <div class="letter-area" id="letter-area"></div>
          `}
        </div>
      `;

      if (!won && !lost) {
        renderLetterButtons(document.getElementById('letter-area'), {
          onTap: handleGuess,
          disabled: guessed,
        });
      }

      document.getElementById('next-word')?.addEventListener('click', () => {
        saveProgress(db, {
          wordSetId: wordSet.id, word: words[wordIndex].toLowerCase(), game: 'hangman',
          attempts: 1, successes: won ? 1 : 0, lastPlayed: Date.now(),
        });
        wordIndex++;
        if (wordIndex >= words.length) {
          showRewardScreen(root, db, totalMistakes === 0, 'hangman');
        } else {
          playWord();
        }
      });
    }

    function handleGuess(letter) {
      if (guessed.has(letter)) return;
      guessed.add(letter);
      if (word.includes(letter)) {
        playCorrect();
      } else {
        playWrong();
        wrongCount++;
        totalMistakes++;
      }
      renderGame();
    }
  }

  playWord();
}
