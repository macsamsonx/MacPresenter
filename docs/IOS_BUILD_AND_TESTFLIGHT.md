# WorshipFlow — macOS / Xcode Build, Signing & TestFlight Guide

This document describes how to compile, simulate, sign, and deploy the native **WorshipFlow** iPadOS application prepared in Phase 2A.

> **Important Honesty Note**: Phase 2A was authored on Windows. While the complete Capacitor 9 Xcode project (`ios/`), Swift/UIKit HDMI & AirPlay engine (`ios/App/App/WorshipFlow/`), `Info.plist`, AppIcon, LaunchScreen, and macOS CI workflow are implemented in the repository, **native Swift compilation, Simulator execution, and physical HDMI hardware verification can only occur on macOS with Xcode and an iPad**.

---

## 1. Platform & Toolchain Requirements

- **Minimum Supported iPadOS Version**: **iPadOS 16.0**
  - Required for `UIWindowSceneSessionRoleExternalDisplayNonInteractive`, Swift Package Manager Capacitor 9 plugins (`CapApp-SPM`), and modern `WKWebView` inline video playback.
- **Target Device Family**: iPad (`TARGETED_DEVICE_FAMILY = 2`, landscape-first orientation).
- **Bundle Identifier**: `app.worshipflow.ipad`
- **Build Machine Requirements**:
  - macOS 14 (Sonoma) or macOS 15 (Sequoia)
  - Xcode 15.4+ or Xcode 16+
  - Node.js 20+ (22 LTS recommended)
  - No CocoaPods installation is required — Capacitor 9 manages all native plugins via **Swift Package Manager (`ios/App/CapApp-SPM/Package.swift`)**.

---

## 2. Local macOS Compilation & Unsigned iPad Simulator Verification

Run these commands on your Mac:

```bash
git clone <your-repo-url>
cd MacPresenter
npm ci
npm run typecheck
npm run lint
npm run test
npm run ios:prepare   # runs `npm run build && cap sync ios`
```

### Command-Line Unsigned Simulator Build Check

```bash
xcodebuild \
  -project ios/App/App.xcodeproj \
  -scheme App \
  -configuration Debug \
  -sdk iphonesimulator \
  -destination 'generic/platform=iOS Simulator' \
  CODE_SIGNING_ALLOWED=NO \
  CODE_SIGNING_REQUIRED=NO \
  build
```

### Interactive Run in Xcode Simulator

1. Open `ios/App/App.xcodeproj` in Xcode (no `.xcworkspace` is needed because Capacitor 9 uses SPM).
2. Wait for Xcode to finish resolving Swift packages (`capacitor-ios`, `CapacitorApp`, `CapacitorFilesystem`, `CapacitorNetwork`, `CapacitorStatusBar`).
3. Select an iPad Simulator target (e.g., **iPad Air 11-inch (M2)** or **iPad Pro 13-inch**).
4. Press **⌘R** to launch WorshipFlow in landscape mode.
5. In the Simulator menu, open **I/O → External Displays → 1920×1080 (1080p)** to verify that `ExternalDisplaySceneDelegate` attaches an independent 16:9 `/output` window while the controller workspace stays on the main iPad window.

---

## 3. Automated macOS CI Workflow

A ready-to-use GitHub Actions workflow is included at:
- `.github/workflows/ios-build.yml`

On every push/PR to `main` (or manual dispatch), it runs on `macos-15` to execute:
1. `npm ci`, `typecheck`, `lint`, `test`, `build`
2. `npx cap sync ios`
3. Unsigned `xcodebuild` targeting `generic/platform=iOS Simulator`

No Apple signing keys or credentials are required or stored in CI.

---

## 4. Signing, Provisioning & Installing the First Beta on a Physical iPad

### Direct USB Install (Free Apple ID or Paid Developer Account)
1. Connect your physical iPad to your Mac via USB-C / Lightning and trust the computer.
2. Open `ios/App/App.xcodeproj` → select the **App** target → **Signing & Capabilities**.
3. Check **Automatically manage signing**, choose your Apple Developer Team, and verify Bundle Identifier (`app.worshipflow.ipad`, or customize if your Apple account requires a unique reverse-DNS identifier).
4. Select your connected iPad as the run destination and press **⌘R**.
5. On the iPad, trust the developer certificate under **Settings → General → VPN & Device Management** (if using a personal team).

