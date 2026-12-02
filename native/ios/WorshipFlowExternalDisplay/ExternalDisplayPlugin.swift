import Foundation
import Capacitor

/// Capacitor Swift plugin bridging `src/native/externalDisplayBridge.ts` to UIKit external displays.
/// Register this plugin inside the generated Xcode iOS project in Phase 2.
@objc(ExternalDisplayPlugin)
public class ExternalDisplayPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "ExternalDisplayPlugin"
    public let jsName = "ExternalDisplay"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getConnectedScreens", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "startExternalOutput", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stopExternalOutput", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pushOutputState", returnType: CAPPluginReturnPromise),
    ]

    @objc func getConnectedScreens(_ call: CAPPluginCall) {
        Task { @MainActor in
            let screens = ExternalDisplayManager.shared.connectedScreenDescriptors()
            call.resolve(["screens": screens])
        }
    }

    @objc func startExternalOutput(_ call: CAPPluginCall) {
        let route = call.getString("outputRoute") ?? "/output"
        Task { @MainActor in
            let started = ExternalDisplayManager.shared.startOutput(route: route)
            call.resolve(["started": started])
        }
    }

    @objc func stopExternalOutput(_ call: CAPPluginCall) {
        Task { @MainActor in
            ExternalDisplayManager.shared.detach()
            call.resolve(["stopped": true])
        }
    }

    @objc func pushOutputState(_ call: CAPPluginCall) {
        guard let stateJson = call.getString("stateJson") else {
            call.reject("Missing stateJson payload")
            return
        }
        Task { @MainActor in
            let delivered = ExternalDisplayManager.shared.pushState(stateJson: stateJson)
            call.resolve(["delivered": delivered])
        }
    }
}
