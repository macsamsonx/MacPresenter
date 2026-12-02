# WorshipFlow Native iPadOS External Display Integration (Phase 2)

This directory contains the native Swift + UIKit plugin scaffold prepared in Phase 1 for standalone iPadOS HDMI and AirPlay external display output.

> **Important**: Browser environments (Safari/Chrome) cannot create an independent extended-display `UIWindow` on an HDMI adapter or AirPlay screen. Compiling and signing this native iPadOS layer requires macOS with Xcode.

## Architecture Overview

1. **Controller Window (iPad Screen)**: Runs the offline Capacitor-bundled React workspace (`/`).
2. **External Display Window (HDMI / AirPlay)**: `ExternalDisplayManager.swift` attaches a dedicated full-screen `UIWindow` + `WKWebView` loaded with the bundled `/output` route (`worshipflow://localhost/output`) whenever iPadOS connects an external display scene (`UIWindowSceneSessionRoleExternalDisplayNonInteractive`).
3. **Zero-Network State Delivery**: `NativeExternalAdapter` (`src/output/NativeExternalAdapter.ts`) sends serialized `OutputState` JSON directly through `ExternalDisplayPlugin.swift` into the external window via `window.__WORSHIPFLOW_NATIVE_STATE__` — requiring **no Windows PC and no Wi-Fi network**.

## macOS / Xcode Packaging Steps (Phase 2)

1. Build the production web bundle:
   ```bash
   npm install
   npm run build
   ```
2. Install the iOS platform package and scaffold the Xcode project on macOS:
   ```bash
   npm install @capacitor/ios
   npx cap add ios
   npx cap sync ios
   ```
3. Open `ios/App/App.xcworkspace` in Xcode:
   - Add `ExternalDisplayManager.swift` and `ExternalDisplayPlugin.swift` to the `App` target.
   - Add an `ExternalDisplaySceneDelegate` calling `ExternalDisplayManager.shared.attach(to: windowScene)` inside `scene(_:willConnectTo:options:)`.
   - Merge `Info.plist.snippet.xml` into `ios/App/App/Info.plist`.
4. Configure Apple Developer signing (`app.worshipflow.ipad`), target iPadOS 16.0+, and deploy to a physical iPad via USB-C/Lightning to test USB-C HDMI output and AirPlay Extended Display.
5. Archive (`Product → Archive`) for **TestFlight** internal/external worship-team testing and **App Store** distribution.
