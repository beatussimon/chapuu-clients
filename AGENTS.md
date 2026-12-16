# Chapuu agent instructions

## Release rules

- Read the project Instructions.md and the backend deploy/README.md. Work on local master in each repository. Keep source, migrations and lockfiles together. Commit reviewed changes separately in the repository that owns them.
- Protect production data and credentials. Never print secrets, embed passphrases, stage runtime files, overwrite server changes, wipe volumes or run destructive seeds. Use verified backups and only additive migrations unless explicitly authorized. Leave secret rotation to the owner.
- Run Django tests and migration checks, web tests and the full client workspace build. Build Linux amd64 images exclusively on the local workstation. Use the backend release driver for both projects. Never build on production or publish application images to a registry.
- Push the exact tested master commits to GitHub and verify both tips before the server pulls through its existing pull.sh. Never rsync, scp, stream source or scripts, or edit production source. The only transfer exception is the compressed bundle of locally built Docker images. Verify checksums, labels and commit IDs. Stop on drift or a failed check.
- Require non-interactive SSH with a verified host key and an authorized agent. Check both working trees including untracked files before pulling. Verify Linux amd64 image labels locally and again before activation. Never log request query strings or raw exception text.
- Production Compose uses preloaded images with --no-build and --pull never. The backend entrypoint alone applies migrations. Keep background workers behind backend readiness. Verify HTTPS, order flow, protected receipt access, jobs and WebSockets. Keep recovery records private.
- Test at least 100 simultaneous order submissions (three bursts, p95 within six seconds and p99 below ten seconds, plus a 30-minute sustained trial) through an isolated TLS proxy in isolated staging with PostgreSQL, Redis, realistic receipts and stock reconciliation. Unit tests and synthetic queue timings cannot establish capacity. Never generate load on production.

- Revalidate menu data on each read, including bulk writes. Keep checkout prices, stock, payment destinations and order decisions authoritative in the database. Test sellout, restock and price changes with a warm cache.

## Receipt uploads and release
Use ReceiptField for checkout, reservation deposits and seller billing. Native checkout uses the same sizing plan. Submit only the processed preview. Keep amounts, dates and references visible. Prefer 100–200 KB, accept smaller files and never send more than 300,000 bytes. Preserve existing receipts.
Run the sibling backend's deploy/README.md steps from local Ubuntu. The mobile export verifies the bundles. Native modules require an updated iOS/Android binary distributed separately. Do not use an over-the-air JS update to introduce native modules.

## Native customer screen review

Before changing a customer screen, run the corresponding local web flow at phone width and inspect its components and API responses. Check every way into the flow, including links from other screens. Record the controls, labels, feedback, motion, haptics, permissions, loading, empty, retry and completion states. Explain intentional differences. Compare the resulting native previews with the web flow and show screenshots as you work. Include compact layouts, both color schemes, localized labels, keyboard navigation, screen readers and reduced motion. Identify what still needs a device check.

For reviews, inspect CustomerReviews, ReviewStars, ReviewProduct, CustomerOrders and OrderTracker. Verify product and store scopes, unrated products, all five expressions, switching items, cancellation, public name preview and one review per purchased item. Keep shared artwork in packages/shared/reviewReactions.ts and run the journey preview described in apps/mobile/README.md.

## Customer web and app continuity

- On the website keep Language immediately below Dark mode in the mobile You or More drawer. Keep the guest welcome header clear. Use the shared LanguagePicker in account settings and the compact version on sign-in, registration and the desktop guest header. Keep the selected value, checkmark, flag artwork, keyboard focus and Escape behavior in both themes.
- English, Kiswahili and Simplified Chinese use the bundled shared dictionaries. Preserve device language detection and the saved choice. Never send text to an external translation service. Keep native select fallbacks for older browsers and forced colors.
- With Playwright and Chromium available, run `node scripts/test-language.cjs` from this repository against local Vite and Django. Repeat with `node scripts/test-language.cjs https://chapuu.com` after a release that changes the menus. The test covers guest flows only. Check signed-in profile controls separately with local fixtures.
- The native customer app is in apps/mobile. Read its README and compare the corresponding web screens first. Keep native navigation, automatic location with permission recovery, required preferences, a separate cart per device and per-order consent for sharing allergies. Account cart sync is deferred.
- Production Android uses com.chapuu.customer, ARM64, and HTTPS. Keep loopback configuration confined to previews. Preserve the original signing identity privately outside Git and increase versionCode for updates. Verify the APK and its actual endpoints before sharing. Web releases do not update installed apps. Track physical-device testing and background notifications separately.
