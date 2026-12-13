const Transfer = (() => {
  const REVOKE_DELAY_MS = 20_000;

  function serialize(field, form) {
    if (Fields.empty(field)) return null;
    const {kind, buttons} = field;
    const node = kind === 'radio' ? buttons.find(button => button.checked) : field.node;
    if (!node?.name || node.form !== form) return null;
    if (kind === 'checkbox' && !node.checked) return null;
    return [kind, node.name, node.value];
  }

  function snapshot(info = Navigation.pageInfo()) {
    if (!info) throw Error('Не удалось определить номер попытки и страницы.');
    const {fields} = Fields.collect();
    const answers = fields.map(field => serialize(field, info.form)).filter(Boolean);
    if (!answers.length) throw Error('Нет заполненных ответов для переноса.');
    return {key: info.key, answers};
  }

  function download(data, filename) {
    const file = new Blob([JSON.stringify(data)], {type: 'application/json'});
    const url = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.append(link);
    try {
      link.click();
    } finally {
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), REVOKE_DELAY_MS);
    }
  }

  function save() {
    const info = Navigation.pageInfo();
    const data = snapshot(info);
    download(data, `LazyShare-${info.page + 1}.json`);
    return `Экспортировано ответов — ${data.answers.length}. Передай JSON на свой телефон.`;
  }

  return {save, snapshot};
})();
