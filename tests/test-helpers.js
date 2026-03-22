// Minimal browser test runner
let _passed = 0, _failed = 0, _currentSuite = '';

export function suite(name) {
  _currentSuite = name;
  log(`\n${name}`, 'white');
}

export function test(name, fn) {
  try {
    fn();
    _passed++;
    log(`  ✓ ${name}`, 'green');
  } catch (e) {
    _failed++;
    log(`  ✗ ${name}: ${e.message}`, 'red');
  }
}

export async function testAsync(name, fn) {
  try {
    await fn();
    _passed++;
    log(`  ✓ ${name}`, 'green');
  } catch (e) {
    _failed++;
    log(`  ✗ ${name}: ${e.message}`, 'red');
  }
}

export function assert(condition, msg = 'Assertion failed') {
  if (!condition) throw new Error(msg);
}

export function assertEqual(actual, expected, msg) {
  if (actual !== expected) {
    throw new Error(msg || `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

export function assertDeepEqual(actual, expected, msg) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw new Error(msg || `Expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`);
  }
}

export function resetCounters() { _passed = 0; _failed = 0; }

export function summary() {
  log(`\n${_passed} passed, ${_failed} failed`, _failed > 0 ? 'red' : 'green');
  const result = { passed: _passed, failed: _failed };
  return result;
}

function log(msg, color) {
  const el = document.getElementById('test-output');
  if (el) {
    const line = document.createElement('div');
    line.textContent = msg;
    line.style.color = color === 'red' ? '#ff5555' : color === 'green' ? '#50fa7b' : '#f8f8f2';
    el.appendChild(line);
  }
  console.log(msg);
}
