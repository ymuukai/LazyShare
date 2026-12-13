// Decode character references as text only. Never parse answer labels as HTML.
const Labels = (() => {
  const reference = /&(#(?:[xX][0-9a-fA-F]+|[0-9]+)|[a-zA-Z]+);/g;
  const named = new Map([
    ['amp', '&'], ['apos', "'"], ['quot', '"'], ['lt', '<'], ['gt', '>'],
    ['nbsp', ' '], ['rsquo', '’'], ['lsquo', '‘'], ['ldquo', '“'], ['rdquo', '”']
  ]);

  function decode(match, token) {
    if (!token.startsWith('#')) return named.get(token) ?? match;
    const hex = token[1].toLowerCase() === 'x';
    const number = parseInt(token.slice(hex ? 2 : 1), hex ? 16 : 10);
    if (!number || number > 0x10ffff || (number >= 0xd800 && number <= 0xdfff)) return match;
    return String.fromCodePoint(number);
  }

  function normalize(value) {
    // SyncShare sometimes displays a double-escaped apostrophe (&amp;#39;).
    return value
      .replace(reference, decode)
      .replace(reference, decode)
      .normalize('NFC')
      .replace(/[‘’ʼ＇]/g, "'")
      .replace(/[“”]/g, '"')
      .replace(/[\u200B\uFEFF]/g, '')
      .replace(/\s+/g, ' ').trim();
  }
  return {normalize};
})();
