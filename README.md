# WorshipFlow — Phase 2A (Native iPadOS Integration)

**WorshipFlow** is an offline-first, broadcast-grade church presentation application inspired by ProPresenter and professional production workspaces, architected as a standalone installable iPadOS 16.0+ application with browser/LAN development support.

> **Current Status (Phase 2A)**: Complete web/controller workspace, UI-independent presentation engine, unified 1920×1080 16:9 renderer, offline Dexie.js + native Capacitor Filesystem storage, Output Management panel with 16:9 Test Pattern, validated JSON Backup/Restore, Socket.IO LAN wireless synchronization, and a complete Capacitor 9 Swift Package Manager Xcode project (`ios/`) implementing native HDMI/AirPlay external-display output and screen wake lock. Native Xcode compilation and physical iPad HDMI testing require macOS/Xcode (see [docs/IOS_BUILD_AND_TESTFLIGHT.md](docs/IOS_BUILD_AND_TESTFLIGHT.md)).

---

## Core Features Implemented (Phase 1)

- **Broadcast Production Workspace (`/`)**:
  - Dark, high-density interface (`#101216` / `#1C2027` / `#303640`) with bundled offline **Inter** typography (`@fontsource/inter`), resizable split panels, and touch-friendly controls for landscape iPads.
  - **Top Toolbar**: WorshipFlow logo, inline-editable service name, Live Mode / Edit Mode toggle, LAN sync status indicator, quick `/output` launch, and Settings modal.
  - **Left Sidebar**: Service Playlists (pre-seeded **Sunday Morning Service** with *Welcome*, *Opening prayer*, *Praise and worship*, *Scripture reading*, *Sermon*, *Announcements*, and *Closing prayer*), Song Library, Offline Bible Library, Media Library, and Slide Templates.
  - **Center Workspace**: 16:9 slide thumbnail grid with color-coded section labels (Verse, Chorus, Bridge, Scripture, Sermon, etc.), rapid section jump strip, active `LIVE` (`#22C55E`) and `NEXT` (`#F59E0B`) indicators, add/duplicate/delete/reorder slides (drag-and-drop and touch arrow buttons), and inline Slide Inspector in Edit Mode.
  - **Right Output Deck**: Real-time 16:9 Live Audience Output Monitor, Next Slide Preview, connection status, Previous/Next transport controls, independent **Clear Text**, **Clear BG**, **Clear All**, **Blackout** (`#EF4444`), and **Restore** controls.
  - **Bottom Media Bin**: Built-in solid colors, offline SVG worship backdrops, subtle ambient motion backgrounds, and local image/video file import stored offline in IndexedDB (and relayed over LAN to connected `/output` displays).
- **Independent Audience Output (`/output`)**:
  - Dedicated 16:9 presentation display containing zero controller UI.
  - Real-time synchronization via local Socket.IO (live slide, background, clear text, clear background, clear all, blackout, restore, auto-reconnection, and initial state hydration) plus same-device `BroadcastChannel` offline fallback.
  - Double-click or double-tap to enter browser fullscreen.
- **Authorized Local LAN Control**:
  - Sync server binds locally and enforces localhost/RFC1918 private LAN CORS origins (never exposed publicly).
  - Host controllers on `localhost` bootstrap automatically; remote LAN controllers (such as an iPad over Wi-Fi) must pair using the 6-digit **Pairing PIN** shown in the terminal or **Settings → Wireless Sync & Pairing**.
  - Audience displays (`/output`) are strictly read-only and cannot emit control commands.

---

## Modular Architecture

```text
MacPresenter/
├── capacitor.config.ts                # Capacitor iPadOS configuration (app.worshipflow.ipad)
├── server/                            # Local LAN Node.js + Socket.IO Sync Server (:3001)
│   ├── index.ts                       # HTTP + Socket.IO server, LAN IP detection, CORS guard
│   ├── pairing.ts                     # 6-digit PIN pairing, authorized device tokens, revocation
│   ├── state.ts                       # Authoritative live OutputState store
│   └── mediaStore.ts                  # Ephemeral LAN media relay with HTTP Range video support
├── native/ios/WorshipFlowExternalDisplay/
│   ├── ExternalDisplayManager.swift   # UIKit UIWindowScene external HDMI / AirPlay manager
│   ├── ExternalDisplayPlugin.swift    # Capacitor Swift plugin bridge
│   ├── Info.plist.snippet.xml         # Landscape iPad + external display scene manifest
│   └── README.md                      # macOS / Xcode / TestFlight / App Store packaging guide
└── src/
    ├── types/                         # Shared domain, media, output & sync TypeScript types
    ├── engine/                        # UI-independent PresentationEngine & slide utilities
    ├── renderer/                      # Unified 16:9 virtual 1920x1080 SlideStage renderer
    ├── db/                            # Offline-first Dexie.js database, seed data & CRUD repository
    ├── output/                        # Multi-adapter OutputManager (Socket.IO, BroadcastChannel, Native)
    ├── sync/                          # Client pairing, auth token & LAN media upload helpers
    ├── native/                        # Platform capability detection & Capacitor plugin bridge
    ├── store/                         # Zustand stores bridging Engine, DB, Sync & UI
    ├── modules/                       # Playlists, Songs, Bible, Media & Templates feature modules
    ├── ui/                            # Workspace shell, Slide Grid, Output Deck, Modals & /output page
    └── test/                          # Vitest unit, Dexie persistence, Socket.IO & UI integration tests
```

