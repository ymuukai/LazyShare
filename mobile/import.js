(() => {
  const maxBytes = 500_000;
  const allowedTypes = new Map([
    ['radio', 'radio'],
    ['checkbox', 'checkbox'],
    ['select', 'select-one'],
    ['text', 'text']
  ]);

  const form = document.querySelector('form#responseform');
  if (!form || !location.pathname.endsWith('/mod/quiz/attempt.php')) {
    return alert('Открой попытку Moodle');
  }

  function currentKey() {
    const {attempt, thispage} = form.elements;
    if (!attempt || !thispage) throw Error('Нет номера попытки');
    return JSON.stringify([location.origin, location.pathname, attempt.value, Number(thispage.value)]);
  }

  function validAnswer(answer) {
    return Array.isArray(answer) && answer.length === 3 &&
      answer.every(value => typeof value === 'string') && allowedTypes.has(answer[0]);
  }

  async function readAnswers(file) {
    if (!file || file.size > maxBytes) throw Error('Размер файла');
    const data = JSON.parse(await file.text());
    if (!Array.isArray(data.answers) || !data.answers.every(validAnswer)) {
      throw Error('Формат файла');
    }
    return data;
  }

  function available(node) {
    return node.form === form && !node.matches(':disabled') &&
      !node.readOnly && node.getClientRects().length;
  }

  function acceptsText(node, value) {
    const fits = node.maxLength < 0 || value.length <= node.maxLength;
    return !node.value.trim() && fits;
  }

  function acceptsOption(node, value) {
    const placeholder = node.selectedIndex === 0 && !node.options[0].text.trim();
    if (node.value && !placeholder) return false;
    return [...node.options].some(option => !option.disabled && option.value === value);
  }

  function planChoice(group, kind, value) {
    if (kind === 'radio' && group.some(node => node.checked)) return;
    const matches = group.filter(node =>
      node.value === value && !node.checked && node.closest('.answer'));
    if (matches.length !== 1) return;
    return {node: matches[0], property: 'checked', value: true};
  }

  function planChange(fields, [kind, name, value]) {
    const type = allowedTypes.get(kind);
    const group = fields.filter(node => node.name === name && node.type === type);
    if (kind === 'radio' || kind === 'checkbox') return planChoice(group, kind, value);
    if (group.length !== 1) return;
    const [node] = group;
    if (kind === 'text' && !acceptsText(node, value)) return;
    if (kind === 'select' && !acceptsOption(node, value)) return;
    return {node, property: 'value', value};
  }

  function apply({node, property, value}) {
    node[property] = value;
    for (const type of ['input', 'change']) {
      node.dispatchEvent(new Event(type, {bubbles: true}));
    }
  }

  async function importPage(file) {
    const {key, answers} = await readAnswers(file);
    if (key !== currentKey()) return alert('Другая страница или попытка');
    const fields = [...form.querySelectorAll('.que input,.que select')].filter(available);
    const changes = answers.map(answer => planChange(fields, answer)).filter(Boolean);
    if (!changes.length) return alert('Нет подходящих пустых полей');
    if (!confirm('LazyShare · Заполнить полей — ' + changes.length + '?')) return;
    changes.forEach(apply);
    alert('Готово. Проверь ответы перед отправкой.');
  }

  const picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = '.json,application/json';
  picker.onchange = () => importPage(picker.files[0]).catch(() => alert('Ошибка чтения файла LazyShare'));
  picker.click();
})()
