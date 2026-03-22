import { getActiveWordSet, saveProgress } from '../db.js';
import { renderMascot, renderMascotMessage } from '../components/mascot.js';
import { showRewardScreen } from '../components/starreward.js';
import { playCorrect, playWrong, playTap } from '../audio.js';

export function scrambleWord(word) {
  const arr = word.split('');
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  // If same as original and word > 1 char, try again
  if (arr.join('') === word && word.length > 1) return scrambleWord(word);
  return arr.join('');
}

const ENCOURAGEMENTS = [
  'You can do it!', 'Almost there!', 'Keep going!',
  'Great try!', "You're close!", 'Think about it!',
];

export async function render(root, db) {
  const wordSet = await getActiveWordSet(db);
  if (!wordSet) { location.hash = '#home'; return; }

  const words = [...wordSet.words];
  let wordIndex = 0;
  let mistakes = 0;
  let totalMistakes = 0;
  let hintUsed = false;

  function playWord() {
    const word = words[wordIndex];
    const scrambled = scrambleWord(word).toUpperCase();
    let selected = '';
    let available = scrambled.split('').map((l, i) => ({ letter: l, id: i, used: false }));

    renderGame();

    function renderGame() {
      const mascotExpr = mistakes > 0 ? 'encouraging' : 'happy';
      const mascotMsg = mistakes > 0 ? ENCOURAGEMENTS[Math.floor(Math.random() * ENCOURAGEMENTS.length)] : '';

      root.innerHTML = `
        <div class="screen jumble-screen">
          <div class="stars-bg"></div>
          <div class="jumble-header">
            <a href="#home" class="parent-back">← Back</a>
            <span class="jumble-progress">${wordIndex + 1} / ${words.length}</span>
            <div></div>
          </div>
          <div class="jumble-mascot">
            ${renderMascot(mascotExpr, 80)}
            ${mascotMsg ? renderMascotMessage(mascotMsg) : ''}
          </div>
          <div class="jumble-answer" id="jumble-answer">
            ${word.split('').map((_, i) => {
              const placed = selected[i] || '';
              return `<div class="jumble-slot${placed ? ' jumble-slot-filled' : ''}" data-pos="${i}">${placed}</div>`;
            }).join('')}
          </div>
          ${hintUsed ? `<div class="jumble-hint">First letter: <strong>${word[0].toUpperCase()}</strong></div>` : ''}
          <div class="jumble-tiles" id="jumble-tiles">
            ${available.map(a => `
              <button class="jumble-tile${a.used ? ' jumble-tile-used' : ''}"
                data-id="${a.id}" ${a.used ? 'disabled' : ''}>${a.letter}</button>
            `).join('')}
          </div>
          <div class="jumble-actions">
            <button class="btn btn-secondary jumble-hint-btn" id="hint-btn" title="Hint">💡</button>
          </div>
        </div>
      `;

      // Tap a tile to place it
      root.querySelectorAll('.jumble-tile:not(.jumble-tile-used)').forEach(btn => {
        btn.addEventListener('click', () => {
          playTap();
          const id = parseInt(btn.dataset.id);
          available[id].used = true;
          selected += available[id].letter;
          renderGame();
          checkAnswer();
        });
      });

      // Tap a placed slot to return it
      root.querySelectorAll('.jumble-slot-filled').forEach(slot => {
        slot.addEventListener('click', () => {
          const pos = parseInt(slot.dataset.pos);
          const letter = selected[pos];
          // Find the tile and un-use it
          const tile = available.find(a => a.letter === letter && a.used);
          if (tile) tile.used = false;
          selected = selected.slice(0, pos) + selected.slice(pos + 1);
          renderGame();
        });
      });

      // Hint button
      document.getElementById('hint-btn')?.addEventListener('click', () => {
        hintUsed = true;
        renderGame();
      });
    }

    function checkAnswer() {
      if (selected.length !== word.length) return;

      if (selected.toLowerCase() === word) {
        playCorrect();
        // Record progress
        saveProgress(db, {
          wordSetId: wordSet.id,
          word: word,
          game: 'jumble',
          attempts: (mistakes + 1),
          successes: 1,
          lastPlayed: Date.now(),
        });
        wordIndex++;
        hintUsed = false;
        mistakes = 0;

        if (wordIndex >= words.length) {
          // All words done
          const isPerfect = totalMistakes === 0;
          showRewardScreen(root, db, isPerfect, 'jumble');
        } else {
          setTimeout(playWord, 500);
        }
      } else {
        playWrong();
        mistakes++;
        totalMistakes++;
        // Reset — put all letters back
        selected = '';
        available.forEach(a => a.used = false);
        setTimeout(renderGame, 300);
      }
    }
  }

  playWord();
}
