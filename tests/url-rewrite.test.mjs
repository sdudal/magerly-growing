// The CloudFront Function that opens "/" in the visitor's language
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { LANGUAGES } from '../src/js/languages.js';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8').replace(/\r\n/g, '\n');
const code = read('infrastructure/cloudfront-functions/url-rewrite.js');
const { handler, LANGUAGES: known } = new Function(`${code}\nreturn { handler, LANGUAGES };`)();

const CHROME = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36';
const GOOGLEBOT = 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)';

function open(uri, { accept, cookie, agent = CHROME, referer, method = 'GET', host = 'magerly.com', query = {}, headers = {} } = {}) {
  const all = { host, 'user-agent': agent, 'accept-language': accept, referer, ...headers };
  const request = {
    method,
    uri,
    querystring: query,
    headers: Object.fromEntries(Object.entries(all).filter(([, value]) => value !== undefined).map(([name, value]) => [name, { value }])),
    cookies: cookie === undefined ? {} : { magerly_lang: { value: cookie } },
  };
  const result = handler({ request });
  return { ...result, goesTo: result.headers?.location?.value };
}

test('knows the same languages as the site', () => {
  assert.deepEqual([...known].sort(), LANGUAGES.map((language) => language.code).sort());
});

test('is the same in the CloudFormation template, and fits the 10 KB limit', () => {
  const inTemplate = read('infrastructure/templates/static-website.yaml')
    .match(/FunctionCode: \|\n([\s\S]*?)\n {6}FunctionConfig:/)[1]
    .replace(/^ {8}/gm, '');
  assert.equal(inTemplate.trim(), code.trim());
  assert.ok(Buffer.byteLength(code) < 10 * 1024);
});

test('opens the home page in the language of the browser', () => {
  for (const [accept, expected] of [
    ['de-DE,de;q=0.9,en-US;q=0.8,en;q=0.7', '/de/'],
    ['de-AT', '/de/'],
    ['pt-PT,pt;q=0.9', '/pt/'],
    ['ja', '/ja/'],
    ['ko-KR,ko;q=0.9', '/ko/'],
    ['uk-UA,uk;q=0.9,ru;q=0.8,en;q=0.7', '/uk/'],
    ['ru,en;q=0.9', '/ru/'],
    ['be-BY,ru;q=0.8,en;q=0.5', '/ru/'], // first one the site has
    ['en;q=0.5, fr;q=0.9', '/fr/'], // by weight, not by position
    ['TR-tr', '/tr/'],
  ]) {
    const response = open('/', { accept });
    assert.equal(response.statusCode, 302, accept);
    assert.equal(response.goesTo, expected, accept);
  }
});

test('stays in English for English, unknown, refused, missing or broken languages', () => {
  for (const accept of ['en-US,en;q=0.9,de;q=0.8', 'nl,sv;q=0.8', 'de;q=0,en;q=0.1', 'de;q=0', '*', '', undefined, ';;;,,q=', 'de;q=x']) {
    const response = open('/', { accept });
    assert.equal(response.uri, '/index.html', String(accept));
  }
});

test('the choice from the menu comes first', () => {
  assert.equal(open('/', { accept: 'de', cookie: 'fr' }).goesTo, '/fr/');
  assert.equal(open('/', { accept: 'de', cookie: 'en' }).uri, '/index.html');
  assert.equal(open('/', { accept: 'en', cookie: 'ja', referer: 'https://magerly.com/blog/' }).goesTo, '/ja/');
});

test('an unknown cookie is ignored and never reaches the address', () => {
  assert.equal(open('/', { accept: 'de', cookie: 'xx' }).goesTo, '/de/');
  assert.equal(open('/', { accept: 'en', cookie: '/evil.example' }).uri, '/index.html');
});

test('English can always be opened', () => {
  // the menu links to /index.html, which never redirects, also without a cookie
  assert.equal(open('/index.html', { accept: 'de', cookie: 'de' }).uri, '/index.html');
  // the logo on an English page
  assert.equal(open('/', { accept: 'de', referer: 'https://magerly.com/blog/tummy-time-guide.html' }).uri, '/index.html');
  assert.equal(open('/', { accept: 'de', referer: 'https://www.google.com/' }).goesTo, '/de/');
});

test('pages other than the home page never redirect', () => {
  for (const [uri, file] of [
    ['/blog/', '/blog/index.html'],
    ['/blog', '/blog/index.html'],
    ['/ru/', '/ru/index.html'],
    ['/de/', '/de/index.html'],
    ['/privacy.html', '/privacy.html'],
    ['/app.html', '/app.html'],
    ['/sitemap.xml', '/sitemap.xml'],
  ]) {
    const response = open(uri, { accept: 'fr', cookie: 'ja' });
    assert.equal(response.statusCode, undefined, uri);
    assert.equal(response.uri, file);
  }
});

test('search engines and link previews get the English page', () => {
  for (const agent of [
    GOOGLEBOT,
    'Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)',
    'Mozilla/5.0 (compatible; YandexBot/3.0; +http://yandex.com/bots)',
    'Mozilla/5.0 (compatible; Yahoo! Slurp; http://help.yahoo.com/help/us/ysearch/slurp)',
    'Mozilla/5.0 (compatible; Google-InspectionTool/1.0;)',
    'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)',
    'TelegramBot (like TwitterBot)',
    'WhatsApp/2.23.20.0',
    'curl/8.5.0',
    '',
    undefined,
  ]) {
    assert.equal(open('/', { accept: 'de', agent: agent ?? '' }).uri, '/index.html', String(agent));
  }
});

test('the redirect is temporary, is not stored and keeps the query', () => {
  const response = open('/', { accept: 'de', query: { utm_source: { value: 'news' }, tag: { value: 'a', multiValue: [{ value: 'a' }, { value: 'b' }] }, x: { value: '' } } });
  assert.equal(response.statusCode, 302);
  assert.equal(response.goesTo, '/de/?utm_source=news&tag=a&tag=b&x');
  assert.equal(response.headers['cache-control'].value, 'private, no-store');
  assert.equal(response.headers.vary.value, 'Accept-Language, Cookie');
});

test('the country of the visitor does not matter', () => {
  assert.equal(open('/', { accept: 'en', headers: { 'cloudfront-viewer-country': 'DE' } }).uri, '/index.html');
});

test('only reading requests are redirected', () => {
  assert.equal(open('/', { accept: 'de', method: 'HEAD' }).statusCode, 302);
  assert.equal(open('/', { accept: 'de', method: 'OPTIONS' }).uri, '/index.html');
});

test('www still goes to the main domain first', () => {
  const response = open('/ru/blog/', { host: 'www.magerly.com', accept: 'de', query: { q: { value: 'sleep' } } });
  assert.equal(response.statusCode, 301);
  assert.equal(response.goesTo, 'https://magerly.com/ru/blog/?q=sleep');
  assert.equal(open('/', { host: 'www.magerly.com', accept: 'de' }).goesTo, 'https://magerly.com/');
});
