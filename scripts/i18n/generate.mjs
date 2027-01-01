// Writes src/<language>/… from the English pages and the translations in i18n/. Run by every build and dev server.
import { existsSync, mkdirSync, readFileSync, rmSync, readdirSync, writeFileSync } from 'fs';
import { dirname, join, posix } from 'path';
import { applyEdits, attribute, elements, parse, translateHtml } from './html.mjs';
import { commonTranslation, englishPages, forgetPages, GENERATED, languagesOf, needsTranslation, pageTranslation, pageUrl, read, SITE, src } from './catalog.mjs';
import { markLanguageParts } from './language-parts.mjs';

// The page an address on this site leads to, or null for files and other sites
function targetPage(href, from) {
  const [, path, rest] = href.match(/^([^?#]*)(.*)$/);
  if (!path || /^[a-z]+:/i.test(path) || path.startsWith('//')) return null;
  const full = path.startsWith('/') ? path : posix.join('/', posix.dirname(from), path) + (path.endsWith('/') ? '/' : '');
  const page = full.replace(/\/+$/, '/').replace(/^\//, '').replace(/\.html$/, '').replace(/(^|\/)$/, '$1index');
  return languagesOf(page).some(({ code }) => code === 'en') ? { page, rest } : null;
}

const has = (page, code) => languagesOf(page).some((language) => language.code === code);

// Cards that lead to an article without a translation are left out. If a section loses all its cards, it goes too.
function dropUntranslatedCards(html, page, code) {
  const edits = [];
  const grids = new Map();
  for (const element of elements(parse(html))) {
    if (element.name !== 'a' || !/<img\b/.test(html.slice(element.start, element.end))) continue;
    const target = targetPage(attribute(element.tag, 'href') || '', page);
    if (!target) continue;
    const grid = grids.get(element.parent) || { kept: 0, dropped: [] };
    grids.set(element.parent, grid);
    if (has(target.page, code)) grid.kept += 1;
    else grid.dropped.push(element);
  }
  for (const [grid, { kept, dropped }] of grids) {
    let section = grid;
    while (section && section.name !== 'section') section = section.parent;
    if (!kept && dropped.length && section) edits.push({ start: section.start, end: section.end, text: '' });
    else dropped.forEach(({ start, end }) => edits.push({ start, end, text: '' }));
  }
  return applyEdits(html, edits);
}

// The list of articles for search engines names only the translated ones
function dropUntranslatedData(html, code) {
  return html.replace(/(<script type="application\/ld\+json">)([\s\S]*?)(<\/script>)/g, (_, open, json, close) => {
    const data = JSON.parse(json, (key, value) =>
      key === 'blogPost'
        ? value.filter(({ url }) => {
            const target = targetPage(url.replace(SITE, ''), 'index');
            return target && has(target.page, code);
          })
        : value
    );
    return open + JSON.stringify(data) + close;
  });
}

// Internal links go to the page in the same language, or to the English page if there is no translation yet
function localizeLinks(html, page, language, inEnglish) {
  const { code } = language;
  const edits = [];
  for (const element of elements(parse(html))) {
    let { tag } = element;
    for (const name of ['href', 'src', 'srcset']) {
      const value = attribute(tag, name);
      if (!value || !/^[./]/.test(value)) continue;
      const target = name === 'href' && ['a', 'link'].includes(element.name) ? targetPage(value, page) : null;
      let next = value;
      if (target) {
        const translated = has(target.page, code);
        next = pageUrl(target.page, translated ? code : 'en') + target.rest;
        if (!translated && element.name === 'a') {
          tag = tag.replace(/^<a/, '<a hreflang="en"');
          edits.push({ start: element.innerEnd, end: element.innerEnd, text: ` (${inEnglish})` });
        }
      } else if (value.startsWith('.')) next = posix.join('/', posix.dirname(page), value);
      tag = tag.replace(`${name}="${value}"`, () => `${name}="${next}"`);
    }
    if (tag !== element.tag) edits.push({ start: element.start, end: element.start + element.tag.length, text: tag });
  }
  return applyEdits(html, edits).replace(/(<script\b[^>]*\ssrc=")(\.[^"]*)/g, (_, before, path) => before + posix.join('/', posix.dirname(page), path));
}

export function generatePage(english, page, language, { translation, common, onMissing }) {
  const { code, tag, locale } = language;
  const translate = (text) => {
    if (!needsTranslation(text)) return text;
    const found = translation[text] ?? common[text];
    if (found === undefined) onMissing?.(text);
    return found ?? text;
  };
  const formatDate = (date) => new Date(date.slice(0, 10)).toLocaleDateString(tag, { dateStyle: 'long', timeZone: 'UTC' });

  let html = markLanguageParts(english).replace(/^\s*<meta name="keywords".*\n/m, '');
  html = dropUntranslatedData(dropUntranslatedCards(html, page, code), code);
  html = translateHtml(html, translate, formatDate);
  html = localizeLinks(html, page, language, translate('in English'));
  html = html.replace(
    '<!-- translation note -->',
    () =>
      `<p class="text-sm text-gray-600 mt-3">${translate('This is a translation. If it differs from the English version, the English version applies.')} <a href="${pageUrl(page)}" hreflang="en" class="text-primary-600 underline">${translate('English version')}</a></p>`
  );
  if (html.includes('<!-- more in English -->')) {
    const more = `<p class="text-center mt-10"><a href="${pageUrl(page)}" hreflang="en" class="btn-secondary inline-block">${translate('More articles in English')}</a></p>`;
    html = html.replace('<!-- more in English -->', () => more);
  }
  const own = SITE + pageUrl(page);
  return html
    .replace('<html lang="en"', `<html lang="${tag}"`)
    .replace(/"inLanguage": "en"/g, `"inLanguage": "${tag}"`)
    .replace(/(<meta property="og:locale" content=")[^"]*/, `$1${locale}`)
    // Addresses in the page head and in the data for search engines
    .replace(/(["(])https:\/\/magerly\.com(\/[^"#?)]*)(#[\w-]+)?(?=["?)])/g, (whole, before, path, hash = '') => {
      if (['#organization', '#website', '#app'].includes(hash)) return whole;
      const target = targetPage(path, 'index');
      if (!target) return whole;
      const isSelf = SITE + path === own;
      return `${before}${SITE}${pageUrl(target.page, isSelf || has(target.page, code) ? code : 'en')}${hash}`;
    })
    .replace('<!DOCTYPE html>', '<!DOCTYPE html>\n<!-- Made by scripts/i18n from the English page and i18n/. Changes here are lost. -->');
}

export function generateAll({ quiet = false } = {}) {
  forgetPages();
  const missing = [];
  const pages = englishPages().map((page) => [page, read(join(src, `${page}.html`))]);
  let count = 0;
  for (const language of GENERATED) {
    const folder = join(src, language.code);
    const common = commonTranslation(language.code);
    const written = new Set();
    for (const [page, english] of pages) {
      if (!has(page, language.code)) continue;
      const html = generatePage(english, page, language, {
        translation: pageTranslation(language.code, page),
        common,
        onMissing: (text) => missing.push({ code: language.code, page, text }),
      });
      const file = join(folder, `${page}.html`);
      written.add(`${page}.html`);
      count += 1;
      if (existsSync(file) && readFileSync(file, 'utf8') === html) continue;
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, html);
    }
    // Pages whose translation was removed
    if (!existsSync(folder)) continue;
    for (const file of readdirSync(folder, { recursive: true }).map((name) => name.replaceAll('\\', '/'))) {
      if (file.endsWith('.html') && !written.has(file)) rmSync(join(folder, file));
    }
  }
  if (!quiet && missing.length) {
    const places = [...new Set(missing.map(({ code, page }) => `${code}/${page}`))];
    console.warn(`${missing.length} texts have no translation yet and stay in English (npm run i18n:missing lists them):\n  ${places.join('\n  ')}`);
  }
  return { count, missing };
}
