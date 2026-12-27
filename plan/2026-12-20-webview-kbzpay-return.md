# Embedded storefront KBZPay return

## Scope

The mobile client has the native checkout and the WebView dependency. Add an opt-in storefront entry through `EXPO_PUBLIC_STOREFRONT_URL` for the requested embedded checkout. The existing native entry and native payment result remain available when a storefront URL is unset. Keep the current web checkout and authentication contract. Backend and admin code are outside this change.

## Implementation

1. Load the configured storefront origin in the existing Android and iOS WebView dependency. Accept HTTPS and allow local HTTP testing on a development emulator or device loopback.
2. Have the storefront send its validated KBZPay payment URL to the WebView host. The host validates the source and payment destination, then opens the system browser. Keep the desktop popup and browser payment link behavior.
3. When the app returns to the foreground after launching payment, navigate the embedded storefront to `/kpay-success`. Handle cold and warm payment callbacks from the existing app scheme and the scheme used by the hosted return page. Use the configured storefront origin and let its authenticated checkout recover the stored order ID and read the order status.
4. Validate routing and URL handling with synthetic values. Verify the storefront return and status flow with fixture data. Run the native Expo bundle checks and use an Android emulator if available. Keep live order creation and live payment out of all tests.

## Configuration

Set `EXPO_PUBLIC_STOREFRONT_URL` to the origin hosting the updated `ko-min-frontend`. A new native build is required for the additional callback scheme. The storefront customer signs in within the WebView so checkout and the callback share its session and storage. A payment callback URL only opens the status route. The Order API supplies the status.

For emulator testing, use `adb reverse` to expose the local fixture on the emulator's loopback address. Launch a development build with that loopback origin as `EXPO_PUBLIC_STOREFRONT_URL`. The production build accepts HTTPS origins.

## Verification

- The mocked native host opened the signed payment URL, navigated on foreground return, and selected `/kpay-success` on a cold callback. Both callback schemes passed, and the Android prebuild manifest registered both schemes.
- The built web fixture stored the order ID before handing off, used the same ID after return, and deducted cart quantity once. The fixture intercepted every order and status request locally.
- Android and iOS Expo bundle exports and the frontend lint and production build passed. The native project-wide typecheck reports the existing invalid API import in `services/user/requestPhoneChangeOTP.ts`.
