// Checks that every page has its own campaign name in both stores: npm run check:tags
import { readdirSync } from 'fs';
import { join, sep } from 'path';
import { campaignName, shortName, storeUrl } from '../src/js/stores.js';

const src = join(import.meta.dirname, '..', 'src');
const pages = readdirSync(src, { recursive: true }).filter((file) => file.endsWith('.html'));
const seen = new Map();
let failed = false;

for (const page of pages) {
  const campaign = campaignName(`/${page.split(sep).join('/')}`);
  const short = shortName(campaign);
  if (short.length > 30 || !storeUrl('ios', campaign).includes('ct=web_')) {
    console.error(`Bad campaign name for ${page}: ${short}`);
    failed = true;
  }
  if (seen.has(short)) {
    console.error(`${page} and ${seen.get(short)} have the same campaign name: ${short}`);
    failed = true;
  }
  seen.set(short, page);
}
if (failed) process.exit(1);
console.log(`${pages.length} pages, each with its own campaign name.`);
