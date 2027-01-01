# Languages of the site

English and Russian pages are written by hand (`src/`, `src/ru/`). The pages in the other nine languages
are made from the English page and the translations in this folder each time the site is built
(`src/de/`, `src/ja/` and so on; git ignores them, do not edit them).

| Where | What |
|---|---|
| `src/js/languages.js` | The list of languages: folder, name in the menu, codes |
| `i18n/<language>/<page>.json` | Texts of one page: `"English text": "translation"`. `i18n/de/blog/index.json` belongs to `src/blog/index.html` |
| `i18n/<language>/common.json` | Texts that several pages share |
| `src/js/text/<language>.json` | Texts the scripts show: age calculator, cookie question, language menu |
| `i18n/not-found.json` | The "page not found" page |
| `scripts/i18n/` | Makes the pages, the language menu, the `hreflang` links and the sitemap |

`<1>…</1>` in a text stands for a link or bold text of the English page. Keep each one once.

## Everyday work

- **Correct a translation:** change it in the JSON file and build. The English text on the left must stay the same.
- **Change an English text:** the other languages show the new English text until it is translated.
  The build warns about it, and `npm run i18n:missing` lists the texts. `npm test` fails until they are there.
- **Translate one more page:** add its `i18n/<language>/<page>.json`, start with `{}` and fill in what
  `npm run i18n:missing -- <language>` lists. Language menu, `hreflang`, sitemap, article cards and links follow by themselves.
- **Add a language:** add it to `languages.js`, the list in `infrastructure/cloudfront-functions/url-rewrite.js`
  and the template, `.gitignore`, and add the files above.

A page without a translation has no address of its own in that language: links go to the English page and say
"(in English)", and its card is left out of the article list.

## Checks

    npm test                  # texts complete, marks in place, language choice
    npm run build
    npm run check:links       # links, hreflang pairs and sitemap in dist/

## State of the translations

All texts here are drafts made by AI. No native speaker and no pediatrician has checked them yet.