### TestFlight Beta Distribution (Apple Developer Program — $99/yr)
1. Create an App ID (`app.worshipflow.ipad`) and an App Store Connect record named **WorshipFlow**.
2. In Xcode, ensure `MARKETING_VERSION` and `CURRENT_PROJECT_VERSION` are incremented cleanly in target **General → Identity**.
3. Select destination **Any iOS Device (arm64)**.
4. Run **Product → Archive**.
5. In the Xcode Organizer window, click **Distribute App → TestFlight & App Store → Upload**.
6. After Apple finishes automated processing (typically 10–20 minutes), add internal worship-team testers in App Store Connect → **TestFlight** and install via the iPad TestFlight app.

---

## 5. Standalone Wireless Architecture & Limitations

| Output Transport | Works Without Windows PC / Wi-Fi? | Independent Audience Surface? | Status in Phase 2A |
| --- | --- | --- | --- |
| **USB-C / Lightning HDMI** | **Yes (100% standalone)** | **Yes** (`UIWindowScene` external display) | Implemented in Swift; requires macOS compile & hardware test |
| **AirPlay Extended Display** | Requires Wi-Fi / Apple TV supporting Extended Desktop | **Yes** (when iPadOS creates a non-mirrored external scene) | Implemented in Swift with honest mirroring detection; requires hardware test |
| **AirPlay Screen Mirroring** | Wi-Fi / Apple TV | **No** (mirrors controller UI) | Explicitly detected & flagged as **Unsupported Mirroring** — never labeled independent |
| **Wireless Browser Receiver (`/output`)** | Requires a companion LAN Socket.IO host in Phase 2A | **Yes** (any browser on LAN) | Fully working via `server/index.ts`; optional companion URL configurable in Output Settings |

### Future Native LAN Server Architecture (Phase 2B Option)
To allow a standalone iPad to stream `/output` directly to remote browser receivers over church Wi-Fi **without** a Windows/Mac Node.js host:
- Embed a lightweight native HTTP + WebSocket server inside a Swift plugin using Apple's `Network.framework` (`NWListener`) or **SwiftNIO**.
- Serve the bundled `public/` static files and push `OutputState` JSON frames over WebSockets directly from the iPad.
- **Key iPadOS platform limitation**: iPadOS suspends background listening sockets shortly after an app moves to the background (`~30s`), so an iPad-hosted LAN sync server only remains reachable while WorshipFlow stays in the foreground (supported by our `ScreenWakePlugin`).

---

## 6. Physical iPad Hardware Verification Checklist

Before declaring HDMI & AirPlay production-ready for Sunday services, verify every item on physical hardware:

- [ ] Launch WorshipFlow in **Airplane Mode (Wi-Fi OFF)** — verify sample Sunday service, slides, backgrounds, and offline media work with zero errors.
- [ ] Connect a **USB-C → HDMI** (or Lightning Digital AV) adapter to a 1080p/4K TV or projector.
- [ ] Verify iPadOS creates an independent external display (confirm controller UI stays on iPad and ONLY 16:9 `/output` appears on the projector).
- [ ] Open **Output Settings** → verify detected display name, resolution (e.g., `1920 × 1080`), and `HDMI` badge.
- [ ] Toggle **Test Pattern** → confirm full 16:9 green & blue safe-area borders appear without unexpected stretching.
- [ ] Send slides live, apply solid colors, built-in backdrops, and **imported local images + MP4 videos** from the iPad Files/Photos picker → verify smooth playback on HDMI.
- [ ] Unplug the HDMI cable mid-presentation → confirm iPad controller stays responsive and reports disconnected state gracefully.
- [ ] Replug the HDMI cable → confirm external display reconnects and restores the current live slide automatically.
- [ ] Test **Blackout**, **Clear Text**, **Clear BG**, **Clear All**, **Disable Output**, and **Restore**.
- [ ] Test **AirPlay Screen Mirroring** → confirm WorshipFlow explicitly warns **"Mirroring (Unsupported)"** rather than labeling it independent output.
- [ ] Background WorshipFlow for 30 seconds, then foreground → confirm live state and Screen Wake Lock recover cleanly.
- [ ] Force-quit and relaunch WorshipFlow → confirm edited slides, playlists, and imported local images/videos persist cleanly.
