// All languages of the site, in the order of the language menu. Used by the pages and by the build.
//   code    folder on the site and name of the translation folder (English has no folder)
//   tag     language of the text, for <html lang>
//   search  language for search engines: the Brazilian pages are offered to everyone who reads Portuguese
export const LANGUAGES = [
  { code: 'en', name: 'English', tag: 'en', search: 'en', locale: 'en_US' },
  { code: 'de', name: 'Deutsch', tag: 'de', search: 'de', locale: 'de_DE' },
  { code: 'es', name: 'Español', tag: 'es', search: 'es', locale: 'es_ES' },
  { code: 'fr', name: 'Français', tag: 'fr', search: 'fr', locale: 'fr_FR' },
  { code: 'pl', name: 'Polski', tag: 'pl', search: 'pl', locale: 'pl_PL' },
  { code: 'pt', name: 'Português (Brasil)', tag: 'pt-BR', search: 'pt', locale: 'pt_BR' },
  { code: 'tr', name: 'Türkçe', tag: 'tr', search: 'tr', locale: 'tr_TR' },
  { code: 'ru', name: 'Русский', tag: 'ru', search: 'ru', locale: 'ru_RU' },
  { code: 'uk', name: 'Українська', tag: 'uk', search: 'uk', locale: 'uk_UA' },
  { code: 'ja', name: '日本語', tag: 'ja', search: 'ja', locale: 'ja_JP' },
  { code: 'ko', name: '한국어', tag: 'ko', search: 'ko', locale: 'ko_KR' },
];

// The language of an address: "/de/blog/" -> "de", "/blog/" -> "en"
export function languageOfPath(path) {
  const first = path.split('/').filter(Boolean)[0];
  return LANGUAGES.some(({ code }) => code === first && code !== 'en') ? first : 'en';
}
