# Growth percentile calculator, held back

Do not publish these pages until WHO gives written permission to use its growth tables
(request form: https://www.who.int/about/policies/publishing/copyright).

To put everything back (pages, links, sitemap, CloudFront rule), revert the commit that added this file:

    git revert $(git log --diff-filter=A --format=%h -- drafts/growth-calculator/README.md)

Then run `npm run build`, `deploy.sh update` (so other websites can show the calculator) and `deploy.sh sync`.
