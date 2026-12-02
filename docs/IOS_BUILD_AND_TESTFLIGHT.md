# WorshipFlow — Native iPadOS Build, Validation, Signing & TestFlight Guide

This document defines the exact toolchain, macOS CI workflow, TestFlight signing steps, and physical iPad hardware validation plan for **WorshipFlow** (`app.worshipflow.ipad`).

---

## 1. Verified Official Toolchain Requirements (Capacitor 9)

Audited directly against `node_modules/@capacitor/*` and official Capacitor 9 / GitHub Actions runner specifications:

| Component | Required Version | Verified Project Status |
| --- | --- | --- |
| **Node.js** | **Node.js 24+** (`>=24.0.0` in `@capacitor/cli@9.0.0`) | Local Windows dev: `v26.14.0`; CI workflow pinned to `node-version: 24` |
| **Capacitor Core / CLI / iOS** | **9.0.0** (source-first Swift Package Manager) | `@capacitor/core@9.0.0`, `@capacitor/cli@9.0.0`, `@capacitor/ios@9.0.0` |
| **Official Capacitor 9 Plugins** | **9.0.x** | `@capacitor/app@9.0.2`, `@capacitor/filesystem@9.0.0`, `@capacitor/network@9.0.2`, `@capacitor/status-bar@9.0.2` |
| **Xcode** | **Xcode 27.0+** (Capacitor 9 official minimum) | CI workflow targets `runs-on: xcode-27` (Apple Silicon macOS 27 + Xcode 27) |
| **Swift Package Manager** | **Swift Tools 6.0** (`@capacitor/ios`), **5.9** (plugins) | `ios/App/CapApp-SPM/Package.swift` generated via `npx cap sync ios`; zero CocoaPods |
| **Minimum iPadOS Target** | **iPadOS 16.0** | `IPHONEOS_DEPLOYMENT_TARGET = 16.0`, `TARGETED_DEVICE_FAMILY = 2` (iPad) |

> **Why `macos-15` was replaced**: GitHub Actions `macos-15` ships with Xcode 16.4 and Node 22, which does not meet Capacitor 9's Xcode 27.0+ and Node 24+ requirements. `.github/workflows/ios-build.yml` now uses `runs-on: xcode-27` (GA Apple Silicon runner) with `node-version: 24`.

---

## 2. Unsigned Simulator Build vs. Signed Installable iPad Application

Understanding this distinction is essential before installing WorshipFlow on a physical iPad:

| Characteristic | Unsigned Simulator Build (`.app` via CI) | Signed Device Build / TestFlight (`.ipa`) |
| --- | --- | --- |
| **Target SDK** | `iphonesimulator` (runs inside macOS iOS Simulator) | `iphoneos` (`arm64` physical iPad silicon) |
| **Code Signature & Provisioning** | None (`CODE_SIGNING_ALLOWED=NO`) | Signed with Apple Developer Certificate + Provisioning Profile |
| **Installable on Physical iPad?** | **No** — iPadOS refuses unsigned or simulator binaries | **Yes** (direct Xcode USB install, Ad Hoc, TestFlight, or App Store) |
| **Apple Developer Account Needed?** | **No** | Free Apple ID (7-day personal USB dev builds) or paid Apple Developer Program (\$99/yr for TestFlight & App Store) |
| **What It Proves** | Proves Swift 6/Capacitor 9 API compatibility, SPM dependency resolution, `Info.plist`/resource bundling, and simulator boot | Proves full on-device execution, real USB-C/Lightning HDMI output, AirPlay behavior, and church production reliability |

---

## 3. Running macOS Compilation & Simulator Validation

### Option A — Automated GitHub Actions CI (`xcode-27`)
Once a private GitHub repository is approved and pushed, `.github/workflows/ios-build.yml` automatically:
1. Audits `sw_vers`, `xcodebuild -version`, `swift --version`, `node -v`.
2. Runs `npm ci`, `npm run typecheck`, `npm run lint`, `npm run test`, `npm run build`, and `npx cap sync ios`.
3. Resolves Swift Package Manager dependencies (`xcodebuild -resolvePackageDependencies`).
4. Compiles the unsigned iPadOS simulator app (`xcodebuild -scheme App -sdk iphonesimulator CODE_SIGNING_ALLOWED=NO build`).
5. Runs a headless iPad Simulator boot/install/launch smoke test (if an iPad runtime is installed on the runner) and captures a launch screenshot.
6. Uploads `ios-build-logs-*` (always, even on failure) and `worshipflow-ipad-simulator-unsigned-*` artifacts.

