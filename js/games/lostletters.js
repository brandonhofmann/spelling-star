import { getActiveWordSet, saveProgress } from '../db.js';
import { renderMascot, renderMascotMessage } from '../components/mascot.js';
import { renderLetterButtons } from '../components/letterbuttons.js';
import { showRewardScreen } from '../components/starreward.js';
import { playCorrect, playWrong, playTap } from '../audio.js';

const ALL_LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

const ENCOURAGEMENTS = [
  'You can do it!', 'Almost there!', 'Keep going!',
  'Great try!', "You're close!", 'Think carefully!',
];

/**
 * Picks `count` random positions in `word` to blank out.
 * Caps at floor(word.length / 2).
 * Returns { display: [...], missing: [{ letter, pos }] }
 * display has uppercase letters and null for blanks.
 */
export function removeLetter(word, count) {
  // Only letters are blankable — apostrophes always stay visible.
  const letterPositions = word.split('').map((c, i) => ({ c, i })).filter(x => /[a-zA-Z]/.test(x.c)).map(x => x.i);
  const maxBlanks = Math.floor(letterPositions.length / 2);
  const actualCount = Math.min(count, maxBlanks);

  // Shuffle letter positions and pick `actualCount`
  for (let i = letterPositions.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [letterPositions[i], letterPositions[j]] = [letterPositions[j], letterPositions[i]];
  }
  const positions = letterPositions.slice(0, actualCount);

  const upper = word.toUpperCase();
  const display = upper.split('').map((letter, i) =>
    positions.includes(i) ? null : letter
  );

  const missing = positions.map(pos => ({
    letter: upper[pos],
    pos,
  }));

  return { display, missing };
}

/**
 * Collects missing letters plus random filler to reach ~8 total.
 * Returns a Set of uppercase letter strings.
 */
export function getPlausibleLetters(missing) {
  const result = new Set(missing.map(m => m.letter));

  const pool = ALL_LETTERS.filter(l => !result.has(l));
  // Shuffle pool
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }

  const target = 8;
  for (const letter of pool) {
    if (result.size >= target) break;
    result.add(letter);
  }

  return result;
}

