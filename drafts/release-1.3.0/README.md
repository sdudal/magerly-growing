# Site content for Magerly 1.3.0

Not published: the build only reads `src/` and `public/`.

| File | What it is |
|---|---|
| `src/whats-new.html`, `src/ru/whats-new.html` | New "What's new" page |
| `home-cards.en.html`, `home-cards.ru.html` | Three feature cards for the home page |
| `src/assets/images/release-1.3.0/` | Two screenshots in each language, from the web version with sample data |
| `src/assets/images/app-hero-*.webp` | New home screen for the phone at the top of the home page. The script swaps it in |

## Before release

1. Replace the four screenshots with captures from a real phone.
2. Test on a real iPhone and Android phone that sleep sounds continue when the phone is locked. If they do not, remove that line from both pages.
3. Check that turning off cloud backup deletes the cloud copy. This depends on the Firestore rules.
4. Fill in the blanks in the privacy policy and terms, and publish them **before** the app update.
5. Have a native speaker read the Russian page.

## When 1.3.0 is live in both stores

1. Run `node scripts/publish-1.3.0.mjs YYYY-MM-DD` with the release date. It adds the pages, the home page cards, a footer link and the sitemap entries.
2. Replace the five screenshots in the home page carousel (`src/assets/images/app-screenshot-1-en.webp` to `5-ru.webp`, 600 x 1304). They still show the 1.2.0 design.
3. Run `npm run build`, check the site, then commit and deploy.
4. Delete this folder and the script.
