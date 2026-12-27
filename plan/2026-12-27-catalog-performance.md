# Catalog performance plan, 2026-12-27

Scope: native shopping screens in feat/next-play-update. Keep the existing app identity, Expo and release settings, routes, prices, checkout, payment and WebView behavior. Leave wishlist code unchanged.

1. Reuse expo-image for remote catalog, cart, detail and banner images. Cache by the original URI, downscale for the rendered area where supported, show a placeholder and recover with local artwork. Preserve local sources and signed URLs. Test source changes, errors and Android bundling. Commit separately.
2. Virtualize Home sections and horizontal product rows. Keep header, category links, banner paging, tap targets and layout. Bound initial work, memoize cards and coordinate refresh through active queries. Test rendering, refresh and navigation. Commit separately.
3. Verify the catalog API contracts. Add incremental fetching for paged stock endpoints, a shared category cache and deduplicated page requests. Preserve legacy unpaged responses, filters, order and errors. Test paging, stale requests, cache reuse and Android bundling. Commit separately.

Run TypeScript and diff checks for each phase. Use isolated tests with fixtures where no device is available. Confirm app.json and eas.json stay unchanged. Do not submit a release or modify the server.
