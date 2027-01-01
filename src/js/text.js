// Texts the scripts show, in the language of the page. English comes with the page, so there is always
// something to show; every other language is a small file of its own.
import english from './text/en.json';
import { LANGUAGES, languageOfPath } from './languages.js';

const files = import.meta.glob(['./text/*.json', '!./text/en.json'], { import: 'default' });

const { lang } = document.documentElement;
export const pageLanguage = LANGUAGES.find(({ tag }) => tag === lang)?.code || languageOfPath(window.location.pathname);

export function loadText(code = pageLanguage) {
  const load = files[`./text/${code}.json`];
  return load ? load().catch(() => english) : Promise.resolve(english);
}

// fill('{n} days', { n: 3 }) -> "3 days"
export const fill = (template, values) => template.replace(/\{(\w+)\}/g, (_, name) => values[name]);

// Chooses the right form for the number: 1 day, 2 days; 1 день, 2 дня, 5 дней
export const plural = (forms, n) => fill(forms[new Intl.PluralRules(lang).select(n)] || forms.other, { n });