---

## Setup & Development Commands

### Prerequisites
- Node.js 20+ (verified on Node `v26.14.0` / npm `11.21.3`)
- Git

> **Windows PowerShell Note**: If PowerShell blocks `npm.ps1` due to execution policy, use `npm.cmd` (e.g., `npm.cmd install`, `npm.cmd run dev`) or run from Command Prompt / Git Bash.

### Install & Launch

```bash
npm install
npm run dev
```

This launches two coordinated local processes:
- **Frontend Controller & Audience App (Vite)**: `http://localhost:5173` (listening on `0.0.0.0:5173` for LAN testing)
- **Local Wireless Sync Server (Socket.IO)**: `http://127.0.0.1:3001` (proxied seamlessly through Vite `/socket.io` and `/api` so LAN devices only need port `5173`)

### Quality Checks & Build

```bash
npm run typecheck   # Strict TypeScript check across app, node configs & server
npm run lint        # ESLint flat config across src/ and server/
npm run test        # Vitest suite (engine, slide utils, Dexie persistence, Socket.IO pairing, UI)
npm run build       # TypeScript compile check + Vite production bundle in dist/
```

---

## Local iPad + Windows Wi-Fi Testing Guide

1. Ensure your **Windows development PC** and **iPad** are connected to the same local Wi-Fi/LAN network.
2. Start WorshipFlow on Windows:
   ```bash
   npm run dev
   ```
3. Note the **LAN Controller URL**, **Audience Output URL**, and **6-Digit Pair PIN** printed in the sync server terminal (or open **Settings → Wireless Sync & Pairing** in the Windows browser).
   - Example:
     - Controller: `http://<YOUR_LAN_IP>:5173`
     - Audience Display: `http://<YOUR_LAN_IP>:5173/output`
4. **Scenario A — iPad as Controller, Windows as Audience Projector**:
   - On Windows, open `http://localhost:5173/output` (double-click to go fullscreen).
   - On your iPad (landscape Safari), open `http://<YOUR_LAN_IP>:5173`.
   - Enter the **6-digit Pairing PIN** when prompted to authorize the iPad as a controller.
   - Tap any slide, background, Clear Text, or Blackout on the iPad and watch the Windows `/output` display update in real time.
5. **Scenario B — Windows as Controller, iPad as Wireless Audience Display**:
   - On Windows, open `http://localhost:5173` (host controller auto-authorizes).
   - On your iPad, open `http://<YOUR_LAN_IP>:5173/output` (connects immediately in read-only mode).
6. **Windows Firewall Note**: If your iPad cannot reach `http://<YOUR_LAN_IP>:5173`, allow inbound TCP port `5173` on your Private network profile in Windows Defender Firewall.

---

## Keyboard Shortcuts (Desktop Operator)

| Shortcut | Action |
| --- | --- |
| `→` / `↓` / `Space` | Next slide |
| `←` / `↑` | Previous slide |
| `B` | Toggle Blackout |
| `R` | Restore Output |
| `C` | Clear Text Layer |
| `E` | Toggle Live Mode / Edit Mode |

---

## Future Native iPadOS Packaging (Phase 2)

WorshipFlow is architected to become a real installable iPadOS app that works **100% standalone over native HDMI or AirPlay without any Windows PC**.

Browser tabs cannot drive independent native HDMI or AirPlay extended displays. Native iPadOS builds are prepared via:
- `capacitor.config.ts` (`app.worshipflow.ipad`)
- `src/native/externalDisplayBridge.ts` & `src/output/NativeExternalAdapter.ts`
- `native/ios/WorshipFlowExternalDisplay/` (Swift + UIKit `UIWindowScene` external display manager + Capacitor plugin)

See [native/ios/WorshipFlowExternalDisplay/README.md](native/ios/WorshipFlowExternalDisplay/README.md) for full macOS, Xcode, signing, TestFlight, and App Store packaging steps.

---

## Known Phase 1 Limitations

- **Native HDMI / AirPlay Extended Display**: Intentionally disabled in web browsers (`Phase 2 · Native iPadOS`); requires macOS/Xcode compilation of the Capacitor + Swift plugin.
- **Bible Library**: Includes an offline sample study dataset in Phase 1; full offline USFX/OSIS Bible translation import is planned for Phase 2.
- **LAN Media Relay**: Ephemeral in-memory relay (up to 50 MB per file / 150 MB total) for syncing imported media across Wi-Fi; local controller storage in Dexie.js persists indefinitely offline.
- **Stage Confidence Display**: Output adapter contract is registered and reserved for Phase 2 (`/stage` layout with clock, current/next lyrics, and operator alerts).
