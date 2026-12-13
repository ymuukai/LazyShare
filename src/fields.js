const Fields = (() => {
  const resolvedCheckboxes = new WeakSet();
  const placeholder = /^(?:|…|\.\.\.|выберите(?:\.\.\.|…)?|choose(?:\.\.\.|…)?)$/i;
  const unsupportedSelectors = [
    'textarea', 'input[type="number"]', 'input[type="file"]',
    '[contenteditable="true"]', '.draghome', '.drop'
  ];

  function enabled(node) {
    return node.isConnected && !node.matches(':disabled');
  }

  function visible(node) {
    return node.getClientRects().length > 0;
  }

  function groupRadios(buttons) {
    const groups = new Map();
    for (const button of buttons) {
      const container = button.closest('.answer');
      if (!groups.has(container)) groups.set(container, []);
      groups.get(container).push(button);
    }
    return groups;
  }

  function validGroup(buttons) {
    const {name, form} = buttons[0];
    if (!name || buttons.length < 2) return false;
    const belongs = button => button.name === name && button.form === form;
    if (!buttons.every(button => belongs(button) && enabled(button))) return false;

    const allRadios = [...document.getElementsByName(name)]
      .filter(node => node.type === 'radio' && node.form === form);
    return allRadios.every(button => buttons.includes(button));
  }

  function collect() {
    const scope = document.querySelector('.que .formulation') ? '.que .formulation ' : '.que ';
    const find = selector => [...document.querySelectorAll(scope + selector)];
    const available = selector => find(selector).filter(enabled).filter(visible);
    const fields = [];
    let unsupported = unsupportedSelectors.some(selector => find(selector).some(visible));

    for (const node of available('select')) {
      if (node.multiple) unsupported = true;
      else fields.push({kind: 'select', node});
    }
    for (const node of available('input[type="text"]')) {
      if (!node.readOnly) fields.push({kind: 'text', node});
    }
    for (const [node, buttons] of groupRadios(find('input[type="radio"]'))) {
      if (!buttons.some(visible)) continue;
      if (node && validGroup(buttons)) fields.push({kind: 'radio', node, buttons});
      else unsupported = true;
    }
    for (const node of available('input[type="checkbox"]')) {
      if (node.closest('.answer')) fields.push({kind: 'checkbox', node});
      else unsupported = true;
    }
    return {fields, unsupported};
  }

  function empty({kind, node, buttons}) {
    if (!enabled(node)) return false;
    switch (kind) {
      case 'checkbox':
        return !node.checked && !resolvedCheckboxes.has(node);
      case 'radio':
        return buttons.every(button => enabled(button) && !button.checked);
      case 'text':
        return !node.readOnly && !node.value.trim();
      case 'select':
        if (!node.value) return true;
        return node.selectedIndex === 0 && placeholder.test(Labels.normalize(node.options[0].text));
      default:
        return false;
    }
  }

  function markResolved(node) {
    resolvedCheckboxes.add(node);
  }

  function reset(node) {
    resolvedCheckboxes.delete(node);
  }

  return {collect, empty, enabled, markResolved, reset};
})();
