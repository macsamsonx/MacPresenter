# Native iPadOS External Display Integration — Promoted to `ios/App/App/WorshipFlow/`

As of **Phase 2A**, the canonical Swift + UIKit external-display implementation has been promoted directly into the real Capacitor 9 Xcode project under:

- `ios/App/App/WorshipFlow/WorshipFlowBundleSchemeHandler.swift`
- `ios/App/App/WorshipFlow/ExternalDisplayManager.swift`
- `ios/App/App/WorshipFlow/ExternalDisplaySceneDelegate.swift`
- `ios/App/App/WorshipFlow/ExternalDisplayPlugin.swift`
- `ios/App/App/WorshipFlow/ScreenWakePlugin.swift`
- `ios/App/App/WorshipFlow/WorshipFlowBridgeViewController.swift`

All six Swift files are registered in `ios/App/App.xcodeproj/project.pbxproj`, configured in `ios/App/App/Info.plist`, and bridged in `ios/App/App/AppDelegate.swift` and `ios/App/App/CapacitorView.swift`.

See `docs/IOS_BUILD_AND_TESTFLIGHT.md` for complete macOS compilation, unsigned Simulator build, signing, TestFlight, and physical iPad HDMI testing instructions.
