# Lighthouse findings and correction

## What the screenshots show

- The SEO score of 60 comes from `x-robots-tag: noindex` on a Vercel preview URL. Vercel intentionally keeps preview deployments out of search results. The production domain should be used for the SEO audit; do not remove this protection from previews.
- The render-blocking font request was caused by loading Google Fonts through CSS `@import`. That made the font stylesheet wait for the app stylesheet to load.
- The API 400/500 errors are separate backend configuration problems. `DJANGO_ALLOWED_HOSTS` must include the host being tested, and production needs a configured, migrated cloud database. Running migrations against local SQLite does not migrate Vercel's database.

## Correction made

Moved the Google Fonts stylesheet from `styles.css` into `index.html` and added preconnect hints for Google's font hosts. This lets the browser begin the font requests earlier and removes the CSS import chain.

## Verify

Run `npm run build` from the FoodBridge project root. Compare Lighthouse runs on the production URL under the same device and throttling settings; preview SEO scores are expected to be lower.
