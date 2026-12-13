function mountSurface() {
  const host = document.createElement('div');
  Object.assign(host.style, {
    position: 'fixed',
    zIndex: '2147483647',
    right: 'max(12px, env(safe-area-inset-right))',
    bottom: 'max(16px, env(safe-area-inset-bottom))'
  });
  const surface = host.attachShadow({mode: 'closed'});
  document.body.append(host);

  function add(tag, text = '', parent = surface) {
    const element = document.createElement(tag);
    if (tag === 'button') element.type = 'button';
    element.textContent = text;
    parent.append(element);
    return element;
  }

  add('style', PANEL_CSS);
  return {host, add};
}

function createLauncher(open) {
  const {add} = mountSurface();
  const button = add('button');
  button.className = 'cat';
  button.setAttribute('aria-label', 'Открыть LazyShare');
  button.onclick = open;
  return {
    hide() { button.hidden = true; },
    show() { button.hidden = false; }
  };
}

function createPanel() {
  const {host, add} = mountSurface();
  const card = add('section');
  card.setAttribute('aria-label', 'LazyShare');
  const header = add('header', '', card);
  add('span', '', header).className = 'cat';
  add('b', 'LazyShare', header);
  add('small', AppConfig.version, header);

  const status = add('p', 'Проверяю вопросы…', card);
  status.setAttribute('aria-live', 'polite');
  const footer = add('footer', '', card);
  const retry = add('button', 'Заполнить', footer);
  const auto = add('button', 'Автолистание', footer);
  const undo = add('button', 'Отменить', footer);
  const close = add('button', 'Закрыть', footer);
  const exportButton = add('button', 'Для Chrome на телефоне ↓', footer);
  retry.className = 'primary';
  exportButton.className = 'quiet wide';
  if (!Platform.touchDevice()) add('aside', 'Ctrl + Shift + 7 · Страница / 8 · Авто', card);

  function busy(running, canUndo) {
    for (const button of [retry, auto, exportButton]) button.hidden = running;
    undo.hidden = running || !canUndo;
    close.className = running ? 'stop wide' : 'quiet';
    if (!running && !canUndo) close.className = 'quiet wide';
    close.textContent = running ? 'Стоп' : 'Закрыть';
  }

  function show(message) {
    status.textContent = message;
  }

  return {host, exportButton, undo, retry, auto, close, busy, show};
}
