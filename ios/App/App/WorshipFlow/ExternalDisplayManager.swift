import AVFoundation
import Foundation
import UIKit
import WebKit

/// Manages independent external HDMI and AirPlay audience display windows on iPadOS 16+.
///
/// Key guarantees:
/// - Reuses the exact bundled 16:9 `/output` presentation renderer inside an offline WKWebView.
/// - Blocks any navigation away from `/output` so controller UI can never leak to the projector.
/// - Distinguishes independent extended displays (`isIndependent = true`) from screen mirroring
///   (`isMirrored = true`) and never mislabels mirroring as independent audience output.
/// - Automatically replays the latest PresentationEngine OutputState after reconnection or resolution change.
@MainActor
public final class ExternalDisplayManager: NSObject {
    public static let shared = ExternalDisplayManager()

    public var onDisplaysChanged: (([[String: Any]], String) -> Void)?
    public var onBridgeError: ((String, String) -> Void)?

    private var trackedScenes: [String: UIWindowScene] = [:]
    private var activeScreenId: String?
    private var externalWindow: UIWindow?
    private var outputWebView: WKWebView?
    private var schemeHandler: WorshipFlowBundleSchemeHandler?
    private var pendingStateJson: String?
    private var outputRoute: String = "/output"
    private var isWebViewReady: Bool = false
    private var autoAttachOnConnect: Bool = true

    private override init() {
        super.init()
        observeSystemRoutes()
    }

    // MARK: - Scene Lifecycle Entry Points

    public func registerScene(_ windowScene: UIWindowScene) {
        let id = windowScene.session.persistentIdentifier
        trackedScenes[id] = windowScene

        let descriptor = describeExternalScene(windowScene, index: trackedScenes.count)
        let isIndependent = (descriptor["isIndependent"] as? Bool) ?? false

        if autoAttachOnConnect && isIndependent && activeScreenId == nil {
            _ = attach(to: windowScene, route: outputRoute)
        } else {
            notifyDisplaysChanged(reason: "connected")
        }
    }

    public func unregisterScene(_ windowScene: UIWindowScene) {
        let id = windowScene.session.persistentIdentifier
        trackedScenes.removeValue(forKey: id)
        if activeScreenId == id {
            detach(preserveAutoAttach: true)
        }
        notifyDisplaysChanged(reason: "disconnected")
    }

    public func handleGeometryUpdate(for windowScene: UIWindowScene) {
        let id = windowScene.session.persistentIdentifier
        trackedScenes[id] = windowScene

        if activeScreenId == id, let window = externalWindow {
            window.frame = windowScene.coordinateSpace.bounds
            outputWebView?.frame = window.bounds
            if let stateJson = pendingStateJson {
                _ = pushState(stateJson: stateJson)
            }
        }
        notifyDisplaysChanged(reason: "resolution-changed")
    }

    // MARK: - Display Discovery & Classification

    public func connectedScreenDescriptors() -> [[String: Any]] {
        syncExternalScenesFromApplication()

        var descriptors: [[String: Any]] = []
        let sortedScenes = trackedScenes.values.sorted {
            $0.session.persistentIdentifier < $1.session.persistentIdentifier
        }

        for (index, scene) in sortedScenes.enumerated() {
            descriptors.append(describeExternalScene(scene, index: index + 1))
        }

        // Detect mirrored-only AirPlay / external screens honestly without labeling them independent
        let trackedScreens = Set(sortedScenes.map { ObjectIdentifier($0.screen) })
        for (idx, screen) in UIScreen.screens.enumerated() where screen != UIScreen.main {
            if trackedScreens.contains(ObjectIdentifier(screen)) {
                continue
            }
            if screen.mirrored != nil {
                let bounds = screen.bounds
                let scale = screen.scale
                let isAirPlay = isAirPlayRouteActive()
                descriptors.append([
                    "screenId": "mirrored-screen-\(idx)",
                    "name": isAirPlay ? "AirPlay Mirroring (Unsupported)" : "Mirrored Display",
                    "width": Int(bounds.width * scale),
                    "height": Int(bounds.height * scale),
                    "scale": Double(scale),
                    "refreshRate": screen.maximumFramesPerSecond,
                    "transport": "airplay-mirroring",
                    "isIndependent": false,
                    "isMirrored": true,
                    "isActiveOutput": false,
                    "status": "disconnected",
                    "detail": "Screen Mirroring mirrors the controller UI and is NOT independent presentation output. Switch to Extended Display in iPadOS Settings."
                ])
            }
        }

        return descriptors
    }

