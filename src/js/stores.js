// Links to the two stores. Every link carries the name of the page it was opened from, so App Store
// Connect and Play Console can show which page led to an install. The tag says nothing about the visitor.

import { languageOfPath } from './languages.js';

const APPLE_APP_ID = '6738126809';
const PLAY_APP_ID = 'com.xxdsv.GrowingTogether';

// The number after "pt=" in a link from App Store Connect > Analytics > Campaigns.
// Apple asks for it together with the campaign name; until it is filled in, links work but may not be counted.
const APPLE_PROVIDER_ID = '';

// Apple allows 30 characters in a campaign name
const APPLE_NAME_LIMIT = 30;

// "/ru/blog/tummy-time-guide.html" -> "web_ru_tummy-time-guide", "/" -> "web_home"
export function campaignName(path) {
  const parts = path
    .replace(/(index)?\.html$/, '')
    .split('/')
    .filter(Boolean);
  const language = languageOfPath(path);
  if (language !== 'en') parts.shift();
  return `web_${language === 'en' ? '' : `${language}_`}${parts.pop() || 'home'}`;
}

export function shortName(campaign) {
  if (campaign.length <= APPLE_NAME_LIMIT) return campaign;
  const cut = campaign.slice(0, APPLE_NAME_LIMIT + 1);
  return cut.slice(0, cut.lastIndexOf('-'));
}

export function storeUrl(platform, campaign, location) {
  if (platform === 'ios') {
    const query = new URLSearchParams({ ct: shortName(campaign), mt: '8' });
    if (APPLE_PROVIDER_ID) query.set('pt', APPLE_PROVIDER_ID);
    return `https://apps.apple.com/app/apple-store/id${APPLE_APP_ID}?${query}`;
  }
  const referrer = new URLSearchParams({
    utm_source: 'magerly.com',
    utm_medium: 'website',
    utm_campaign: campaign,
  });
  if (location) referrer.set('utm_content', location);
  return `https://play.google.com/store/apps/details?${new URLSearchParams({ id: PLAY_APP_ID, referrer })}`;
}
