// On a computer the app cannot be installed, so visitors scan a code with their phone.
// The code is drawn here in the browser; no outside service is asked for it.
import { renderSVG } from 'uqr';
import { storeUrl } from './stores.js';

const TEXT = {
  en: {
    title: 'Get Magerly on your phone',
    scan: "Point your phone's camera at the code. It opens the right store for iPhone or Android.",
    hero: "Scan with your phone's camera to get the app",
    code: 'QR code that opens Magerly in the App Store or Google Play',
    or: 'Or open the store page here:',
    close: 'Close',
    page: '/app.html',
  },
  ru: {
    title: 'Установите Magerly на телефон',
    scan: 'Наведите камеру телефона на код. Откроется нужный магазин: для iPhone или для Android.',
    hero: 'Наведите камеру телефона, чтобы установить приложение',
    code: 'QR-код, который открывает Magerly в App Store или Google Play',
    or: 'Или откройте страницу магазина здесь:',
    close: 'Закрыть',
    page: '/ru/app.html',
  },
};
const text = document.documentElement.lang === 'ru' ? TEXT.ru : TEXT.en;

// The page behind the code sends the phone to its own store, with the name of this page in the link
function qrCode(campaign, className) {
  const svg = renderSVG(`https://magerly.com${text.page}?from=${campaign}`, { border: 2 });
  return `<div class="${className} flex-shrink-0 rounded-lg overflow-hidden bg-white" role="img" aria-label="${text.code}">${svg}</div>`;
}

export function showHeroCode(campaign) {
  const place = document.getElementById('hero-qr');
  if (!place) return;
  place.innerHTML = `${qrCode(campaign, 'w-28 h-28')}<p class="text-sm font-semibold max-w-[11rem]">${text.hero}</p>`;
  place.classList.replace('hidden', 'flex');
}

let dialog;
export function openAppDialog(campaign, location, onStoreClick) {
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
    ${qrCode(campaign, 'w-52 h-52 mx-auto mb-4')}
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
