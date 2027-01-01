// The parts of every page that depend on the list of languages: hreflang links, the language menu on
// computers and phones, and the list in the footer. They are filled in when a page is built, so a page
// written by hand does not have to know which translations exist.
import { applyEdits, attribute, elements, parse } from './html.mjs';
import { LANGUAGES } from '../../src/js/languages.js';
import { languagesOf, pageUrl, read, SITE, src } from './catalog.mjs';
import { join } from 'path';

const TEXT = Object.fromEntries(
  LANGUAGES.map(({ code }) => {
    try {
      return [code, JSON.parse(read(join(src, 'js', 'text', `${code}.json`))).menu];
    } catch {
      return [code, undefined];
    }
  })
);
const textFor = (code) => TEXT[code] || TEXT.en;

const MARK = { head: '<!-- languages: head -->', menu: '<!-- languages: menu -->', mobile: '<!-- languages: mobile -->', footer: '<!-- languages: footer -->' };

// Replaces the parts written by hand with marks. A page that already has the marks stays as it is.
export function markLanguageParts(html) {
  const edits = [];
  const replace = ({ start, end }, text) => edits.push({ start, end, text });
  let head = html.includes(MARK.head);
  for (const element of elements(parse(html))) {
    const { name, tag, parent } = element;
    const text = () => html.slice(element.innerStart, element.innerEnd).trim();
    if (name === 'link' && attribute(tag, 'rel') === 'alternate' && attribute(tag, 'hreflang')) {
      replace(element, head ? '' : MARK.head);
      head = true;
    } else if (name === 'meta' && attribute(tag, 'property') === 'og:locale:alternate') replace(element, '');
    else if (attribute(tag, 'id') === 'language-selector') replace(element, MARK.menu);
    else if (name === 'p' && ['Language', 'Язык'].includes(text())) replace(parent, MARK.mobile);
    else if (name === 'h3' && ['Languages', 'Языки'].includes(text())) replace(parent, MARK.footer);
  }
  return applyEdits(html, edits);
}

// Where a language in the menu leads. Without a translation of this page that is the English page;
// on the English page itself it is the home page in the chosen language. A note says so.
function choices(page, current) {
  const available = new Set(languagesOf(page).map(({ code }) => code));
  return LANGUAGES.filter(({ code }) => available.has(code) || languagesOf('index').some((home) => home.code === code)).map((language) => {
    const { code } = language;
    if (available.has(code)) {
      // "/" may choose a language by itself, "/index.html" never does: so English can always be reached
      const url = code === 'en' && page === 'index' ? '/index.html' : pageUrl(page, code);
      return { ...language, url, selected: code === current };
    }
    if (current === 'en') return { ...language, url: pageUrl('index', code), note: textFor(code).home, noteTag: language.tag };
    return { ...language, url: pageUrl(page), note: 'English', noteTag: 'en', leadsTo: 'en' };
  });
}

const link = ({ code, name, tag, url, note, noteTag, leadsTo, selected }, className, selectedClass) =>
  `<a href="${url}" lang="${tag}" hreflang="${leadsTo || tag}" data-language="${code}"${selected ? ' aria-current="true"' : ''} class="${className} ${selected ? selectedClass : ''}"><span>${name}</span>${
    note ? ` <span lang="${noteTag}" class="text-xs opacity-75">${note}</span>` : ''
  }</a>`;

const GLOBE =
  '<svg class="w-5 h-5 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.7 3.8 5.7 3.8 9s-1.3 6.3-3.8 9c-2.5-2.7-3.8-5.7-3.8-9s1.3-6.3 3.8-9z"/></svg>';

export function fillLanguageParts(html, page, current) {
  const text = textFor(current);
  const own = LANGUAGES.find(({ code }) => code === current);
  const list = choices(page, current);
  const available = languagesOf(page);

  const alternates = available
    .map(({ code, search }) => `<link rel="alternate" hreflang="${search}" href="${SITE}${pageUrl(page, code)}">`)
    .concat(`<link rel="alternate" hreflang="x-default" href="${SITE}${pageUrl(page)}">`)
    .concat(available.filter(({ code }) => code !== current).map(({ locale }) => `<meta property="og:locale:alternate" content="${locale}">`));

  const items = (className, selectedClass) => list.map((language) => `<li>${link(language, className, selectedClass)}</li>`).join('\n');

  const menu = `<div class="relative" id="language-selector">
    <button type="button" id="language-toggle" aria-expanded="false" aria-controls="language-dropdown" class="flex items-center gap-2 text-gray-600 hover:text-gray-900 px-3 py-2 rounded-lg hover:bg-gray-100 transition-colors whitespace-nowrap">
      ${GLOBE}<span class="sr-only">${text.language}:</span><span class="text-sm font-medium">${own.name}</span>
    </button>
    <ul id="language-dropdown" class="language-list absolute right-0 mt-2 w-60 py-2 bg-white rounded-lg shadow-lg hidden z-50" aria-label="${text.languages}">
${items('flex items-baseline justify-between gap-3 px-4 py-2 hover:bg-primary-50 transition-colors', 'font-semibold text-primary-700')}
    </ul>
  </div>`;

  const mobile = `<details class="mobile-languages mb-4 pb-4 border-b border-gray-200">
    <summary class="flex items-center gap-2 min-h-[44px] text-gray-600 cursor-pointer">${GLOBE}<span class="sr-only">${text.language}:</span><span>${own.name}</span></summary>
    <ul class="language-list pl-7">
${items('flex items-center justify-between gap-3 min-h-[44px]', 'font-semibold text-primary-700')}
    </ul>
  </details>`;

  const footer = `<nav aria-label="${text.languages}"><h3 class="font-semibold mb-4">${text.languages}</h3>
    <ul class="space-y-2 text-gray-400">
${items('hover:text-white transition-colors', 'text-white')}
    </ul></nav>`;

  return html
    .replace(MARK.head, () => alternates.join('\n  '))
    .replace(MARK.menu, () => menu)
    .replace(MARK.mobile, () => mobile)
    .replace(MARK.footer, () => footer);
}
