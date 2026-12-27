# Android Play update, 2026-12-27

1. Preserve the full pre-change working tree, including uncommitted work, Git history, local configuration and dependencies. Verify archive entries before changing the project.
2. Point the mobile client to the existing Expo project @aungaungoogame/KominDIY-Store and Android package com.diykomin.store. Preserve both payment URL schemes, existing app behavior and the iOS identifier.
3. Use local version 1.0.1 (10) after Play version 1.0.0 (9). Build a store AAB with the existing remote keystore and no build-time version increment. Exclude the incomplete native Android directory from EAS uploads and check the regenerated native project in isolation.
4. Check production configuration, TypeScript, clean dependency installation and Android export. Correct the pre-existing default API import error blocking the type check. Check EAS project access without changing credentials, triggering a paid build or submitting to Google Play.
5. Verify the generated application ID, version, target SDK, payment schemes and singleTask launch mode. Report any remaining build or authorization requirements.
6. Address the three Expo Doctor findings from the initial validation. Encode the existing launcher icon as PNG without changing its artwork, declare expo-asset directly for expo-audio and match the versions recommended for SDK 54. Verify the lockfile using a fresh install, then recheck Android generation and export.
7. Declare the SDK 54 Babel preset required by babel.config.js directly so Metro resolves it after dependency alignment. Repeat the production Android export.
