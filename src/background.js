const PAGE_TIMEOUT_MS = 30_000;
const continuations = new Map();

function takeContinuation(tabId) {
  const next = continuations.get(tabId);
  continuations.delete(tabId);
  if (!next || next.expires <= Date.now()) return null;
  return next.key;
}

function scheduleContinuation(tabId, key) {
  const next = {key, expires: Date.now() + PAGE_TIMEOUT_MS};
  continuations.set(tabId, next);

  function expire() {
    if (continuations.get(tabId) === next) continuations.delete(tabId);
  }
  setTimeout(expire, PAGE_TIMEOUT_MS);
}

function handlePage({type, key}, sender) {
  const tabId = sender.tab?.id;
  if (tabId == null || (sender.frameId ?? 0) !== 0) return;
  if (type === 'advance' && key) {
    scheduleContinuation(tabId, key);
    return true;
  }
  const expected = takeContinuation(tabId);
  return type === 'arrive' && expected !== null && expected === key;
}

async function sendCommand(tab, command) {
  if (!tab) return;
  const tabId = tab.id;
  const inTransit = takeContinuation(tabId) !== null;
  const message = {command: inTransit ? 'stop' : command};
  let text = '';
  try {
    await Platform.api.tabs.sendMessage(tabId, message);
  } catch {
    if (!inTransit) text = '!';
  }
  await Platform.action?.setBadgeText?.({tabId, text});
}

async function sendToActiveTab(command) {
  const [tab] = await Platform.api.tabs.query({active: true, currentWindow: true});
  await sendCommand(tab, command);
}

Platform.listen(handlePage);
Platform.api.tabs.onRemoved.addListener(id => continuations.delete(id));
Platform.action?.onClicked.addListener(tab => sendCommand(tab, 'fill'));
Platform.api.commands?.onCommand.addListener(sendToActiveTab);
