import { getActiveWordSet, saveProgress } from '../db.js';
import { showRewardScreen } from '../components/starreward.js';
import { playCorrect, playWrong, playTap } from '../audio.js';

const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/**
 * Generates a word search grid.
 * @param {string[]} words
 * @returns {{ grid: string[][], size: number, placedWords: object[], skippedWords: string[] }}
 */
export function generateGrid(words) {
  const maxWordLen = words.reduce((max, w) => Math.max(max, w.length), 0);
  const size = Math.min(12, Math.max(10, maxWordLen + 1));

  // Create empty grid
  const grid = Array.from({ length: size }, () => Array(size).fill(null));

  const placedWords = [];
  const skippedWords = [];

  for (const word of words) {
    // Apostrophe words can't fit in a letter grid — auto-found.
    if (word.includes("'")) {
      skippedWords.push(word);
      continue;
    }
    const upper = word.toUpperCase();
    let placed = false;

    for (let attempt = 0; attempt < 100; attempt++) {
      // 0 = horizontal, 1 = vertical
      const direction = Math.floor(Math.random() * 2);
      let startRow, startCol;

      if (direction === 0) {
        // Horizontal: row can be any, col must leave room
        startRow = Math.floor(Math.random() * size);
        startCol = Math.floor(Math.random() * (size - upper.length + 1));
      } else {
        // Vertical: col can be any, row must leave room
        startRow = Math.floor(Math.random() * (size - upper.length + 1));
        startCol = Math.floor(Math.random() * size);
      }

      // Check if placement is valid (no conflicting letters)
      let valid = true;
      for (let i = 0; i < upper.length; i++) {
        const r = direction === 0 ? startRow : startRow + i;
        const c = direction === 0 ? startCol + i : startCol;
        if (grid[r][c] !== null && grid[r][c] !== upper[i]) {
          valid = false;
          break;
        }
      }

      if (valid) {
        // Place the word
        let endRow = startRow;
        let endCol = startCol;
        for (let i = 0; i < upper.length; i++) {
          const r = direction === 0 ? startRow : startRow + i;
          const c = direction === 0 ? startCol + i : startCol;
          grid[r][c] = upper[i];
          endRow = r;
          endCol = c;
        }
        placedWords.push({ word, startRow, startCol, endRow, endCol });
        placed = true;
        break;
      }
    }

    if (!placed) {
      skippedWords.push(word);
    }
  }

  // Fill remaining cells with random letters
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      if (grid[r][c] === null) {
        grid[r][c] = ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
      }
    }
  }

  return { grid, size, placedWords, skippedWords };
}

/**
 * Validates that a word exists between two positions (horizontal or vertical only).
 * @param {string[][]} grid
 * @param {string} word  uppercase
 * @param {number} startRow
 * @param {number} startCol
 * @param {number} endRow
 * @param {number} endCol
 * @returns {boolean}
 */
export function findWordInGrid(grid, word, startRow, startCol, endRow, endCol) {
  const rowDiff = endRow - startRow;
  const colDiff = endCol - startCol;

  // Reject diagonal
  if (rowDiff !== 0 && colDiff !== 0) return false;

  // Determine direction and length
  const len = Math.max(Math.abs(rowDiff), Math.abs(colDiff)) + 1;
  if (len !== word.length) return false;

  const rowStep = rowDiff === 0 ? 0 : rowDiff > 0 ? 1 : -1;
  const colStep = colDiff === 0 ? 0 : colDiff > 0 ? 1 : -1;

  for (let i = 0; i < word.length; i++) {
    const r = startRow + rowStep * i;
    const c = startCol + colStep * i;
    if (r < 0 || r >= grid.length || c < 0 || c >= grid[0].length) return false;
    if (grid[r][c] !== word[i]) return false;
  }

  return true;
}

/**
 * Checks if a cell (r, c) belongs to any found placed word.
 * @param {object[]} placedWords
 * @param {Set<string>} foundWords  Set of word strings
 * @param {number} r
 * @param {number} c
 * @returns {boolean}
 */
function isCellFound(placedWords, foundWords, r, c) {
  for (const pw of placedWords) {
    if (!foundWords.has(pw.word)) continue;
    const rowDiff = pw.endRow - pw.startRow;
    const colDiff = pw.endCol - pw.startCol;
    const len = Math.max(Math.abs(rowDiff), Math.abs(colDiff)) + 1;
    const rowStep = rowDiff === 0 ? 0 : rowDiff > 0 ? 1 : -1;
    const colStep = colDiff === 0 ? 0 : colDiff > 0 ? 1 : -1;
    for (let i = 0; i < len; i++) {
      if (pw.startRow + rowStep * i === r && pw.startCol + colStep * i === c) return true;
    }
  }
  return false;
}

