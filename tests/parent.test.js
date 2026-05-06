import { suite, test, assert, assertEqual } from './test-helpers.js';
import { validateWords, parseWordInput } from '../js/parent.js';

suite('parent.js - word validation');

test('parseWordInput: splits by newlines', () => {
  const result = parseWordInput('cat\ndog\nfish');
  assertEqual(result.length, 3);
  assertEqual(result[0], 'cat');
});

test('parseWordInput: splits by commas', () => {
  const result = parseWordInput('cat, dog, fish');
  assertEqual(result.length, 3);
  assertEqual(result[0], 'cat');
});

test('parseWordInput: trims and lowercases', () => {
  const result = parseWordInput('  Cat , DOG ');
  assertEqual(result[0], 'cat');
  assertEqual(result[1], 'dog');
});

test('parseWordInput: removes empty entries', () => {
  const result = parseWordInput('cat,,dog,,,fish');
  assertEqual(result.length, 3);
});

test('validateWords: accepts valid list', () => {
  const result = validateWords(['cat', 'dog', 'fish']);
  assertEqual(result.valid, true);
  assertEqual(result.errors.length, 0);
});

test('validateWords: rejects too few words', () => {
  const result = validateWords(['cat', 'dog']);
  assertEqual(result.valid, false);
  assert(result.errors[0].includes('3'));
});

test('validateWords: rejects too many words', () => {
  const words = Array.from({ length: 21 }, (_, i) => 'word' + i);
  const result = validateWords(words);
  assertEqual(result.valid, false);
  assert(result.errors[0].includes('20'));
});

test('validateWords: rejects words over 12 chars', () => {
  const result = validateWords(['cat', 'extraordinarily', 'dog']);
  assertEqual(result.valid, false);
  assert(result.errors[0].includes('12'));
});

test('validateWords: rejects non-letter characters', () => {
  const result = validateWords(['cat', 'do2g', 'fish']);
  assertEqual(result.valid, false);
  assert(result.errors[0].includes('letter'));
});

test('validateWords: accepts apostrophes in words', () => {
  const result = validateWords(["what's", "don't", "i'm"]);
  assertEqual(result.valid, true);
  assertEqual(result.errors.length, 0);
});

test('validateWords: rejects leading or trailing apostrophe', () => {
  const result = validateWords(['cat', "'dog", 'fish']);
  assertEqual(result.valid, false);
  assert(result.errors[0].includes('apostrophe') || result.errors[0].includes('letter'));
});

test('parseWordInput: normalizes curly apostrophes', () => {
  const result = parseWordInput("what’s, don‘t");
  assertEqual(result[0], "what's");
  assertEqual(result[1], "don't");
});

test('validateWords: rejects duplicates', () => {
  const result = validateWords(['cat', 'dog', 'cat']);
  assertEqual(result.valid, false);
  assert(result.errors[0].toLowerCase().includes('duplicate'));
});
