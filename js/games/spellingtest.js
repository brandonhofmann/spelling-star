import { getActiveWordSet, saveProgress } from '../db.js';
import { renderMascot, renderMascotMessage } from '../components/mascot.js';
import { renderLetterButtons } from '../components/letterbuttons.js';
import { showRewardScreen } from '../components/starreward.js';
import { isTTSAvailable, speak } from '../speech.js';
import { playCorrect, playWrong, playTap } from '../audio.js';

export async function render(root, db) {
  if (!isTTSAvailable()) {
    root.innerHTML = `
      <div class="screen" style="justify-content: center; text-align: center; padding: 32px;">
        <div style="font-size: 64px; margin-bottom: 16px;">🔇</div>
        <h2 style="color: var(--pink); margin-bottom: 12px;">Spelling Test needs sound</h2>
        <p style="color: var(--text); margin-bottom: 24px;">Try using Safari or Chrome.</p>
        <a href="#home" class="btn btn-primary">← Back</a>
      </div>
    `;
    return;
  }

  const wordSet = await getActiveWordSet(db);
  if (!wordSet) { location.hash = '#home'; return; }

  const words = [...wordSet.words];
  let wordIndex = 0;
  let totalMistakes = 0;

  function playWord() {
    const word = words[wordIndex].toUpperCase();
    let typed = '';
    let submitted = false;
    let isCorrect = false;

    speak(words[wordIndex]);
    renderGame();

    function renderGame() {
      root.innerHTML = `
        <div class="screen spelling-screen">
          <div class="stars-bg"></div>
          <div class="jumble-header">
            <a href="#home" class="parent-back">← Back</a>
            <span class="jumble-progress">${wordIndex + 1} / ${words.length}</span>
            <div></div>
          </div>
          <div class="jumble-mascot">
            ${renderMascot(submitted ? (isCorrect ? 'excited' : 'encouraging') : 'happy', 80)}
            ${submitted ? renderMascotMessage(isCorrect ? 'Perfect!' : 'Good try!') : ''}
          </div>
          <button class="btn btn-secondary spelling-repeat" id="repeat-btn">🔊 Hear Again</button>
          <div class="spelling-typed" id="typed-display">
            ${typed ? typed.split('').map(c => `<span class="spelling-typed-char">${c}</span>`).join('') : '<span class="spelling-placeholder">Tap letters to spell</span>'}
            ${!submitted ? '<span class="spelling-cursor">|</span>' : ''}
          </div>
          ${submitted ? `
            <div class="spelling-result ${isCorrect ? 'spelling-correct' : 'spelling-incorrect'}">
              ${isCorrect ? '✓ Correct!' : `✗ The word is: ${word}`}
            </div>
            <button class="btn btn-primary" id="next-word" style="margin-top: 16px;">Next →</button>
          ` : `
            <div class="spelling-controls">
              <button class="btn btn-secondary" id="backspace-btn">⌫</button>
              <button class="btn btn-primary" id="check-btn" ${typed.length === 0 ? 'disabled' : ''}>Check</button>
            </div>
            <div class="letter-area" id="letter-area"></div>
          `}
        </div>
      `;

      document.getElementById('repeat-btn')?.addEventListener('click', () => {
        speak(words[wordIndex]);
      });

      if (!submitted) {
        renderLetterButtons(document.getElementById('letter-area'), {
          onTap: (letter) => {
            playTap();
            typed += letter;
            // Auto-insert apostrophe(s) at the next position
            while (typed.length < word.length && word[typed.length] === "'") {
              typed += "'";
            }
            renderGame();
          },
        });

        document.getElementById('backspace-btn')?.addEventListener('click', () => {
          typed = typed.slice(0, -1);
          // Also strip auto-inserted trailing apostrophe(s)
          while (typed.length > 0 && typed.endsWith("'")) {
            typed = typed.slice(0, -1);
          }
          renderGame();
        });

        document.getElementById('check-btn')?.addEventListener('click', () => {
          submitted = true;
          isCorrect = typed === word;
          if (isCorrect) {
            playCorrect();
          } else {
            playWrong();
            totalMistakes++;
          }
          renderGame();
        });
      }

      document.getElementById('next-word')?.addEventListener('click', () => {
        saveProgress(db, {
          wordSetId: wordSet.id, word: words[wordIndex].toLowerCase(), game: 'spellingtest',
          attempts: 1, successes: isCorrect ? 1 : 0, lastPlayed: Date.now(),
        });
        wordIndex++;
        if (wordIndex >= words.length) {
          showRewardScreen(root, db, totalMistakes === 0, 'spellingtest');
        } else {
          typed = '';
          submitted = false;
          playWord();
        }
      });
    }
  }

  playWord();
}
