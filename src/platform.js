// The same adapter is loaded in the page and the background context.
const Platform = (() => {
  const api = globalThis.browser ?? globalThis.chrome;
  const action = api.action ?? api.browserAction;

  function shadow(element) {
    if (!element) return null;
    const root = element.openOrClosedShadowRoot ?? element.shadowRoot;
    if (root) return root;
    if (api.dom?.openOrClosedShadowRoot && element instanceof HTMLElement) {
      return api.dom.openOrClosedShadowRoot(element);
    }
    return null;
  }

  // Synchronous responses work with both Firefox and Chromium MV3.
  function listen(handler) {
    api.runtime.onMessage.addListener((message, sender, reply) => {
      const result = handler(message, sender);
      if (result !== undefined) reply(result);
    });
  }

  function send(message) {
    return api.runtime.sendMessage(message);
  }

  function touchDevice() {
    if (AppConfig.mobile) return true;
    if (typeof matchMedia !== 'function') return false;
    return matchMedia('(pointer: coarse), (max-width: 720px)').matches;
  }

  return {api, action, shadow, listen, send, touchDevice};
})();
