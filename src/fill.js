// One run on one page. Only the controller decides when to navigate.
const PageFill = (() => {
  const LOAD_TIMEOUT_MS = 6000;
  const POLL_MS = 250;
  const BATCH_SIZE = 5;
  const PAINT_MS = 35;
  const wait = ms => new Promise(resolve => setTimeout(resolve, ms));

  function inspect() {
    const {fields} = Fields.collect();
    return {total: fields.length, pending: fields.filter(Fields.empty)};
  }

  function ready({total, pending}) {
    if (!total) return false;
    if (!pending.length) return true;
    return SyncShare.menus().length > 0 && pending.every(SyncShare.findWand);
  }

  async function waitForPage(signal, show) {
    let remaining = LOAD_TIMEOUT_MS;
    while (remaining > 0) {
      if (signal.aborted) return;
      const page = inspect();
      if (ready(page)) return page;
      show('Жду SyncShare… ' + Math.ceil(remaining / 1000) + ' с');
      await wait(POLL_MS);
      remaining -= POLL_MS;
    }
    return inspect();
  }

  function fillOne(field, panel, history, report) {
    if (!Fields.empty(field)) return;
    const answer = SyncShare.answer(field, () => panel.host.click());
    if (!Fields.empty(field)) return;

    const undo = Answers.apply(field, answer);
    if (undo) {
      history.push(undo);
      report.changed++;
    } else {
      // The leading checkbox answer explicitly says to leave it unchecked.
      report.leftClear++;
    }
  }

  function summary({total, pending}, {changed, leftClear, errors}) {
    if (!pending.length) return `Все доступные поля уже заполнены (${total}).`;
    const result = leftClear
      ? `Изменено — ${changed}. Без отметки по голосам — ${leftClear}.`
      : `Заполнено ${changed} из ${pending.length}.`;
    const lines = [result];
    for (const [reason, count] of errors) lines.push(`${count} — ${reason}`);
    return lines.join('\n');
  }

  async function run(signal, panel, history) {
    const page = await waitForPage(signal, panel.show);
    if (signal.aborted) return false;
    if (!page.total) throw Error('Нет поддерживаемых полей.');
    if (page.pending.length && !SyncShare.menus().length) throw Error('Не найдены меню SyncShare.');

    const report = {changed: 0, leftClear: 0, errors: new Map()};
    for (const [index, field] of page.pending.entries()) {
      if (signal.aborted) return false;
      panel.show(`Проверяю ${index + 1} из ${page.pending.length}`);
      try {
        fillOne(field, panel, history, report);
      } catch (error) {
        const previous = report.errors.get(error.message) ?? 0;
        report.errors.set(error.message, previous + 1);
      }
      if ((index + 1) % BATCH_SIZE === 0) await wait(PAINT_MS);
    }
    if (signal.aborted) return false;
    panel.show(summary(page, report));
    return report.errors.size === 0;
  }

  return {run};
})();