export async function render(root, db) {
  const wordSet = await getActiveWordSet(db);
  if (!wordSet) { location.hash = '#home'; return; }

  const { grid, size, placedWords, skippedWords } = generateGrid(wordSet.words);

  // Skipped words are auto-found
  const foundWords = new Set(skippedWords);
  let totalMistakes = 0;
  let selectedCell = null; // { r, c }
  let hintTimer = null;
  let hintCell = null; // { r, c } of hint highlight

  function resetHintTimer() {
    if (hintTimer) clearTimeout(hintTimer);
    hintCell = null;
    hintTimer = setTimeout(() => {
      // Find first unfound placed word and highlight its first letter
      const unfound = placedWords.find(pw => !foundWords.has(pw.word));
      if (unfound) {
        hintCell = { r: unfound.startRow, c: unfound.startCol };
        renderGame();
      }
    }, 30000);
  }

  function renderGame() {
    const totalWords = placedWords.length + skippedWords.length;
    const foundCount = foundWords.size;
    const progress = `${foundCount} / ${totalWords}`;

    const wordBankHtml = [...placedWords, ...skippedWords.map(w => ({ word: w }))].map(pw => {
      const word = pw.word || pw;
      const isFound = foundWords.has(word);
      return `<span class="ws-word${isFound ? ' ws-word-found' : ''}">${word}</span>`;
    }).join('');

    const gridHtml = grid.map((row, r) =>
      row.map((letter, c) => {
        const isFound = isCellFound(placedWords, foundWords, r, c);
        const isSelected = selectedCell && selectedCell.r === r && selectedCell.c === c;
        const isHint = hintCell && hintCell.r === r && hintCell.c === c && !isFound;
        let cls = 'ws-cell';
        if (isFound) cls += ' ws-cell-found';
        else if (isSelected) cls += ' ws-cell-selected';
        else if (isHint) cls += ' ws-cell-hint';
        return `<button class="${cls}" data-r="${r}" data-c="${c}" ${isFound ? 'disabled' : ''}>${letter}</button>`;
      }).join('')
    ).join('');

    root.innerHTML = `
      <div class="screen wordsearch-screen">
        <div class="jumble-header">
          <a href="#home" class="parent-back">← Back</a>
          <span class="jumble-progress">${progress}</span>
          <div></div>
        </div>
        <div class="ws-grid" id="ws-grid" style="--ws-size: ${size}">
          ${gridHtml}
        </div>
        <div class="ws-wordbank">
          ${wordBankHtml}
        </div>
      </div>
    `;

    root.querySelectorAll('.ws-cell:not([disabled])').forEach(btn => {
      btn.addEventListener('click', () => {
        const r = parseInt(btn.dataset.r);
        const c = parseInt(btn.dataset.c);
        handleCellTap(r, c);
      });
    });
  }

  function handleCellTap(r, c) {
    resetHintTimer();
    playTap();

    if (!selectedCell) {
      // First tap: select this cell
      selectedCell = { r, c };
      renderGame();
      return;
    }

    if (selectedCell.r === r && selectedCell.c === c) {
      // Tapped same cell: deselect
      selectedCell = null;
      renderGame();
      return;
    }

    // Second tap: check for a matching placed word
    const sr = selectedCell.r;
    const sc = selectedCell.c;
    selectedCell = null;

    // Try to find any unfound placed word that matches either direction
    let matchedWord = null;
    for (const pw of placedWords) {
      if (foundWords.has(pw.word)) continue;
      const upper = pw.word.toUpperCase();
      // Check forward: start=(sr,sc) end=(r,c)
      if (findWordInGrid(grid, upper, sr, sc, r, c)) {
        matchedWord = pw;
        break;
      }
      // Check reverse: start=(r,c) end=(sr,sc)
      if (findWordInGrid(grid, upper, r, c, sr, sc)) {
        matchedWord = pw;
        break;
      }
    }

    if (matchedWord) {
      playCorrect();
      foundWords.add(matchedWord.word);
      renderGame();
      checkAllFound();
    } else {
      totalMistakes++;
      playWrong();
      renderGame();
    }
  }

  function checkAllFound() {
    const allFound = placedWords.every(pw => foundWords.has(pw.word));
    if (!allFound) return;

    if (hintTimer) clearTimeout(hintTimer);

    // Save progress for placed words only
    Promise.all(placedWords.map(pw =>
      saveProgress(db, {
        wordSetId: wordSet.id,
        word: pw.word,
        game: 'wordsearch',
        attempts: 1,
        successes: 1,
        lastPlayed: Date.now(),
      })
    )).then(() => {
      const isPerfect = totalMistakes === 0 && skippedWords.length === 0;
      showRewardScreen(root, db, isPerfect, 'wordsearch');
    });
  }

  resetHintTimer();
  renderGame();
}
