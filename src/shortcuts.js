const Shortcuts = (() => {
  const DUPLICATE_WINDOW_MS = 350;
  const controlKeys = new Map([['Digit7', 'fill'], ['Digit8', 'auto']]);
  const altKeys = new Map([['KeyF', 'fill'], ['KeyA', 'auto']]);

  function resolve(event) {
    if (event.metaKey || event.isComposing || !event.shiftKey) return null;
    if (event.ctrlKey === event.altKey) return null;
    const bindings = event.ctrlKey ? controlKeys : altKeys;
    return bindings.get(event.code) ?? null;
  }

  function install(handle) {
    let last = {};
    function dispatch(command, source) {
      const time = Date.now();
      const duplicate = command === last.command && source !== last.source;
      if (duplicate && time - last.time < DUPLICATE_WINDOW_MS) return;
      last = {command, source, time};
      handle({command});
    }

    function onKeyDown(event) {
      if (!event.isTrusted) return;
      if (event.key === 'Escape') return handle({command: 'escape'});
      const command = resolve(event);
      if (!command) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (!event.repeat) dispatch(command, 'page');
    }

    Platform.listen(({command}) => {
      dispatch(command, 'browser');
      return true;
    });
    window.addEventListener('keydown', onKeyDown, true);
  }

  return {install};
})();
