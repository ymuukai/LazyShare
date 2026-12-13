const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const source = fs.readFileSync(path.join(__dirname, '../mobile/import.js'), 'utf8');

async function simulateImport(attempt, initialValue) {
  const location = {origin: 'https://example.org', pathname: '/mod/quiz/attempt.php'};
  const data = {
    key: JSON.stringify([location.origin, location.pathname, attempt, 0]),
    answers: [['text', 'answer', 'hello']]
  };
  const alerts = [];
  const picker = {click() {}, files: [{size: 128, text: async () => JSON.stringify(data)}]};
  const form = {
    elements: {attempt: {value: '8'}, thispage: {value: '0'}},
    querySelectorAll: () => [input]
  };
  const input = {
    form, name: 'answer', type: 'text', value: initialValue, maxLength: 10,
    matches: () => false, getClientRects: () => [1], dispatchEvent() {}
  };
  vm.runInNewContext(source, {
    Event, location,
    document: {querySelector: () => form, createElement: () => picker},
    confirm: () => true,
    alert: message => alerts.push(message)
  });
  await picker.onchange();
  return {value: input.value, message: alerts[0]};
}

test('reject import for a different attempt', async () => {
  const result = await simulateImport('9', '');
  assert.equal(result.value, '');
  assert.match(result.message, /Другая страница/);
});

test('restore only empty inputs on matching page', async () => {
  assert.equal((await simulateImport('8', '')).value, 'hello');
  assert.equal((await simulateImport('8', 'manual')).value, 'manual');
});
