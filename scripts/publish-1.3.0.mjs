// Adds the 1.3.0 draft (drafts/release-1.3.0) to the site. Run it only when 1.3.0 is live in both stores:
//   node scripts/publish-1.3.0.mjs 2027-01-31
// It changes files in src/ and public/ only. It does not build, commit or deploy.
import { cpSync, existsSync, readFileSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { fileURLToPath } from 'url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const draft = join(root, 'drafts', 'release-1.3.0');
const read = (path) => readFileSync(path, 'utf8').replace(/\r\n/g, '\n');
const fail = (message) => {
  console.error(message);
  process.exit(1);
};

const day = process.argv[2] || '';
const date = new Date(`${day}T00:00:00Z`);
if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== day) {
  fail('Give the release date, for example: node scripts/publish-1.3.0.mjs 2027-01-31');
}
if (existsSync(join(root, 'src', 'whats-new.html'))) fail('src/whats-new.html already exists. Nothing was changed.');

const replaceOnce = (text, search, replacement, where) => {
  if (text.split(search).length !== 2) fail(`Could not find one place for the change in ${where}. Nothing was changed.`);
  return text.replace(search, () => replacement);
};

// Prepare every change first, so a problem leaves the site untouched.
const outputs = [];
const sites = [
  { lang: 'en', folder: '', locale: 'en-US', blank: '[DATE]', features: '>Features</a></li>\n', link: "What's New" },
  { lang: 'ru', folder: 'ru/', locale: 'ru-RU', blank: '[ДАТА]', features: '>Функции</a></li>\n', link: 'Что нового' },
];
for (const { lang, folder, locale, blank, features, link } of sites) {
  const page = `src/${folder}whats-new.html`;
  const shown = date.toLocaleDateString(locale, { dateStyle: 'long', timeZone: 'UTC' });
  outputs.push([page, replaceOnce(read(join(draft, page)), `<mark>${blank}</mark>`, `<time datetime="${day}">${shown}</time>`, page)]);

  const home = `src/${folder}index.html`;
  let html = read(join(root, home));
  // Each new feature goes to the end of its own group, named in the comment above it
  for (const [, group, feature] of read(join(draft, `home-cards.${lang}.html`)).matchAll(/<!-- (\w+) -->\n([\s\S]*?<\/li>\n)/g)) {
    const groupEnd = `          </ul><!-- end ${group} -->`;
    html = replaceOnce(html, groupEnd, feature + groupEnd, home);
  }
  const item = `            <li><a href="#features" class="hover:text-white transition-colors"${features}`;
  html = replaceOnce(html, item, `${item}            <li><a href="./whats-new.html" class="hover:text-white transition-colors">${link}</a></li>\n`, home);
  outputs.push([home, html]);
}

const alternates = sites
  .map(({ lang, folder }) => `  <xhtml:link rel="alternate" hreflang="${lang}" href="https://magerly.com/${folder}whats-new.html" />\n`)
  .join('');
const entries = sites
  .map(
    ({ folder }) =>
      `<url>\n  <loc>https://magerly.com/${folder}whats-new.html</loc>\n  <lastmod>${day}</lastmod>\n  <changefreq>monthly</changefreq>\n  <priority>0.6</priority>\n${alternates}</url>\n\n`
  )
  .join('');
const blog = '<!-- English Blog Listing -->';
outputs.push(['public/sitemap.xml', replaceOnce(read(join(root, 'public/sitemap.xml')), blog, `<!-- What's new in 1.3.0 -->\n${entries}${blog}`, 'public/sitemap.xml')]);

for (const [path, text] of outputs) {
  const target = join(root, path);
  const crlf = existsSync(target) && readFileSync(target, 'utf8').includes('\r\n');
  writeFileSync(target, crlf ? text.replace(/\n/g, '\r\n') : text);
}
cpSync(join(draft, 'src', 'assets'), join(root, 'src', 'assets'), { recursive: true });
console.log(`Added the 1.3.0 content:\n${outputs.map(([path]) => `  ${path}`).join('\n')}`);

const unfinished = ['src/privacy.html', 'src/terms.html', 'src/ru/privacy.html', 'src/ru/terms.html'].filter((path) =>
  read(join(root, path)).includes('<mark>')
);
if (unfinished.length) console.warn(`\nDo not deploy yet. These pages still have blanks to fill in:\n${unfinished.map((path) => `  ${path}`).join('\n')}`);
