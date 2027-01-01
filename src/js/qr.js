// On a computer the app cannot be installed, so visitors scan a code with their phone.
// The code is drawn here in the browser; no outside service is asked for it.
import { renderSVG } from 'uqr';
import { storeUrl } from './stores.js';
import { loadText, pageLanguage } from './text.js';

const appPage = `${pageLanguage === 'en' ? '' : `/${pageLanguage}`}/app.html`;

// The page behind the code sends the phone to its own store, with the name of this page in the link
function qrCode(campaign, className, label) {
  const svg = renderSVG(`https://magerly.com${appPage}?from=${campaign}`, { border: 2 });
  return `<div class="${className} flex-shrink-0 rounded-lg overflow-hidden bg-white" role="img" aria-label="${label}">${svg}</div>`;
}

export async function showHeroCode(campaign) {
  const { app: text } = await loadText();
  const place = document.getElementById('hero-qr');
  if (!place) return;
  place.innerHTML = `${qrCode(campaign, 'w-28 h-28', text.code)}<p class="text-sm font-semibold max-w-[11rem]">${text.hero}</p>`;
  place.classList.replace('hidden', 'flex');
}

let dialog;
export async function openAppDialog(campaign, location, onStoreClick) {
  const { app: text } = await loadText();
  dialog?.remove();
  dialog = document.createElement('dialog');
  dialog.className = 'app-dialog';
  dialog.setAttribute('aria-labelledby', 'app-dialog-title');
  dialog.innerHTML = `
    <form method="dialog" class="text-right">
      <button class="inline-flex items-center justify-center w-11 h-11 -mt-3 -mr-3 rounded-lg text-gray-600 hover:bg-gray-100" aria-label="${text.close}">
        <svg class="w-6 h-6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 18L18 6M6 6l12 12"/></svg>
      </button>
    </form>
    <h2 id="app-dialog-title" class="text-2xl font-bold mb-2">${text.title}</h2>
    <p class="text-gray-600 mb-4">${text.scan}</p>
    ${qrCode(campaign, 'w-52 h-52 mx-auto mb-4', text.code)}
    <p class="text-sm text-gray-600 mb-3">${text.or}</p>
    <div class="flex gap-3 justify-center">
      <a data-store="ios" class="btn-secondary">App Store</a>
      <a data-store="android" class="btn-secondary">Google Play</a>
    </div>
  `;
  dialog.querySelectorAll('[data-store]').forEach((link) => {
    link.href = storeUrl(link.dataset.store, campaign, location);
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.addEventListener('click', () => onStoreClick(link.dataset.store));
  });
  // A click beside the window closes it
  dialog.addEventListener('click', (event) => {
    if (event.target === dialog) dialog.close();
  });
  document.body.appendChild(dialog);
  dialog.showModal();
}
