const test = require('node:test');
const assert = require('node:assert/strict');
const load = require('./load.cjs');

function control(properties) {
  return {isConnected: true, matches: () => false, dispatchEvent() {}, ...properties};
}

const {Fields, Answers, Labels} = load(['labels', 'fields', 'answers'], '({Fields, Answers, Labels})', {Event});

test('labels decode HTML entities and typographic apostrophes', () => {
  for (const text of ['Doesn&amp;#39;t say', 'Doesn’t say', 'Doesn&#x27;t&nbsp;say']) {
    assert.equal(Labels.normalize(text), "Doesn't say");
  }
});

test('undo preserves manual edits to text', () => {
  const node = control({value: '', maxLength: 10});
  const undo = Answers.apply({kind: 'text', node}, {row: {click() { node.value = 'hello'; }}});
  node.value = 'edited';
  assert.equal(undo(), false);
  assert.equal(node.value, 'edited');
});

test('ambiguous options are skipped', () => {
  const option = control({value: '1', text: 'Yes'});
  const node = control({options: [option, option]});
  assert.throws(() => Answers.apply({kind: 'select', node}, {label: 'Yes'}), /несколько/);
});

test('a radio selection can be undone', () => {
  const button = control({checked: false});
  const undo = Answers.apply({kind: 'radio', buttons: [button]}, {
    row: {click() { button.checked = true; }}
  });
  assert.equal(button.checked, true);
  assert.equal(undo(), true);
  assert.equal(button.checked, false);
});

for (const checked of [true, false]) {
  test('checkbox resolves to ' + checked, () => {
    const node = control({checked: false});
    const field = {kind: 'checkbox', node};
    const undo = Answers.apply(field, {row: {click() { node.checked = checked; }}});
    assert.equal(node.checked, checked);
    assert.equal(Fields.empty(field), false);
    if (checked) {
      assert.equal(undo(), true);
      assert.equal(Fields.empty(field), true);
    } else assert.equal(undo, null);
  });
}

test('equal vote counts do not select a winner', () => {
  const rows = ['Yes', 'No'].map(label => ({
    querySelector: selector => ({textContent: selector === '.item-label' ? label : '40'})
  }));
  const section = {querySelector: () => ({textContent: 'Submissions', children: rows})};
  const menu = {children: [section], hidden: true};
  const root = {querySelectorAll: () => [menu]};
  const icon = {style: {cursor: 'pointer'}, click() { menu.hidden = false; }};
  const host = {querySelector: () => true, querySelectorAll: () => [icon]};
  icon.parentNode = host;
  const adapter = load(['syncshare'], 'SyncShare', {
    Platform: {shadow: element => element}, Labels, document: {body: root, getElementById: () => null}
  });
  assert.throws(() => adapter.answer({kind: 'radio', node: host}, () => { menu.hidden = true; }), /Ничья/);
  assert.equal(menu.hidden, true);
});
