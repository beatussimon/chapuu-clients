# Chapuu customer preview

This is the new native customer workspace. It uses the shared client translations. No seller dashboard or WebView is embedded.

## Local development

Use Node 22 in Ubuntu. Run npm ci at the monorepo root. Use npm run check -w @chapuu/mobile to type-check or npm run build -w @chapuu/mobile to export the native bundles. These are local validation steps, not an APK.

Use only an isolated Django test database and sample data. The preview defaults to loopback ports 8000 (API) and 5173 (website) for a phone using adb reverse or a local test harness. A private LAN build can set EXPO_PUBLIC_LOCAL_BACKEND and EXPO_PUBLIC_LOCAL_WEB to local origins before bundling. The preview rejects public hosts. Use only test credentials. Do not send payments or contact external support from test accounts.

## Follow-up after the first release

- [ ] Revisit cross-device cart synchronization. Until then carts stay on each device and are scoped to the signed-in account and store. Do not send cart edits to the server. Favorites and order history remain account data. Before enabling sync, design offline conflict resolution, review account switches and measure server impact.

## Visual checks

Run node tests/preview.cjs /absolute/output/directory from apps/mobile with Playwright and Chromium available to Node. The script renders the screen components in a separate test-only React Native Web harness and exercises sign-up, location denial, disabled services, Settings recovery, failed readings and cart totals with synthetic data. It does not run in the app or create customer accounts. Use an Android emulator or physical device to validate actual layout, navigation, permissions, accessibility and frame times.

The welcome illustration uses local vector shapes. The Chapuu logo comes from the web client.

On a new install, Explore and customer sign-in both require automatic location before Home. Test permission denial, blocked access, disabled location services, returning from Settings, an unavailable fix, and Back. Only a successful reading saves the rounded area. The location control on Home requests a fresh reading. No background permission is needed.

## Home preview
From apps/mobile run `node tests/preview.cjs /absolute/output/directory --home` with the same Playwright setup. To include local catalog photos, set CHAPUU_PREVIEW_MEDIA to the backend media directory. The preview only uses the sample product and store filenames in tests/homePreview.cjs. Requests use synthetic data and stay inside the test harness.

Check the three languages, light and dark appearances, square cards, signed-in and guest tabs, open-store and category filters, query cancellation, favorite changes, product options, cart quantities and active orders. On a physical phone check Android Back, scrolling, keyboard resizing and pull to refresh.

## Customer journey

Run `node tests/preview.cjs /absolute/output/directory --home --journey` from apps/mobile to exercise the menu, both review scopes, QR table lookup, volume pricing, editing, order history, product selection, cancellation, all five rating reactions, publication and account controls. The preview checks each face and label. For the survey and per-order allergy consent checks use `--home --preferences`.

Compare with the web review picker in Orders → Past → Rate. From the store, tap the rating and check the menu search is still present after dismissal. From a product, tap the score to jump to that item's feedback. Only fall back to labeled store feedback after a successful empty response.

Use a development build on a phone to check camera access, location, switching to Settings, the keyboard, haptics, motion preferences and photo selection. Alerts in this build require the app to be open and receiving status updates. Remote push and lock-screen progress require separate device testing and configuration.

## Standalone Android release

Use a clean export of the tested client commit. Keep local preview and production builds in separate directories. For production, unset both EXPO_PUBLIC_LOCAL variables, disable dotenv with EXPO_NO_DOTENV=1 and set EXPO_PUBLIC_CHAPUU_TARGET=production for both Expo prebuild and Gradle. Confirm com.chapuu.customer and https://chapuu.com/api/ in the release output. Build for arm64-v8a locally. Never reuse the preview or Android debug signing key. Keep the production keystore and password outside the checkout and increment android.versionCode in app.config.js for subsequent releases. Verify the final signature, manifest, embedded JS bundle and native ABI before distribution. Test the live site first and use a customer account. No USB reverse or Metro server is required for production.
