// The page behind the QR code: opens the store of this phone and passes on the name of the page
// where the code was shown. On other devices both buttons stay.
import { campaignName, storeUrl } from './stores.js';
import { detectPlatform } from './platform.js';

const from = new URLSearchParams(window.location.search).get('from') || '';
const campaign = /^[a-z0-9_-]{1,80}$/i.test(from) ? from : campaignName(window.location.pathname);
document.querySelectorAll('[data-store]').forEach((link) => {
  link.href = storeUrl(link.dataset.store, campaign, 'qr');
});

const platform = detectPlatform();
if (platform !== 'desktop') window.location.replace(storeUrl(platform, campaign, 'qr'));
