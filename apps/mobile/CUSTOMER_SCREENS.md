# Chapuu customer screen review

14 December 2026 · Local development only

This checklist maps the customer routes in `apps/web/src/App.jsx` to the Expo customer app. Use the website as the baseline and check the transitions as well as the individual pages. The screenshots come from React Native components rendered in the test browser with local catalog photos, simulated permissions and sample API responses. They do not establish production parity or device performance.

## Screen map

| Website or entry point | Customer app | What to compare |
|---|---|---|
| First visit | Welcome and Area | Animated bag with Chapuu lettering, system language, manual language override, sign-in and Explore. Automatic location, Settings guidance and retry. No skip or manual area entry. |
| First location fix | PreferencesGate and Survey | Required distance, catalog food and drink choices, diet and optional allergies. Verify the survey stays complete on restart. |
| /login | Sign in and account recovery | Returning customer, invalid credentials, support email draft and return to login. Work accounts get a separate dashboard handoff. |
| /register | Sign in, details and credentials | Autofill, validation, read agreement, acceptance, customer account creation. |
| /terms | Agreement in registration and You | Same legal text as the source. English agreement text still needs approved translations. |
| /signed-out | Signed-out state | Check that private information disappears, a second user cannot inherit a cart and a guest can explore. |
| / | Home | Chapuu tab mark, account photo or initial, guest icon, bottom Search, square images, product count per section, loading and empty states, active order shortcut. |
| /collections/:collection and /stores | Discovery and Browse | All items, restaurant and shop lists, categories, quick add and paging. |
| /search | Search and Filters | Search products and places. Check radius, category, store type, budget, time, rating, diet and sort individually and in combination. Clear filters. |
| /favorites | Saved | Saved products and stores, quick actions and the account count. |
| /menu and /@handle | Storefront | Menu search, categories, info, hours, map, phone, reservation, full-screen photos and reviews. Preserve search on return. |
| /products/:id | Item sheet | Options, quantity tiers, timed discount, stock, favorite, directions, related items and product reviews. Keep the price and cart controls visible. |
| /scan | Scanner | Store, product, reservation, table and review codes. Only known origins. Validate the table with the store before setting the session. |
| /reserve | Reservations | Time and party, hold and payment, confirmed visits, change and cancellation paths, empty and populated list, pre-order or exit. Match the EAT arrival label across screens. |
| /cart | Bag | Require customer sign-in. Keep per-account local carts separate from the website. Reprice quantity changes and repeat orders using current product data. |
| /checkout | Review order | Takeaway, table, delivery, schedule, reservation and deposit separation. Verify per-order allergy consent is initially off, receipt attachment, payment reference, stock and amount in TZS. |
| /order/confirmation/:id | Confirmation | Order reference and amount, pending payment wording, SMS preview, copy, track and continue browsing. Keep private fields out of messages. |
| /orders | Orders | Active and past orders, progress, refresh, booking shortcut, reorder and empty states. |
| /order/track/:id and /order/details/:id | OrderCenter | Stage changes, totals, contact, permitted order actions, review choice and all five rating reactions. Only show the delivery PIN to the authorized customer. |
| /verify/order/:id | Protected order lookup | An in-app scan opens the customer's order details. Staff verification actions remain outside this customer app. |
| /orders/:orderId/receipt | Print and share | On completed orders, check the printable document and share text. Keep the private PIN, allergy note, payment message and customer contact information out. |
| /profile | You | Photo and edit, public review name, points, counts, orders, bookings, favorites, alerts, preferences, language, currency, appearance, help, terms and sign out. |
| /faq | Help and support | Five expandable questions and configured contact methods. Recovery and support use the same email configuration. |

Seller, business, staff, admin, POS, TV and driver screens are separate surfaces. Merchant contracts and seller application management are outside the customer app.

## Repeatable local checks

From the repository root, run `npm run check -w @chapuu/mobile`, `npm run test -w @chapuu/mobile` and `npm run build`. Use the Playwright setup in the mobile README. From apps/mobile, run each preview against an output directory with synthetic data.

- `node tests/preview.cjs "$OUT"` covers entry, location failures, recovery, registration and cart quantities.
- `node tests/preview.cjs "$OUT" --home` covers discovery, language, compact widths, guest and fallback tabs, quick add and favorites.
- `node tests/preview.cjs "$OUT" --home --preferences` covers the preference survey, allergy consent, confirmation, message preview and tracker.
- `node tests/preview.cjs "$OUT" --home --journey` covers signed-in navigation, filters, store and item details, gallery, reviews, table scan, cart, pricing, repeat order, receipt document, booking and pre-order, help, currency and appearance.

These scripts cover selected paths through the screen map. A screen appearing in the table does not imply every backend response, permission or destructive action was exercised. Delivery, dine-in and scheduling images in the gallery are earlier isolated previews.

## Before a phone release

- Use a fresh Android development build with the new clipboard and print modules. Verify gestures, Back, screen reader labels, keyboard, dynamic text and smoothness on a 3–4 GB phone. Repeat on iOS with a signed build.
- Verify real GPS recovery, camera scanning, photo upload and replacement, receipt legibility and compression, print dialog, SMS, clipboard, phone and map handoff. Use an isolated backend with test accounts for account switching, expired sessions, stock conflicts and reservation changes.
- In-app order alerts depend on foreground updates. Remote push, lock-screen progress and public OS link associations remain separate work. No background polling was added.
- Resolve the different loyalty descriptions in the web FAQ, web profile and backend before advertising a redemption amount or earning rate. This app displays the account balance without promising a reward.
- No live order, SMS, payment, deployment or signing is part of the browser checks.
