const Navigation = (() => {
  const COUNTDOWN_SECONDS = 3;
  const NEXT_LABEL = /^(next page|следующая страница|далее|впер[её]д)\s*[→»›]*$/iu;
  const PROCESS_PATH = '/mod/quiz/processattempt.php';

  function pageInfo() {
    const form = document.querySelector('form#responseform');
    if (!form) return null;
    const read = name => form.querySelector(`input[name="${name}"]`)?.value;
    const attempt = read('attempt');
    const current = read('thispage');
    if (!/^\d+$/.test(attempt) || !/^\d+$/.test(current)) return null;

    const page = Number(current);
    const key = index => JSON.stringify([location.origin, location.pathname, attempt, index]);
    return {form, page, key: key(page), nextKey: key(page + 1), next: read('nextpage')};
  }

  function nextButton(info) {
    if (!info || info.next !== String(info.page + 1)) return null;
    const {form} = info;
    const action = new URL(form.action, location.href);
    if (action.origin !== location.origin || !action.pathname.endsWith(PROCESS_PATH)) return null;

    const button = form.querySelector('[name="next"]');
    if (!button || button.form !== form || button.hasAttribute('formaction')) return null;
    if (button.type !== 'submit' || button.disabled || !button.getClientRects().length) return null;
    const label = (button.value || button.textContent).trim();
    return NEXT_LABEL.test(label) ? button : null;
  }

  function checkboxGroupsAnswered(fields) {
    const groups = new Set();
    for (const field of fields) {
      if (field.kind === 'checkbox') groups.add(field.node.closest('.answer'));
    }
    for (const group of groups) {
      if (!group) return false;
      const boxes = [...group.querySelectorAll('input[type="checkbox"]')];
      if (!boxes.some(box => box.checked)) return false;
    }
    return true;
  }

  function complete() {
    const {fields, unsupported} = Fields.collect();
    if (unsupported || !fields.length || fields.some(Fields.empty)) return false;
    if (!checkboxGroupsAnswered(fields)) return false;
    const questions = [...document.querySelectorAll('.que .formulation')];
    return questions.every(question => fields.some(field => question.contains(field.node)));
  }

  async function countdown(signal, show) {
    for (let seconds = COUNTDOWN_SECONDS; seconds > 0; seconds--) {
      if (signal.aborted) return;
      show(`Следующая страница через ${seconds} с · Нажми «Стоп» для отмены`);
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }

  async function advance(signal, show) {
    const initial = pageInfo();
    if (!nextButton(initial)) return 'Автопереход завершён. Проверь ответы.';
    if (!complete()) return 'Проверь пропуски или неподдерживаемые вопросы.';

    await countdown(signal, show);
    if (signal.aborted) return 'Остановлено.';

    const current = pageInfo();
    const button = nextButton(current);
    if (!button || current.key !== initial.key || !complete()) {
      return 'Страница изменилась. Переход отменён.';
    }

    const armed = await Platform.send({type: 'advance', key: current.nextKey});
    if (!armed || signal.aborted) {
      await Platform.send({type: 'cancel'});
      return 'Остановлено.';
    }
    button.click();
    return 'Переход… Если страница не сменилась, проверь ответы.';
  }

  return {pageInfo, advance};
})();
