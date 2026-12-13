const Answers = (() => {
  function notify(node) {
    for (const type of ['input', 'change']) {
      node.dispatchEvent(new Event(type, {bubbles: true}));
    }
  }

  function recordChange(node, property, before) {
    const applied = node[property];
    notify(node);
    return function undo() {
      if (!Fields.enabled(node) || node.readOnly || node[property] !== applied) return false;
      node[property] = before;
      notify(node);
      return true;
    };
  }

  function selectOption({node}, {label}) {
    const matches = [...node.options].filter(option =>
      option.value && Fields.enabled(option) && Labels.normalize(option.text) === label);
    if (!matches.length) throw Error('Вариант не найден в списке');
    if (matches.length > 1) throw Error('Совпали несколько вариантов');

    const before = node.selectedOptions[0];
    const [option] = matches;
    node.selectedIndex = option.index;
    notify(node);
    return function undoSelection() {
      if (!Fields.enabled(node) || node.selectedOptions[0] !== option) return false;
      if (before && before.closest('select') !== node) return false;
      node.selectedIndex = before?.index ?? -1;
      notify(node);
      return true;
    };
  }

  function applyText({node}, {row}) {
    const before = node.value;
    row.click();
    const tooLong = node.maxLength >= 0 && node.value.length > node.maxLength;
    if (!node.value.trim() || tooLong) {
      node.value = before;
      throw Error('Текст не вставлен или слишком длинный');
    }
    return recordChange(node, 'value', before);
  }

  function radioLabel(button) {
    const label = button.labels?.[0] || document.getElementById(button.getAttribute('aria-labelledby'));
    if (!label) return '';
    const copy = label.cloneNode(true);
    copy.querySelector('.answernumber')?.remove();
    return Labels.normalize(copy.textContent);
  }

  function matchRadio(buttons, label) {
    const matches = buttons.filter(button => radioLabel(button) === label);
    if (matches.length !== 1) throw Error('Нет однозначного варианта');
    return matches[0];
  }

  function applyRadio({buttons}, {row, label}) {
    row.click();
    const selected = buttons.find(button => button.checked) ?? matchRadio(buttons, label);
    selected.checked = true;
    return recordChange(selected, 'checked', false);
  }

  function checkboxDecision(node, row) {
    const before = node.checked;
    try {
      row.click();
      if (node.checked) return true;

      // Проверяем, что пункт действительно снимает отметку, а не игнорирует нажатие.
      node.checked = true;
      row.click();
      if (node.checked) throw Error('Нет решения для флажка');
      return false;
    } catch (error) {
      node.checked = before;
      throw error;
    }
  }

  function applyCheckbox({node}, {row}) {
    const selected = checkboxDecision(node, row);
    Fields.markResolved(node);
    if (!selected) return null;
    const restore = recordChange(node, 'checked', false);
    return function undoCheckbox() {
      Fields.reset(node);
      return restore();
    };
  }

  const handlers = {checkbox: applyCheckbox, select: selectOption, text: applyText, radio: applyRadio};

  function apply(field, answer) {
    return handlers[field.kind](field, answer);
  }

  return {apply};
})();
