import { suite, test, assert, assertEqual } from './test-helpers.js';
import { scrambleWord } from '../js/games/jumble.js';

suite('jumble.js');

test('scrambleWord returns same letters', () => {
  const word = 'hello';
  const scrambled = scrambleWord(word);
  assertEqual(scrambled.split('').sort().join(''), word.split('').sort().join(''));
});

test('scrambleWord result differs from input (with retry)', () => {
  const word = 'orange';
  let differs = false;
  for (let i = 0; i < 10; i++) {
    if (scrambleWord(word) !== word) { differs = true; break; }
  }
  assert(differs, 'Scrambled word should eventually differ from original');
});

test('scrambleWord handles 2-letter word', () => {
  const word = 'at';
  const scrambled = scrambleWord(word);
  assertEqual(scrambled.length, 2);
});
