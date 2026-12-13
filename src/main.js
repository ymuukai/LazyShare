(() => {
  const history = [];
  let panel;
  let task;
  let commandReceived = false;

  function stop() {
    task?.abort();
    panel?.show('Остановлено.');
  }

  function dispose() {
    stop();
    panel?.host.remove();
    panel = null;
    launcher?.show();
    history.length = 0;
  }

  function undo() {
    let count = 0;
    while (history.length) {
      const restore = history.pop();
      if (restore()) count++;
    }
    panel.show(`Отменено изменений — ${count}`);
    panel.busy(false, false);
  }

  function exportPage() {
    try {
      panel.show(Transfer.save());
    } catch (error) {
      panel.show(error.message);
    }
  }

  function openPanel() {
    if (panel) return;
    launcher?.hide();
    panel = createPanel();
    panel.undo.onclick = undo;
    panel.exportButton.onclick = exportPage;
    panel.retry.onclick = () => run('fill');
    panel.auto.onclick = () => run('auto');
    panel.close.onclick = () => task ? stop() : dispose();
    panel.show('Выбери режим заполнения.');
    panel.busy(false, false);
  }

  async function run(mode) {
    if (task) return;
    openPanel();
    task = new AbortController();
    const {signal} = task;
    const view = panel;
    view.busy(true, false);
    try {
      const success = await PageFill.run(signal, view, history);
      if (mode !== 'auto' || !success || signal.aborted) return;
      const message = await Navigation.advance(signal, view.show);
      if (!signal.aborted) view.show(message);
    } catch (error) {
      view.show(error.message);
    } finally {
      task = null;
      view.busy(false, history.length > 0);
    }
  }

  function handle({command}) {
    if (command === 'escape') {
      if (task) stop();
      return;
    }
    commandReceived = true;
    if (command === 'stop' || (task && command === 'auto')) return stop();
    if (command === 'fill' || command === 'auto') run(command);
  }

  async function resumeIfExpected() {
    const key = Navigation.pageInfo()?.key;
    const resume = await Platform.send({type: 'arrive', key});
    if (resume && !commandReceived) run('auto');
  }

  const launcher = Platform.touchDevice() ? createLauncher(openPanel) : null;
  Shortcuts.install(handle);
  window.addEventListener('pagehide', dispose);
  resumeIfExpected().catch(error => console.warn('LazyShare', error.message));
})();
