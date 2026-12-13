const SyncShare = (() => {
  const otherInputs = 'input[type="text"],input[type="radio"],input[type="checkbox"]';
  const statisticsTitle = /^(Submissions|Статистика)$/i;

  function menus() {
    const fallback = document.getElementById('syncshare-root');
    return [Platform.shadow(document.body), Platform.shadow(fallback), fallback]
      .filter(Boolean)
      .flatMap(root => [...root.querySelectorAll('ul.syncshare-cm')]);
  }

  function icons(host) {
    const root = Platform.shadow(host);
    if (!root?.querySelector('slot')) return [];
    return [...root.querySelectorAll('span.icon')].filter(icon =>
      icon.parentNode === root && icon.style.cursor === 'pointer');
  }

  function matchingRowIcons(row, parent) {
    const prompt = row?.querySelector('.text');
    if (!prompt || row.querySelectorAll('select').length !== 1) return [];
    const hosts = new Set([parent, prompt, prompt.firstElementChild, ...parent.children]);
    return [...hosts].flatMap(icons);
  }

  function selectIcons(node) {
    const parent = node.parentElement;
    if (parent.querySelectorAll('select').length !== 1) return [];

    const row = node.closest('tr');
    const inRow = matchingRowIcons(row, parent);
    if (inRow.length) return inRow;

    for (let box = parent; box && box !== document.body; box = box.parentElement) {
      if (box.querySelectorAll('select').length !== 1 || box.querySelector(otherInputs)) break;
      const found = [box, ...box.querySelectorAll('*')].flatMap(icons);
      if (found.length) return found;
      if (box === row || box.matches('.que,.formulation')) break;
    }
    return [];
  }

  function inputIcons(kind, node) {
    const host = kind === 'radio' ? node : node.parentElement;
    if (kind === 'checkbox' && host.querySelectorAll('input[type="checkbox"]').length !== 1) return [];
    if (kind === 'text') {
      if (host.querySelectorAll('input[type="text"]').length !== 1) return [];
      if (host.querySelector('select,input[type="radio"],input[type="checkbox"]')) return [];
    }
    const found = icons(host);
    if (found.length) return found;
    const wrapper = host.parentElement;
    return wrapper?.matches('p') && wrapper.children.length === 1 ? icons(wrapper) : [];
  }

  function findWand({kind, node}) {
    const found = kind === 'select' ? selectIcons(node) : inputIcons(kind, node);
    return found.length === 1 ? found[0] : null;
  }

  function readRow(row) {
    const label = row.querySelector('.item-label')?.textContent;
    const count = row.querySelector('.postfix .content')?.textContent.trim();
    if (!label || !/^\d+$/.test(count)) throw Error('Неизвестный формат голосов');
    return {row, label: Labels.normalize(label), votes: Number(count)};
  }

  function statistics(menu) {
    const section = [...menu.children].find(item => {
      const title = item.querySelector('.item-label')?.textContent.trim();
      return statisticsTitle.test(title);
    });
    const rows = section?.querySelector('ul.sub-menu')?.children;
    if (!rows?.length) throw Error('Нет статистики');
    return [...rows].map(readRow);
  }

  function mostPopular(menu) {
    const entries = statistics(menu);
    const maxVotes = Math.max(...entries.map(entry => entry.votes));
    if (!maxVotes) throw Error('Нет голосов');
    const leaders = entries.filter(entry => entry.votes === maxVotes);
    if (leaders.length !== 1) throw Error('Ничья');
    const [winner] = leaders;
    if (winner.row.querySelector('ul.sub-menu')) throw Error('Нет прямого выбора');
    return winner;
  }

  function answer(field, dismiss) {
    const wand = findWand(field);
    if (!wand) throw Error('Нет однозначной связи со значком');
    const current = menus();
    const opened = () => current.filter(menu => !menu.hidden);
    if (opened().length) dismiss();
    if (opened().length) throw Error('Закрой меню SyncShare');

    try {
      wand.click();
      const shown = opened();
      if (shown.length !== 1) throw Error('Меню не открылось');
      return mostPopular(shown[0]);
    } finally {
      dismiss();
    }
  }

  return {answer, findWand, menus};
})();
