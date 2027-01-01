// Every translated page is complete, and its links and bold texts are where they belong
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';
import { LANGUAGES, languageOfPath } from '../src/js/languages.js';
import { catalogs, GENERATED, src } from '../scripts/i18n/catalog.mjs';
import { generateAll } from '../scripts/i18n/generate.mjs';
import { marksMatch, translateHtml } from '../scripts/i18n/html.mjs';
import { campaignName } from '../src/js/stores.js';

const json = (path) => JSON.parse(readFileSync(path, 'utf8'));
const upper = (text) => text.toUpperCase();

test('translates text, attributes and data, and nothing else', () => {
  const html = `<title>One | Magerly</title><meta name="description" content="Two &amp; three"><meta name="robots" content="index">
<script type="application/ld+json">{"@type": "Question", "name": "Four", "url": "https://magerly.com/", "keywords": ["x"]}</script>
<script>if (a < b) run('five');</script><!-- six --><dl class="[&>dd]:mb-2"><dt>Seven</dt></dl>
<p>Read <a href="/a.html">our <b>guide</b></a>, it is  short.</p><p><strong>Alone</strong></p><img src="a.png" alt="A &quot;cup&quot;">
<a href="/b.html">Next <svg><title>no</title></svg></a><time datetime="2027-01-31">January 31, 2027</time><span>42</span>`;
  const seen = [];
  const result = translateHtml(html, (text) => (seen.push(text), upper(text)), (date) => `[${date}]`);
  assert.deepEqual(seen, ['One | Magerly', 'Seven', 'Read <1>our <2>guide</2></1>, it is short.', 'Alone', 'Next', 'Four', 'Two & three', 'A "cup"']);
  assert.match(result, /READ <a href="\/a.html">OUR <b>GUIDE<\/b><\/a>, IT IS SHORT\./);
  assert.match(result, /content="TWO &amp; THREE"/);
  assert.match(result, /alt="A &quot;CUP&quot;"/);
  assert.match(result, /<time datetime="2027-01-31">\[2027-01-31\]<\/time><span>42<\/span>/);
  assert.match(result, /if \(a < b\) run\('five'\);/);
  assert.ok(result.includes('<!-- six -->') && result.includes('<title>no</title>') && !result.includes('keywords'));
});

test('notices lost, doubled and crossed marks', () => {
  const source = 'a <1>b</1> <2>c</2>';
  assert.ok(marksMatch(source, '<2>c</2> a <1>b</1>'));
  for (const broken of ['a b <2>c</2>', 'a <1>b</1> <1>b</1> <2>c</2>', '<1>a <2>b</1></2>', '</1>a<1> <2>c</2>']) assert.ok(!marksMatch(source, broken), broken);
});

test('names of store campaigns carry the language', () => {
  assert.equal(campaignName('/'), 'web_home');
  assert.equal(campaignName('/de/'), 'web_de_home');
  assert.equal(campaignName('/ru/blog/tummy-time-guide.html'), 'web_ru_tummy-time-guide');
  assert.equal(languageOfPath('/en/'), 'en');
});

test('no text is left without a translation', () => {
  const { missing } = generateAll({ quiet: true });
  assert.deepEqual(missing.slice(0, 20), []);
});

for (const { code, tag } of GENERATED.filter((language) => existsSync(join(catalogs, language.code)))) {
  test(`${code}: marks are in place`, () => {
    for (const file of readdirSync(join(catalogs, code), { recursive: true }).filter((name) => name.endsWith('.json'))) {
      for (const [english, translation] of Object.entries(json(join(catalogs, code, file)))) {
        assert.ok(translation && marksMatch(english, translation), `${code}/${file}: ${english}`);
      }
    }
  });

  test(`${code}: the texts of the scripts are complete`, () => {
    const compare = (english, own, path) => {
      if (english.other) {
        // "many" in French, Spanish and Portuguese is for millions
        const needed = new Intl.PluralRules(tag).resolvedOptions().pluralCategories.filter((form) => form !== 'many' || ['pl', 'uk'].includes(code));
        needed.forEach((form) => assert.ok(own[form]?.includes('{n}'), `${path}.${form}`));
        return;
      }
      for (const [key, value] of Object.entries(english)) {
        if (typeof value === 'object') compare(value, own[key] || {}, `${path}.${key}`);
        else {
          assert.ok(own[key], `${path}.${key}`);
          const places = (text) => (text.match(/\{\w+\}/g) || []).sort().join();
          assert.equal(places(own[key]), places(value), `${path}.${key}`);
        }
      }
    };
    compare(json(join(src, 'js/text/en.json')), json(join(src, 'js/text', `${code}.json`)), code);
  });
}

test('every language of the list has its page text, and English and Russian have the same keys', () => {
  const keys = (value, path = '') => (typeof value === 'object' && !value.other ? Object.entries(value).flatMap(([key, item]) => keys(item, `${path}.${key}`)) : [path]);
  assert.deepEqual(keys(json(join(src, 'js/text/ru.json'))), keys(json(join(src, 'js/text/en.json'))));
  assert.equal(new Set(LANGUAGES.map(({ search }) => search)).size, LANGUAGES.length);
});
