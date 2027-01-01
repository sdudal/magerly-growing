// Translations: i18n/<language>/<page>.json holds { "English text": "translation" } for one page,
// i18n/<language>/common.json the texts that several pages share.
import { existsSync, readdirSync, readFileSync } from 'fs';
import { join, sep } from 'path';
import { LANGUAGES } from '../../src/js/languages.js';
import { hasLetters, translateHtml } from './html.mjs';

export const root = join(import.meta.dirname, '..', '..');
export const src = join(root, 'src');
export const catalogs = join(root, 'i18n');
export const SITE = 'https://magerly.com';

// Russian pages were written by hand; the other languages are made from the English page and its translation
export const GENERATED = LANGUAGES.filter(({ code }) => !['en', 'ru'].includes(code));
export const read = (path) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');

const KEEP = new Set(['Magerly', 'App Store', 'Google Play', 'magerly.growing.together@gmail.com', 'NHS', 'CDC', 'WHO']);
export const needsTranslation = (text) => hasLetters(text) && !KEEP.has(text);

const languageFolders = new Set(LANGUAGES.map(({ code }) => code));
// "index", "blog/tummy-time-guide": pages by their path without ".html"
export const englishPages = () =>
  readdirSync(src, { recursive: true })
    .map((file) => file.split(sep).join('/'))
    .filter((file) => file.endsWith('.html') && !languageFolders.has(file.split('/')[0]) && file !== '404.html')
    .map((file) => file.slice(0, -5))
    .sort();

const readJson = (path) => (existsSync(path) ? JSON.parse(read(path)) : {});
export const pageTranslation = (code, page) => readJson(join(catalogs, code, `${page}.json`));
export const commonTranslation = (code) => readJson(join(catalogs, code, 'common.json'));

// Every link of every page asks this, so the answers are kept until the next run of generateAll()
const known = new Map();
export const forgetPages = () => known.clear();

export function languagesOf(page) {
  if (!known.has(page)) known.set(page, findLanguages(page));
  return known.get(page);
}

function findLanguages(page) {
  return LANGUAGES.filter(({ code }) => {
    if (code === 'en') return existsSync(join(src, `${page}.html`));
    if (code === 'ru') return existsSync(join(src, 'ru', `${page}.html`));
    return existsSync(join(src, `${page}.html`)) && existsSync(join(catalogs, code, `${page}.json`));
  });
}

// "index" -> "/de/", "blog/index" -> "/de/blog/", "privacy" -> "/de/privacy.html"
export function pageUrl(page, code = 'en') {
  const path = page === 'index' ? '' : page.endsWith('/index') ? page.slice(0, -5) : `${page}.html`;
  return `/${code === 'en' ? '' : `${code}/`}${path}`;
}

// All texts of a page, each once
export function textsOf(html) {
  const texts = new Set();
  translateHtml(html, (text) => (needsTranslation(text) && texts.add(text), text), (date) => date);
  return [...texts];
}
