import Foundation
import UIKit
import Capacitor

/// Native screen wake-lock plugin preventing the iPad screen from dimming or auto-locking
/// during live church presentations (`UIApplication.shared.isIdleTimerDisabled`).
@objc(ScreenWakePlugin)
public final class ScreenWakePlugin: CAPInstancePlugin, CAPBridgedPlugin {
    public let identifier = "ScreenWakePlugin"
    public let jsName = "ScreenWake"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "setKeepAwake", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "isKeepAwake", returnType: CAPPluginReturnPromise)
    ]

    @objc func setKeepAwake(_ call: CAPPluginCall) {
        let enabled = call.getBool("enabled") ?? true
        Task { @MainActor in
            UIApplication.shared.isIdleTimerDisabled = enabled
            call.resolve(["enabled": UIApplication.shared.isIdleTimerDisabled])
        }
    }

    @objc func isKeepAwake(_ call: CAPPluginCall) {
        Task { @MainActor in
            call.resolve(["enabled": UIApplication.shared.isIdleTimerDisabled])
        }
    }
}