export async function render(root, db) {
  const wordSet = await getActiveWordSet(db);
  if (!wordSet) { location.hash = '#home'; return; }

  const words = [...wordSet.words];
  let wordIndex = 0;
  let totalMistakes = 0;
  let consecutiveCorrect = 0;
  let difficulty = 1; // 1, 2, or 3 missing letters

  function playWord() {
    const word = words[wordIndex];
    const { display, missing } = removeLetter(word, difficulty);
    const subset = getPlausibleLetters(missing);

    // Track which blanks are filled in: map of pos -> letter
    let filled = {};
    // The current blank index (which blank the child is filling next)
    let currentBlankIndex = 0;
    const blankPositions = missing.map(m => m.pos).sort((a, b) => a - b);

    let wordMistakes = 0;
    let previewing = true;

    renderPreview();

    // Show the full word for 2 seconds, then show blanks
    setTimeout(() => {
      previewing = false;
      renderGame();
    }, 2000);

    function renderPreview() {
      const mascotMsg = 'Remember this word!';
      root.innerHTML = `
        <div class="screen lostletters-screen">
          <div class="stars-bg"></div>
          <div class="jumble-header">
            <a href="#home" class="parent-back">← Back</a>
            <span class="jumble-progress">${wordIndex + 1} / ${words.length}</span>
            <div></div>
          </div>
          <div class="jumble-mascot">
            ${renderMascot('happy', 80)}
            ${renderMascotMessage(mascotMsg)}
          </div>
          <div class="lostletters-word">
            ${word.toUpperCase().split('').map(letter => `
              <div class="lostletters-char">${letter}</div>
            `).join('')}
          </div>
          <div class="lostletters-preview-msg">Look carefully...</div>
        </div>
      `;
    }

    function renderGame() {
      const mascotExpr = wordMistakes > 0 ? 'encouraging' : 'happy';
      const mascotMsg = wordMistakes > 0
        ? ENCOURAGEMENTS[Math.floor(Math.random() * ENCOURAGEMENTS.length)]
        : 'Fill in the blanks!';

      // Build the current display combining original display with filled letters
      const currentDisplay = display.map((ch, i) => {
        if (ch !== null) return { letter: ch, type: 'char' };
        if (filled[i] !== undefined) return { letter: filled[i], type: 'filled' };
        // Determine if this is the current active blank
        const isCurrentBlank = blankPositions[currentBlankIndex] === i;
        return { letter: '_', type: isCurrentBlank ? 'current' : 'blank' };
      });

      root.innerHTML = `
        <div class="screen lostletters-screen">
          <div class="stars-bg"></div>
          <div class="jumble-header">
            <a href="#home" class="parent-back">← Back</a>
            <span class="jumble-progress">${wordIndex + 1} / ${words.length}</span>
            <div></div>
          </div>
          <div class="jumble-mascot">
            ${renderMascot(mascotExpr, 80)}
            ${renderMascotMessage(mascotMsg)}
          </div>
          <div class="lostletters-word" id="lostletters-word">
            ${currentDisplay.map((ch, i) => {
              let cls = 'lostletters-char';
              if (ch.type === 'filled') cls += ' lostletters-filled';
              if (ch.type === 'blank') cls += ' lostletters-blank';
              if (ch.type === 'current') cls += ' lostletters-blank lostletters-current';
              return `<div class="${cls}" data-index="${i}">${ch.letter === '_' ? '' : ch.letter}</div>`;
            }).join('')}
          </div>
          <div class="letter-area" id="letter-area"></div>
        </div>
      `;

      const letterArea = root.querySelector('#letter-area');
      renderLetterButtons(letterArea, {
        subset,
        onTap: (letter) => handleLetterTap(letter),
      });
    }

    function handleLetterTap(letter) {
      playTap();
      const currentPos = blankPositions[currentBlankIndex];
      filled[currentPos] = letter;
      currentBlankIndex++;

      if (currentBlankIndex >= blankPositions.length) {
        // All blanks filled — check answer
        checkAnswer();
      } else {
        renderGame();
      }
    }

    function checkAnswer() {
      // Reconstruct word from display + filled
      const upper = word.toUpperCase();
      let correct = true;
      for (const { pos, letter } of missing) {
        if (filled[pos] !== letter) {
          correct = false;
          break;
        }
      }

      if (correct) {
        playCorrect();
        saveProgress(db, {
          wordSetId: wordSet.id,
          word,
          game: 'lostletters',
          attempts: wordMistakes + 1,
          successes: 1,
          lastPlayed: Date.now(),
        });

        consecutiveCorrect++;
        // Increase difficulty after 2 consecutive correct
        if (consecutiveCorrect >= 2 && difficulty < 3) {
          difficulty++;
          consecutiveCorrect = 0;
        }

        wordIndex++;
        if (wordIndex >= words.length) {
          const isPerfect = totalMistakes === 0;
          showRewardScreen(root, db, isPerfect, 'lostletters');
        } else {
          setTimeout(playWord, 600);
        }
      } else {
        playWrong();
        wordMistakes++;
        totalMistakes++;
        consecutiveCorrect = 0;

        // Drop difficulty (min 1)
        if (difficulty > 1) difficulty--;

        // Shake the word display
        const wordEl = root.querySelector('#lostletters-word');
        if (wordEl) {
          wordEl.style.animation = 'shake 0.4s ease';
          setTimeout(() => {
            // Reset and re-render
            filled = {};
            currentBlankIndex = 0;
            renderGame();
          }, 450);
        } else {
          filled = {};
          currentBlankIndex = 0;
          setTimeout(renderGame, 300);
        }
      }
    }
  }

  playWord();
}
