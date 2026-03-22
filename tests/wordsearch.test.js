import { suite, test, assert, assertEqual } from './test-helpers.js';
import { generateGrid, findWordInGrid } from '../js/games/wordsearch.js';

suite('wordsearch.js');

test('generateGrid: returns correct dimensions', () => {
  const { grid, size } = generateGrid(['cat', 'dog']);
  assertEqual(grid.length, size);
  assertEqual(grid[0].length, size);
});

test('generateGrid: default size is 10', () => {
  const { size } = generateGrid(['cat', 'dog', 'fish']);
  assertEqual(size, 10);
});

test('generateGrid: expands for long words but caps at 12', () => {
  const { size } = generateGrid(['cat', 'abcdefghijk']);
  assert(size >= 10 && size <= 12, `Expected 10-12, got ${size}`);
});

test('generateGrid: placed words are findable', () => {
  const { grid, placedWords } = generateGrid(['cat', 'dog', 'fish']);
  for (const pw of placedWords) {
    const found = findWordInGrid(grid, pw.word.toUpperCase(), pw.startRow, pw.startCol, pw.endRow, pw.endCol);
    assert(found, `Word "${pw.word}" should be findable at placed position`);
  }
});

test('generateGrid: all cells are filled', () => {
  const { grid, size } = generateGrid(['hello', 'world', 'test']);
  for (let r = 0; r < size; r++) {
    for (let c = 0; c < size; c++) {
      assert(grid[r][c] !== null && grid[r][c] !== undefined, `Cell [${r}][${c}] should not be null`);
    }
  }
});

test('findWordInGrid: correct start/end returns true', () => {
  const grid = [['C','A','T'],['X','X','X'],['X','X','X']];
  assert(findWordInGrid(grid, 'CAT', 0, 0, 0, 2));
});

test('findWordInGrid: wrong positions return false', () => {
  const grid = [['C','A','T'],['X','X','X'],['X','X','X']];
  assert(!findWordInGrid(grid, 'CAT', 0, 0, 1, 1));
});