> **GitHub Billing Note**: On **private** repositories, `xcode-27` consumes macOS runner minutes (subject to your plan's included minutes, then standard macOS per-minute rates, typically ~\$0.062/min).

### Option B — Local Mac with Xcode 27+
```bash
npm ci
npm run ios:prepare    # runs `npm run build && cap sync ios`
open ios/App/App.xcodeproj
```
1. Wait for Xcode to resolve `CapApp-SPM` local Swift packages.
2. Select an **iPad Simulator** (e.g., iPad Air or iPad Pro in landscape) and press **⌘R**.
3. Verify startup, offline loading (`worshipflow://localhost`), slide editing/playback, Blackout/Restore, Dexie persistence across simulator relaunch, and local file import.
4. Simulate an external display via **Simulator → I/O → External Displays → 1920×1080 (1080p)** to verify `ExternalDisplaySceneDelegate` attaches an independent `/output` window.

### Validation Boundaries (Simulator vs. Interactive Mac vs. Physical iPad)

| Check | Automated Headless CI | Interactive Mac Simulator | Physical iPad Hardware |
| --- | :---: | :---: | :---: |
| Swift compilation & SPM resolution | Yes | Yes | Yes |
| Bundle resources, AppIcon, `PrivacyInfo.xcprivacy` | Yes | Yes | Yes |
| App launch without immediate crash | Smoke test (if runtime present) | Yes | Yes |
| Touch ergonomics, Edit Mode, Blackout, Dexie restart | Web Vitest + Chromium | Yes | Yes |
| Simulated `UIWindowScene` external display attach | Not interactive | Yes (`I/O → External Displays`) | Yes |
| Real USB-C/Lightning HDMI EDID, 1080p/4K, cable pull | **No** | **No** | **Required** |
| Real AirPlay Extended vs. AirPlay Mirroring routes | **No** | **No** | **Required** |
| Real `isIdleTimerDisabled` screen wake lock | **No** | **No** | **Required** |

---

## 4. TestFlight & App Store Connect Readiness Audit

The following App Store / TestFlight prerequisites are configured directly in the repository:

- **App Display Name**: `WorshipFlow` (`CFBundleDisplayName` in `ios/App/App/Info.plist`)
- **Bundle Identifier**: `app.worshipflow.ipad` (`PRODUCT_BUNDLE_IDENTIFIER` in `project.pbxproj`)
- **Version / Build Number**: `MARKETING_VERSION = 0.2.0`, `CURRENT_PROJECT_VERSION = 1`
- **Device Family & Orientations**: `TARGETED_DEVICE_FAMILY = 2` (iPad), landscape-first (`UIInterfaceOrientationLandscapeLeft`, `UIInterfaceOrientationLandscapeRight`)
- **App Icon**: Opaque 24-bit RGB `1024 × 1024` PNG (`AppIcon-512@2x.png`) with zero alpha transparency
- **Privacy Manifest**: `ios/App/App/PrivacyInfo.xcprivacy` bundled in target Resources (`NSPrivacyTracking = false`, `NSPrivacyCollectedDataTypes = []`, required-reason API declarations `CA92.1` for `UserDefaults` and `C617.1` for app-container `FileTimestamp`)
- **Permission & Compliance Keys (`Info.plist`)**:
  - `NSLocalNetworkUsageDescription`: Explains optional local Wi-Fi audience display sync
  - `ITSAppUsesNonExemptEncryption = false`: Standard HTTPS/local-network declaration for streamlined TestFlight export compliance
  - `UIFileSharingEnabled = true` & `LSSupportsOpeningDocumentsInPlace = true`: Native Files app support (Note: standard `<input type="file">` uses iPadOS PHPicker/Document Picker and does not require `NSPhotoLibraryUsageDescription`)

### Steps for an Authorized Apple Developer Program Account Holder
1. Enroll in the **Apple Developer Program** (or sign in with an existing eligible Organization/Individual account).
2. In **Apple Developer Portal → Identifiers**, register Bundle ID `app.worshipflow.ipad` (or update `PRODUCT_BUNDLE_IDENTIFIER` in Xcode if customizing for your church/organization).
3. In **App Store Connect → My Apps → + New App**, create an iOS/iPadOS app record named **WorshipFlow** bound to that Bundle ID.
4. On a Mac with Xcode 27+, open `ios/App/App.xcodeproj` → Target **App** → **Signing & Capabilities**:
   - Enable **Automatically manage signing** and select your Apple Team.
   - Confirm **Bundle Identifier**, **Version (`0.2.0`)**, and increment **Build** for each upload.
5. Select destination **Any iOS Device (arm64)** and choose **Product → Archive**.
6. In **Xcode Organizer**, click **Distribute App → TestFlight & App Store → Upload**.
7. Wait for App Store Connect processing, complete any first-build App Privacy answers ("Data Not Collected"), and invite worship-team testers under **TestFlight → Internal Testing**.
8. Testers install Apple's **TestFlight** app on their iPads and tap **Install** for WorshipFlow.

> **Security Rule**: Never commit Apple passwords, `.p12` certificates, `.mobileprovision` profiles, or App Store Connect `.p8` API keys to Git (all explicitly blocked in `.gitignore`).

---

## 5. Physical iPad Testing Plan (Required Before Production Sunday Use)

Perform every item below on a real iPad after installing via signed Xcode USB build or TestFlight:

1. **Installation & First Launch**: Install app, verify WorshipFlow icon on Home Screen, confirm dark `#101216` launch screen opens directly into landscape workspace with zero white flash.
2. **Offline Operation (Windows PC Off)**: Turn Windows PC completely off and enable **Airplane Mode (Wi-Fi OFF)** on iPad. Launch WorshipFlow and verify all 7 sample Sunday service items, Song Library, Bible Library, Templates, and Media Bin work smoothly with zero network errors.
3. **Independent HDMI Projector Output**: Connect a USB-C → HDMI (or Lightning Digital AV) adapter to a 1080p/4K display or sanctuary projector. Verify:
   - The iPad keeps the full controller console.
   - The projector displays **ONLY** the 16:9 `/output` presentation canvas — **zero** controller buttons, toolbars, or sidebars ever appear on the audience screen.
   - **Output Settings** shows the HDMI display with accurate resolution and green `HDMI` badge.
   - **Test Pattern** displays full 16:9 alignment borders cleanly without clipping.
4. **HDMI Disconnection & Reconnection**: Unplug the HDMI adapter mid-song. Verify the iPad stays responsive, updates Output Settings to disconnected, and upon replugging automatically reconnects and restores the current live slide.
5. **AirPlay Output vs. Screen Mirroring**:
   - Test **AirPlay Screen Mirroring** to an Apple TV/display: confirm WorshipFlow explicitly flags **`Mirroring (Unsupported)`** and warns that mirroring is **NOT** independent audience output.
   - On supported hardware/Apple TV configured for AirPlay Extended Desktop, confirm independent audience routing displays the `AirPlay Extended` badge cleanly.
6. **Live Slide Switching**: Rapidly tap slides, use **Previous / Next Slide**, and test an attached iPad hardware keyboard (`←`, `→`, `Space`, `B`, `R`, `C`, `T`) while verifying instant projector updates.
7. **Image & Video Backgrounds**: Import local PNG/JPG photos and an MP4/MOV video loop via the iPad Files/Photos picker; send them live over HDMI and verify smooth looping playback (`WorshipFlowBundleSchemeHandler` Range streaming).
8. **Blackout & Restore**: Toggle **Blackout**, **Clear Text**, **Clear BG**, **Clear All**, **Output Disabled**, and **Restore**; confirm Blackout overrides everything (including Test Pattern) to pure `#000000` and Restore brings back lyrics and background cleanly.
9. **Imported Media Persistence**: Force-quit WorshipFlow from the iPad App Switcher and relaunch while still offline. Verify imported images and videos still render on both the iPad controller and HDMI output.
10. **Application Restart Recovery**: Edit a slide's lyrics in Edit Mode, reorder slides, background the app for 60 seconds, then force-quit and relaunch; confirm Dexie.js persisted every edit intact.
11. **Screen Wake Lock**: Leave WorshipFlow open in Live Mode past the iPad's auto-lock timeout (e.g., 2 minutes) and verify the iPad screen does not dim or lock while `Screen Wake Lock` is active; toggle it off and verify normal auto-lock resumes.
12. **Extended Presentation Stability**: Run a 45–60 minute rehearsal switching across all 7 Sunday service sections with looping video backgrounds over HDMI; confirm steady frame rate, no memory crash, and no external `WKWebView` white-screen termination.
