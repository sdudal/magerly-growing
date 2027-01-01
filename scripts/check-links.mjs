// Checks the built site in dist/: npm run build, then npm run check:links
//   every internal link, image, script and anchor leads to something that exists
//   hreflang links come in pairs, lead to existing pages and match the page's own language and address
//   every page of the sitemap exists, and every page for search engines is in the sitemap in all its languages
import { existsSync, readdirSync, readFileSync, statSync } from 'fs';
import { join, posix, sep } from 'path';
import { LANGUAGES, languageOfPath } from '../src/js/languages.js';

const dist = join(import.meta.dirname, '..', 'dist');
const SITE = 'https://magerly.com';
const files = new Set(readdirSync(dist, { recursive: true }).map((file) => `/${file.split(sep).join('/')}`).filter((file) => statSync(join(dist, file)).isFile()));
const problems = [];
const pages = new Map();
const addressOf = (file) => file.replace(/\/index\.html$/, '/');
const fileOf = (path) => (path.endsWith('/') ? `${path}index.html` : path);

for (const file of files) {
  if (!file.endsWith('.html')) continue;
  const html = readFileSync(join(dist, file), 'utf8').replace(/<!--[\s\S]*?-->/g, '');
  const attribute = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
  const links = [...html.matchAll(/<link\b[^>]*>/g)].map(([tag]) => tag);
  pages.set(file, {
    html,
    lang: html.match(/<html lang="([^"]+)"/)?.[1],
    ids: new Set([...html.matchAll(/\sid="([^"]+)"/g)].map(([, id]) => id)),
    noindex: /name="robots" content="noindex/.test(html),
    canonical: links.filter((tag) => attribute(tag, 'rel') === 'canonical').map((tag) => attribute(tag, 'href')),
    alternates: links.filter((tag) => attribute(tag, 'hreflang')).map((tag) => [attribute(tag, 'hreflang'), attribute(tag, 'href')]),
  });
}

let checked = 0;
for (const [file, page] of pages) {
  const report = (text) => problems.push(`${file}: ${text}`);
  const addresses = [...page.html.matchAll(/\s(?:href|src)="([^"]*)"/g)].map(([, value]) => value);
  for (const [, set] of page.html.matchAll(/\ssrcset="([^"]*)"/g)) addresses.push(...set.split(',').map((part) => part.trim().split(/\s+/)[0]));
  for (const raw of addresses) {
    const value = raw.replace(/&amp;/g, '&');
    const own = value.startsWith(`${SITE}/`) ? value.slice(SITE.length) : value;
    if (/^([a-z][a-z\d+.-]*:|\/\/)/i.test(own)) continue;
    const [, path, hash] = own.match(/^([^?#]*)(?:\?[^#]*)?(?:#(.*))?$/);
    const target = path ? fileOf(path.startsWith('/') ? path : posix.join(posix.dirname(file), path)) : file;
    checked += 1;
    if (!files.has(target)) report(`no file for ${value}`);
    else if (hash && pages.has(target) && !pages.get(target).ids.has(hash)) report(`no place "#${hash}" in ${target}`);
  }

  const language = LANGUAGES.find(({ code }) => code === languageOfPath(file));
  if (page.lang !== language.tag) report(`lang is "${page.lang}", expected "${language.tag}"`);
  if (page.noindex) continue;
  const address = SITE + addressOf(file);
  if (page.canonical.join() !== address) report(`canonical is ${page.canonical.join() || 'missing'}, expected ${address}`);
  const alternates = new Map(page.alternates);
  if (alternates.size !== page.alternates.length) report('a language is listed twice in hreflang');
  if (alternates.get(language.search) !== address) report('hreflang does not list the page itself');
  const english = alternates.get('en');
  if (alternates.get('x-default') !== english) report('x-default is not the English page');
  for (const [search, url] of alternates) {
    checked += 1;
    const target = pages.get(fileOf(url.slice(SITE.length)));
    if (!target) report(`hreflang ${search} leads to a missing page: ${url}`);
    else if (!target.alternates.some(([other, back]) => other === language.search && back === address)) report(`${url} does not link back with hreflang`);
  }
  for (const { code, search } of LANGUAGES) {
    const other = code === 'en' ? english?.slice(SITE.length) : `/${code}${english?.slice(SITE.length)}`;
    if (other && pages.has(fileOf(other)) && !alternates.has(search)) report(`exists in ${search}, but hreflang does not say so`);
  }
}

const sitemap = readFileSync(join(dist, 'sitemap.xml'), 'utf8');
const listed = [...sitemap.matchAll(/<loc>(.*?)<\/loc>/g)].map(([, url]) => url.trim());
if (new Set(listed).size !== listed.length) problems.push('sitemap.xml: an address is listed twice');
for (const url of listed) if (!existsSync(join(dist, fileOf(url.slice(SITE.length))))) problems.push(`sitemap.xml: missing page ${url}`);
for (const [file, page] of pages) if (!page.noindex && !listed.includes(SITE + addressOf(file))) problems.push(`sitemap.xml: ${file} is not listed`);
for (const [entry] of sitemap.matchAll(/<url>[\s\S]*?<\/url>/g)) {
  const url = entry.match(/<loc>(.*?)<\/loc>/)[1].trim();
  const inMap = [...entry.matchAll(/hreflang="([^"]+)" href="([^"]+)"/g)].map(([, lang, href]) => `${lang} ${href}`).sort().join();
  const inPage = (pages.get(fileOf(url.slice(SITE.length)))?.alternates || []).map((pair) => pair.join(' ')).sort().join();
  if (inMap !== inPage) problems.push(`sitemap.xml: the languages of ${url} differ from the page`);
}

if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`\n${problems.length} problems.`);
  process.exit(1);
}
console.log(`${pages.size} pages, ${checked} links and hreflang links, ${listed.length} sitemap entries: all fine.`);
