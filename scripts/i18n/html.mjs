// A small reader for the site's own HTML. It keeps the position of everything it finds, so a
// translation replaces only the text and the rest of the page stays exactly as written.

const TOKEN =
  /<!--[\s\S]*?-->|<!doctype[^>]*>|<(script|style|svg)\b(?:"[^"]*"|'[^']*'|[^'">])*>[\s\S]*?<\/\1>|<\/?[a-z][\w-]*(?:\s+[^\s=>"']+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*\s*\/?>|[^<]+|</gi;
const VOID = new Set(['meta', 'link', 'img', 'input', 'br', 'hr', 'source', 'wbr']);
const INLINE = new Set(['a', 'strong', 'em', 'b', 'i', 'u', 'span', 'br', 'code', 'sup', 'sub', 'small', 'mark', 'abbr']);
// Attributes that hold text for people
const TEXT_ATTRIBUTES = ['alt', 'aria-label', 'title', 'placeholder'];
const TEXT_META = /^(description|(og|twitter):(title|description|image:alt)|article:section)$/;
const TEXT_JSON = new Set(['name', 'headline', 'description', 'text', 'articleSection', 'caption', 'alternativeHeadline']);

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', nbsp: '\u00a0', middot: '·', mdash: '—', ndash: '–', copy: '©', rarr: '→', larr: '←', hellip: '…', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', deg: '°', times: '×', bull: '•' };
export const decode = (text) =>
  text
    .replace(/&#(x?)([\da-f]+);/gi, (_, hex, code) => String.fromCodePoint(parseInt(code, hex ? 16 : 10)))
    .replace(/&(\w+);/g, (entity, name) => ENTITIES[name] ?? entity);
const encodeText = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\u00a0/g, '&nbsp;');
const encodeAttribute = (text) => encodeText(text).replace(/"/g, '&quot;');
const collapse = (text) => text.replace(/[ \t\r\n]+/g, ' ').trim();
export const hasLetters = (text) => /\p{L}/u.test(text);

export function attribute(tag, name) {
  const found = tag.match(new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, 'i'));
  return found ? (found[1] ?? found[2]) : undefined;
}

// Elements, text and everything else ("opaque": comments, scripts, drawings) with their positions
export function parse(html) {
  const root = { type: 'element', name: '#root', tag: '', children: [], start: 0, end: html.length };
  const open = [root];
  for (const match of html.matchAll(TOKEN)) {
    const [raw, opaque] = match;
    const start = match.index;
    const end = start + raw.length;
    const parent = open.at(-1);
    if (opaque || raw.startsWith('<!')) parent.children.push({ type: 'opaque', name: (opaque || '').toLowerCase(), raw, start, end, parent });
    else if (/^<\//.test(raw)) {
      const name = raw.slice(2).match(/^[\w-]+/)[0].toLowerCase();
      if (parent.name !== name) throw new Error(`Found </${name}> where </${parent.name}> was expected, at ${start}`);
      parent.innerEnd = start;
      parent.end = end;
      open.pop();
    } else if (/^<[a-z]/i.test(raw)) {
      const name = raw.slice(1).match(/^[\w-]+/)[0].toLowerCase();
      const element = { type: 'element', name, tag: raw, children: [], start, innerStart: end, innerEnd: end, end, parent };
      parent.children.push(element);
      if (!VOID.has(name) && !raw.endsWith('/>')) open.push(element);
    } else parent.children.push({ type: 'text', raw, start, end, parent });
  }
  if (open.length > 1) throw new Error(`<${open.at(-1).name}> is not closed`);
  return root;
}

export function* elements(node) {
  for (const child of node.children || []) {
    if (child.type !== 'element') continue;
    yield child;
    yield* elements(child);
  }
}

export function applyEdits(html, edits) {
  let result = '';
  let position = 0;
  for (const { start, end, text } of [...edits].sort((a, b) => a.start - b.start)) {
    if (start < position) throw new Error(`Two changes overlap at ${start}`);
    result += html.slice(position, start) + text;
    position = end;
  }
  return result + html.slice(position);
}

const isInline = (node) =>
  node.type === 'text' || (node.type === 'element' && INLINE.has(node.name) && node.children.every(isInline));

// A piece of text for the translator. Tags inside it become <1>…</1>, so they cannot be damaged.
function readRun(nodes) {
  const tags = [];
  const read = (node) => {
    if (node.type === 'text') return decode(node.raw);
    const number = tags.push(node);
    return node.name === 'br' ? `<${number}/>` : `<${number}>${node.children.map(read).join('')}</${number}>`;
  };
  return { source: collapse(nodes.map(read).join('')), tags };
}

function writeRun(translation, tags) {
  return translation
    .split(/(<\/?\d+\/?>)/)
    .map((part) => {
      const mark = part.match(/^<(\/?)(\d+)(\/?)>$/);
      if (!mark) return encodeText(part);
      const node = tags[Number(mark[2]) - 1];
      return mark[1] ? `</${node.name}>` : node.tag;
    })
    .join('');
}

// Every mark of the source has to be in the translation once, opened and closed in order
export function marksMatch(source, translation) {
  const marks = (text) => (text.match(/<\/?\d+\/?>/g) || []).sort().join();
  if (marks(source) !== marks(translation)) return false;
  const open = [];
  for (const [, close, number, single] of translation.matchAll(/<(\/?)(\d+)(\/?)>/g)) {
    if (single) continue;
    if (!close) open.push(number);
    else if (open.pop() !== number) return false;
  }
  return !open.length;
}

// Calls translate(text) for every text a visitor, screen reader or search engine gets, and returns the new page.
// formatDate(datetime) writes the dates in <time>.
export function translateHtml(html, translate, formatDate) {
  const edits = [];
  const visit = (parent) => {
    let run = [];
    const finish = () => {
      const nodes = run;
      run = [];
      if (!nodes.length) return;
      if (!nodes.some((node) => node.type === 'text' && hasLetters(decode(node.raw)))) {
        nodes.forEach((node) => node.type === 'element' && visit(node));
        return;
      }
      while (nodes[0].type === 'text' && !nodes[0].raw.trim()) nodes.shift();
      while (nodes.at(-1).type === 'text' && !nodes.at(-1).raw.trim()) nodes.pop();
      const start = nodes[0].start + (nodes[0].type === 'text' ? nodes[0].raw.match(/^\s*/)[0].length : 0);
      const end = nodes.at(-1).end - (nodes.at(-1).type === 'text' ? nodes.at(-1).raw.match(/\s*$/)[0].length : 0);
      const { source, tags } = readRun(nodes);
      const translation = translate(source);
      if (translation !== source) edits.push({ start, end, text: writeRun(translation, tags) });
    };
    for (const node of parent.children) {
      if (isInline(node)) {
        run.push(node);
        continue;
      }
      finish();
      if (node.type !== 'element') continue;
      const date = node.name === 'time' && attribute(node.tag, 'datetime');
      if (date) edits.push({ start: node.innerStart, end: node.innerEnd, text: formatDate(date) });
      else visit(node);
    }
    finish();
  };
  visit(parse(html));
  const translated = applyEdits(html, edits);

  return translated
    .replace(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g, (_, json) => {
      const data = JSON.parse(json, function (key, value) {
        if (key === 'keywords') return undefined;
        return TEXT_JSON.has(key) && typeof value === 'string' && hasLetters(value) ? translate(collapse(value)) : value;
      });
      return `<script type="application/ld+json">\n${JSON.stringify(data, null, 2).replace(/</g, '\\u003c')}\n  </script>`;
    })
    .replace(/<[a-z][\w-]*(?:\s+[^\s=>"']+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*\s*\/?>/gi, (tag) => {
      const names = /^<meta/i.test(tag) ? (TEXT_META.test(attribute(tag, 'name') || attribute(tag, 'property') || '') ? ['content'] : []) : TEXT_ATTRIBUTES;
      return names.reduce((result, name) => {
        const value = attribute(result, name);
        if (!value || !hasLetters(value)) return result;
        return result.replace(new RegExp(`(\\s${name}\\s*=\\s*)(?:"[^"]*"|'[^']*')`, 'i'), (_, before) => `${before}"${encodeAttribute(translate(collapse(decode(value))))}"`);
      }, tag);
    });
}