    // MARK: - Output Control

    @discardableResult
    public func startOutput(route: String, preferredScreenId: String? = nil) -> (started: Bool, screen: [String: Any]?, error: String?) {
        self.outputRoute = sanitizeOutputRoute(route)
        self.autoAttachOnConnect = true
        syncExternalScenesFromApplication()

        let candidateScene: UIWindowScene?
        if let preferredScreenId, let exact = trackedScenes[preferredScreenId] {
            candidateScene = exact
        } else {
            candidateScene = trackedScenes.values.first { $0.screen.mirrored == nil }
        }

        guard let scene = candidateScene else {
            let hasMirroring = UIScreen.screens.contains { $0 != UIScreen.main && $0.mirrored != nil }
            if hasMirroring {
                return (
                    false,
                    nil,
                    "Only Screen Mirroring is active. Disable Screen Mirroring in iPadOS Display Settings to enable independent audience output."
                )
            }
            return (false, nil, "No independent HDMI or AirPlay Extended display is connected.")
        }

        guard scene.screen.mirrored == nil else {
            return (
                false,
                nil,
                "Selected display is mirroring the iPad screen rather than operating as an independent display."
            )
        }

        let attached = attach(to: scene, route: self.outputRoute)
        let descriptor = describeExternalScene(scene, index: 1)
        return (attached, descriptor, attached ? nil : "Failed to initialize external audience window.")
    }

    public func stopOutput() {
        autoAttachOnConnect = false
        detach(preserveAutoAttach: false)
        notifyDisplaysChanged(reason: "stopped")
    }

    @discardableResult
    public func pushState(stateJson: String) -> Bool {
        pendingStateJson = stateJson
        guard isWebViewReady, let webView = outputWebView else {
            return false
        }

        // Injection-safe delivery via callAsyncJavaScript handles arbitrary Unicode / quotes cleanly
        let scriptBody = """
        const parsed = JSON.parse(rawState);
        if (typeof window.__WORSHIPFLOW_NATIVE_STATE__ === 'function') {
            window.__WORSHIPFLOW_NATIVE_STATE__(parsed);
            return true;
        }
        return false;
        """
        webView.callAsyncJavaScript(
            scriptBody,
            arguments: ["rawState": stateJson],
            in: nil,
            in: .page
        ) { [weak self] result in
            if case .failure(let error) = result {
                Task { @MainActor in
                    self?.onBridgeError?("JS_EVAL_ERROR", error.localizedDescription)
                }
            }
        }
        return true
    }

    // MARK: - Private Helpers

    @discardableResult
    private func attach(to windowScene: UIWindowScene, route: String) -> Bool {
        detach(preserveAutoAttach: true)

        let screenId = windowScene.session.persistentIdentifier
        let window = UIWindow(windowScene: windowScene)
        window.backgroundColor = .black

        let handler = WorshipFlowBundleSchemeHandler()
        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []
        config.suppressesIncrementalRendering = false
        config.setURLSchemeHandler(handler, forURLScheme: "worshipflow")

        let webView = WKWebView(frame: window.bounds, configuration: config)
        webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        webView.isOpaque = true
        webView.backgroundColor = .black
        webView.scrollView.isScrollEnabled = false
        webView.scrollView.bounces = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.navigationDelegate = self

        let rootVC = UIViewController()
        rootVC.view.backgroundColor = .black
        rootVC.view.addSubview(webView)
        webView.frame = rootVC.view.bounds

        window.rootViewController = rootVC
        window.isHidden = false

        self.activeScreenId = screenId
        self.externalWindow = window
        self.outputWebView = webView
        self.schemeHandler = handler
        self.isWebViewReady = false

        let safeRoute = sanitizeOutputRoute(route)
        if let url = URL(string: "worshipflow://localhost\(safeRoute)") {
            webView.load(URLRequest(url: url))
        }

        notifyDisplaysChanged(reason: "attached")
        return true
    }

    private func detach(preserveAutoAttach: Bool) {
        outputWebView?.navigationDelegate = nil
        outputWebView?.stopLoading()
        outputWebView = nil
        schemeHandler = nil
        externalWindow?.isHidden = true
        externalWindow?.rootViewController = nil
        externalWindow = nil
        activeScreenId = nil
        isWebViewReady = false
        if !preserveAutoAttach {
            autoAttachOnConnect = false
        }
    }

