// Remembers the language chosen in the menu, and tells visitors once if the page also exists in the
// first language of their browser. Nothing here redirects: that happens only for the address "/",
// in infrastructure/cloudfront-functions/url-rewrite.js, which reads the cookie.
import { LANGUAGES } from './languages.js';
import { loadText, pageLanguage } from './text.js';

const COOKIE = 'magerly_lang';
const HINT_CLOSED = 'magerly_language_hint';

const savedLanguage = () => document.cookie.match(new RegExp(`(?:^|; )${COOKIE}=(\\w+)`))?.[1];

function saveLanguage(code) {
  const secure = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${COOKIE}=${code}; Path=/; Max-Age=31536000; SameSite=Lax${secure}`;
}

// The first language of the browser that the site has: ["de-AT", "en"] -> "de"
export function preferredLanguage(languages) {
  const codes = languages.map((language) => language.toLowerCase().split('-')[0]);
  return codes.find((code) => LANGUAGES.some((language) => language.code === code));
}

function hintIsClosed() {
  try {
    return Boolean(localStorage.getItem(HINT_CLOSED));
  } catch {
    return false;
  }
}

async function showHint() {
  if (savedLanguage() || hintIsClosed()) return;
  const code = preferredLanguage(navigator.languages || []);
  if (!code || code === pageLanguage) return;
  const { search, tag } = LANGUAGES.find((language) => language.code === code);
  const page = document.querySelector(`link[rel="alternate"][hreflang="${search}"]`);
  const main = document.querySelector('main');
  if (!page || !main) return;

  const { hint } = await loadText(code);
  const box = document.createElement('aside');
  box.id = 'language-hint';
  box.lang = tag;
  box.setAttribute('aria-label', hint.text);
  // Below the fixed header, where the page itself does not leave room for it
  const needsRoom = document.querySelector('header > nav.fixed') && !main.classList.contains('pt-20');
  box.className = `${needsRoom ? 'mt-20' : ''} print:hidden`;
  box.innerHTML = `
    <div class="max-w-3xl mx-auto px-4 py-2 flex items-center justify-between gap-3 text-sm text-gray-700">
      <p>${hint.text} <a class="inline-block py-2 text-primary-700 font-semibold underline underline-offset-4">${hint.open}</a></p>
      <button type="button" class="flex-shrink-0 inline-flex items-center justify-center w-11 h-11 rounded-lg hover:bg-gray-100" aria-label="${hint.close}">
        <svg class="w-5 h-5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 18L18 6M6 6l12 12"/></svg>
      </button>
    </div>`;
  const link = box.querySelector('a');
  link.href = new URL(page.href).pathname;
  link.hreflang = tag;
  link.addEventListener('click', () => saveLanguage(code));
  box.querySelector('button').addEventListener('click', () => {
    try {
      localStorage.setItem(HINT_CLOSED, 'closed');
    } catch {
      // Storage is blocked: the hint may come back on the next page
    }
    box.remove();
    main.setAttribute('tabindex', '-1');
    main.focus({ preventScroll: true });
  });
  main.prepend(box);
}

export function initLanguageChoice() {
  ['click', 'auxclick'].forEach((type) =>
    document.addEventListener(type, (event) => {
      const choice = event.target.closest?.('a[data-language]');
      if (choice) saveLanguage(choice.dataset.language);
    })
  );
  return showHint();
}
