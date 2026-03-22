import { suite, test, assert, assertEqual } from './test-helpers.js';
import { removeLetter, getPlausibleLetters } from '../js/games/lostletters.js';

suite('lostletters.js');

test('removeLetter: removes correct count of letters', () => {
  const result = removeLetter('hello', 2);
  const blanks = result.display.filter(c => c === null).length;
  assertEqual(blanks, 2);
});

test('removeLetter: never removes more than half', () => {
  const result = removeLetter('cat', 3);
  const blanks = result.display.filter(c => c === null).length;
  assertEqual(blanks, 1);
});

test('removeLetter: returns correct missing letters and positions', () => {
  const result = removeLetter('abc', 1);
  assertEqual(result.missing.length, 1);
  assert(result.missing[0].pos >= 0 && result.missing[0].pos < 3);
  assert('abc'.includes(result.missing[0].letter.toLowerCase()));
});

test('getPlausibleLetters: includes all missing letters', () => {
  const missing = [{ letter: 'X', pos: 0 }];
  const letters = getPlausibleLetters(missing);
  assert(letters.has('X'));
});

test('getPlausibleLetters: returns ~8 letters', () => {
  const missing = [{ letter: 'A', pos: 0 }, { letter: 'E', pos: 2 }];
  const letters = getPlausibleLetters(missing);
  assert(letters.size >= 6 && letters.size <= 10, `Expected 6-10, got ${letters.size}`);
});