    private func sanitizeOutputRoute(_ route: String) -> String {
        let normalized = route.hasPrefix("/") ? route : "/\(route)"
        // Strictly restrict external display to /output so controller UI can never be exposed
        return normalized.hasPrefix("/output") ? normalized : "/output"
    }

    private func syncExternalScenesFromApplication() {
        let externalScenes = UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .filter { scene in
                scene.session.role == .windowExternalDisplayNonInteractive
            }

        var updated: [String: UIWindowScene] = [:]
        for scene in externalScenes {
            updated[scene.session.persistentIdentifier] = scene
        }
        trackedScenes = updated
    }

    private func isAirPlayRouteActive() -> Bool {
        let outputs = AVAudioSession.sharedInstance().currentRoute.outputs
        return outputs.contains { $0.portType == .airPlay }
    }

    private func isHdmiRouteActive() -> Bool {
        let outputs = AVAudioSession.sharedInstance().currentRoute.outputs
        return outputs.contains { $0.portType == .HDMI }
    }

    private func describeExternalScene(_ scene: UIWindowScene, index: Int) -> [String: Any] {
        let id = scene.session.persistentIdentifier
        let bounds = scene.coordinateSpace.bounds
        let scale = scene.screen.scale
        let isMirrored = scene.screen.mirrored != nil
        let isIndependent = !isMirrored
        let isActive = activeScreenId == id && externalWindow != nil

        let transport: String
        let displayName: String
        if isMirrored {
            transport = "airplay-mirroring"
            displayName = "Mirrored External Screen \(index)"
        } else if isHdmiRouteActive() {
            transport = "hdmi"
            displayName = "HDMI Display \(index)"
        } else if isAirPlayRouteActive() {
            transport = "airplay-extended"
            displayName = "AirPlay Extended Display \(index)"
        } else {
            transport = "hdmi"
            displayName = "External Display \(index) (HDMI / USB-C)"
        }

        return [
            "screenId": id,
            "name": displayName,
            "width": Int(bounds.width * scale),
            "height": Int(bounds.height * scale),
            "scale": Double(scale),
            "refreshRate": scene.screen.maximumFramesPerSecond,
            "transport": transport,
            "isIndependent": isIndependent,
            "isMirrored": isMirrored,
            "isActiveOutput": isActive,
            "status": isActive ? "connected" : "disconnected",
            "detail": isActive
                ? "Independent 16:9 audience output active."
                : "Independent external display ready."
        ]
    }

    private func notifyDisplaysChanged(reason: String) {
        let list = connectedScreenDescriptors()
        onDisplaysChanged?(list, reason)
    }

    private func observeSystemRoutes() {
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(handleAudioRouteChange),
            name: AVAudioSession.routeChangeNotification,
            object: nil
        )
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(handleSceneDisconnected(_:)),
            name: UIScene.didDisconnectNotification,
            object: nil
        )
    }

    @objc nonisolated private func handleAudioRouteChange() {
        Task { @MainActor in
            self.notifyDisplaysChanged(reason: "route-changed")
        }
    }

    @objc nonisolated private func handleSceneDisconnected(_ notification: Notification) {
        guard let scene = notification.object as? UIWindowScene else { return }
        Task { @MainActor in
            if self.trackedScenes[scene.session.persistentIdentifier] != nil || self.activeScreenId == scene.session.persistentIdentifier {
                self.unregisterScene(scene)
            }
        }
    }
}

// MARK: - WKNavigationDelegate (Strict Audience-Only Guard)

extension ExternalDisplayManager: WKNavigationDelegate {
    public func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        guard let url = navigationAction.request.url else {
            decisionHandler(.cancel)
            return
        }

        // Only allow the bundled offline /output route inside the external projector window
        if url.scheme == "worshipflow", url.host == "localhost", url.path.hasPrefix("/output") {
            decisionHandler(.allow)
            return
        }

        decisionHandler(.cancel)
    }

    public func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        isWebViewReady = true
        if let stateJson = pendingStateJson {
            _ = pushState(stateJson: stateJson)
        }
    }

    public func webView(_ webView: WKWebView, didFail navigation: WKNavigation!, withError error: Error) {
        onBridgeError?("WEBVIEW_NAV_ERROR", error.localizedDescription)
    }

    public func webViewWebContentProcessDidTerminate(_ webView: WKWebView) {
        // Recover automatically if iPadOS terminates the external WebContent process under memory pressure
        isWebViewReady = false
        if let url = URL(string: "worshipflow://localhost\(sanitizeOutputRoute(outputRoute))") {
            webView.load(URLRequest(url: url))
        }
    }
}
