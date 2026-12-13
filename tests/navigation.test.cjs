const test = require('node:test');
const assert = require('node:assert/strict');
const load = require('./load.cjs');

test('one continuation per tab and expected page', () => {
  let receive;
  let now = 0;
  const event = {addListener() {}};
  const Platform = {
    listen(fn) { receive = fn; },
    api: {tabs: {onRemoved: event}}
  };
  load(['background'], 'true', {Platform, Date: {now: () => now}, setTimeout() {}});
  const send = (type, key, id = 1) => receive({type, key}, {tab: {id}, frameId: 0});
  assert.equal(send('advance', 'page2'), true);
  assert.equal(send('arrive', 'page2', 2), false);
  assert.equal(send('arrive', 'page2'), true);
  assert.equal(send('arrive', 'page2'), false);
  send('advance', 'page3');
  assert.equal(send('arrive', 'other'), false);
  assert.equal(send('arrive', 'page3'), false);
  send('advance', 'page4');
  now += 30_001;
  assert.equal(send('arrive', 'page4'), false);
});

test('never click a finish button', async () => {
  const form = {
    action: 'https://example.org/mod/quiz/processattempt.php',
    querySelector(selector) {
      if (selector === '[name="next"]') return button;
      return {value: selector.includes('nextpage') ? '2' : '1'};
    }
  };
  const button = {
    form, type: 'submit', value: 'Завершить попытку', getClientRects: () => [1],
    hasAttribute: () => false, click: () => assert.fail('Unexpected submission')
  };
  const navigation = load(['navigation'], 'Navigation', {
    URL, document: {querySelector: () => form},
    location: {origin: 'https://example.org', pathname: '/mod/quiz/attempt.php'}
  });
  assert.match(await navigation.advance({}, () => {}), /завершён/);
});

test('cancel after countdown starts prevents navigation', async () => {
  const button = {
    type: 'submit', value: 'Next page', getClientRects: () => [1],
    hasAttribute: () => false, click: () => assert.fail('Unexpected click')
  };
  const form = {
    action: 'https://example.org/mod/quiz/processattempt.php',
    querySelector(selector) {
      if (selector === '[name="next"]') return button;
      return {value: selector.includes('nextpage') ? '2' : '1'};
    }
  };
  button.form = form;
  const controller = new AbortController();
  const navigation = load(['navigation'], 'Navigation', {
    URL,
    document: {querySelector: () => form, querySelectorAll: () => []},
    location: {origin: 'https://example.org', pathname: '/mod/quiz/attempt.php'},
    Fields: {collect: () => ({fields: [{}]}), empty: () => false},
    setTimeout: resolve => resolve()
  });
  const result = await navigation.advance(controller.signal, () => controller.abort());
  assert.equal(result, 'Остановлено.');
});
