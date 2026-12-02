import Foundation
import Capacitor

/// Capacitor 9 plugin exposing native iPadOS external display detection, independent HDMI/AirPlay
/// output lifecycle control, and zero-network PresentationEngine state pushing to TypeScript.
@objc(ExternalDisplayPlugin)
public final class ExternalDisplayPlugin: CAPInstancePlugin, CAPBridgedPlugin {
    public let identifier = "ExternalDisplayPlugin"
    public let jsName = "ExternalDisplay"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "getConnectedScreens", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "refreshDisplays", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "startExternalOutput", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "stopExternalOutput", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "pushOutputState", returnType: CAPPluginReturnPromise)
    ]

    public override func load() {
        super.load()
        Task { @MainActor in
            ExternalDisplayManager.shared.onDisplaysChanged = { [weak self] screens, reason in
                self?.notifyListeners(
                    "displayChanged",
                    data: [
                        "screens": screens,
                        "reason": reason
                    ],
                    retainUntilConsumed: true
                )
            }
            ExternalDisplayManager.shared.onBridgeError = { [weak self] code, message in
                self?.notifyListeners(
                    "bridgeError",
                    data: [
                        "code": code,
                        "message": message
                    ],
                    retainUntilConsumed: false
                )
            }
        }
    }

    @objc func getConnectedScreens(_ call: CAPPluginCall) {
        Task { @MainActor in
            let screens = ExternalDisplayManager.shared.connectedScreenDescriptors()
            call.resolve(["screens": screens])
        }
    }

    @objc func refreshDisplays(_ call: CAPPluginCall) {
        Task { @MainActor in
            let screens = ExternalDisplayManager.shared.connectedScreenDescriptors()
            call.resolve(["screens": screens])
        }
    }

    @objc func startExternalOutput(_ call: CAPPluginCall) {
        let route = call.getString("outputRoute") ?? "/output"
        let screenId = call.getString("screenId")

        Task { @MainActor in
            let result = ExternalDisplayManager.shared.startOutput(
                route: route,
                preferredScreenId: screenId
            )
            var payload: [String: Any] = ["started": result.started]
            if let screen = result.screen {
                payload["screen"] = screen
            }
            if let error = result.error {
                payload["error"] = error
            }
            call.resolve(payload)
        }
    }

    @objc func stopExternalOutput(_ call: CAPPluginCall) {
        Task { @MainActor in
            ExternalDisplayManager.shared.stopOutput()
            call.resolve(["stopped": true])
        }
    }

    @objc func pushOutputState(_ call: CAPPluginCall) {
        guard let stateJson = call.getString("stateJson") else {
            call.resolve(["delivered": false, "error": "Missing stateJson payload."])
            return
        }
        Task { @MainActor in
            let delivered = ExternalDisplayManager.shared.pushState(stateJson: stateJson)
            call.resolve(["delivered": delivered])
        }
    }
}
