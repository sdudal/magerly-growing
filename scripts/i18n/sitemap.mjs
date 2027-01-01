// public/sitemap.xml lists the English and Russian pages with their dates. The build adds the other
// languages: one entry for each translated page, and every entry names all versions of its page.
import { languagesOf, pageUrl, SITE } from './catalog.mjs';

const pageOf = (url) => url.slice(SITE.length + 1).replace(/^ru\//, '').replace(/\.html$/, '').replace(/(^|\/)$/, '$1index');

export function extendSitemap(xml) {
  const done = new Set();
  return xml.replace(/\r\n/g, '\n').replace(/<url>[\s\S]*?<\/url>/g, (entry) => {
    const url = entry.match(/<loc>(.*?)<\/loc>/)[1].trim();
    const page = pageOf(url);
    const languages = languagesOf(page);
    if (!languages.length) return entry;
    const alternates = [...languages.map(({ code, search }) => [search, code]), ['x-default', 'en']]
      .map(([hreflang, code]) => `  <xhtml:link rel="alternate" hreflang="${hreflang}" href="${SITE}${pageUrl(page, code)}" />\n`)
      .join('');
    const plain = entry.replace(/\s*<xhtml:link[^>]*>/g, '').replace(/\s*<\/url>$/, `\n${alternates}</url>`);
    if (done.has(page)) return plain;
    done.add(page);
    const added = languages
      .filter(({ code }) => !['en', 'ru'].includes(code))
      .map(({ code }) => plain.replace(/<loc>.*?<\/loc>/, `<loc>${SITE}${pageUrl(page, code)}</loc>`));
    return [plain, ...added].join('\n\n');
  });
}

