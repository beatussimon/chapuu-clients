# Chapuu customer preview

This is the new native customer workspace. It uses the shared client translations. No seller dashboard or WebView is embedded.

## Local development

Use Node 22 in Ubuntu. Run npm ci at the monorepo root. Use npm run check -w @chapuu/mobile to type-check or npm run build -w @chapuu/mobile to export the native bundles. These are local validation steps, not an APK.

Use only an isolated Django test database and sample data. The preview defaults to loopback ports 8000 (API) and 5173 (website) for a phone using adb reverse or a local test harness. A private LAN build can set EXPO_PUBLIC_LOCAL_BACKEND and EXPO_PUBLIC_LOCAL_WEB to local origins before bundling. The preview rejects public hosts. Use only test credentials. Do not send payments or contact external support from test accounts.

## Follow-up after the first release

- [ ] Revisit cross-device cart synchronization. Until then carts stay on each device and are scoped to the signed-in account and store. Do not send cart edits to the server. Favorites and order history remain account data. Before enabling sync, design offline conflict resolution, review account switches and measure server impact.

## Visual checks

Run node tests/preview.cjs /absolute/output/directory from apps/mobile with Playwright and Chromium available to Node. The script renders the screen components in a separate test-only React Native Web harness and exercises sign-up, location denial, cached selections and cart totals with synthetic data. It does not run in the app or create customer accounts. Use an Android emulator or physical device to validate actual layout, navigation, permissions, accessibility and frame times.

The bundled Welcome image is the [grocery market photo on Unsplash](https://images.unsplash.com/photo-1542838132-92c53300491e). The Chapuu logo comes from the web client.
