import Foundation
import UIKit
import WebKit

/// Manages an independent UIWindow on an external HDMI or AirPlay display for iPadOS.
/// Designed for Phase 2 Xcode compilation alongside the Capacitor iOS workspace so WorshipFlow
/// operates 100% standalone on an iPad with zero Windows host or Wi-Fi dependency.
@MainActor
public final class ExternalDisplayManager: NSObject {
    public static let shared = ExternalDisplayManager()

    private var externalWindow: UIWindow?
    private var outputWebView: WKWebView?
    private var pendingStateJson: String?
    private var outputRoute: String = "/output"
    private var isWebViewReady: Bool = false

    private override init() {
        super.init()
        observeSceneLifecycle()
    }

    public func connectedScreenDescriptors() -> [[String: Any]] {
        let externalScenes = UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .filter { scene in
                if #available(iOS 16.0, *) {
                    return scene.session.role == .windowExternalDisplayNonInteractive
                }
                return scene.screen != UIScreen.main
            }

        return externalScenes.enumerated().map { index, scene in
            let bounds = scene.coordinateSpace.bounds
            let scale = scene.screen.scale
            return [
                "screenId": scene.session.persistentIdentifier,
                "name": "External Display \(index + 1)",
                "width": Int(bounds.width * scale),
                "height": Int(bounds.height * scale),
                "transport": "external"
            ]
        }
    }

    public func attach(to windowScene: UIWindowScene, route: String? = nil) {
        if let route {
            self.outputRoute = route
        }
        detach()

        let window = UIWindow(windowScene: windowScene)
        window.backgroundColor = .black

        let config = WKWebViewConfiguration()
        config.allowsInlineMediaPlayback = true
        config.mediaTypesRequiringUserActionForPlayback = []

        let webView = WKWebView(frame: window.bounds, configuration: config)
        webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        webView.isOpaque = true
        webView.backgroundColor = .black
        webView.scrollView.isScrollEnabled = false
        webView.navigationDelegate = self

        let rootVC = UIViewController()
        rootVC.view.backgroundColor = .black
        rootVC.view.addSubview(webView)
        webView.frame = rootVC.view.bounds

        window.rootViewController = rootVC
        window.isHidden = false

        self.externalWindow = window
        self.outputWebView = webView
        self.isWebViewReady = false

        // Load the offline Capacitor-bundled /output route (matches capacitor.config.ts iosScheme)
        let normalizedRoute = outputRoute.hasPrefix("/") ? outputRoute : "/\(outputRoute)"
        if let url = URL(string: "worshipflow://localhost\(normalizedRoute)") {
            webView.load(URLRequest(url: url))
        }
    }

    public func startOutput(route: String) -> Bool {
        self.outputRoute = route
        let externalScene = UIApplication.shared.connectedScenes
            .compactMap { $0 as? UIWindowScene }
            .first { scene in
                if #available(iOS 16.0, *) {
                    return scene.session.role == .windowExternalDisplayNonInteractive
                }
                return scene.screen != UIScreen.main
            }

        guard let scene = externalScene else {
            return false
        }

        attach(to: scene, route: route)
        return true
    }

    public func detach() {
        outputWebView?.navigationDelegate = nil
        outputWebView = nil
        externalWindow?.isHidden = true
        externalWindow?.rootViewController = nil
        externalWindow = nil
        isWebViewReady = false
    }

    public func pushState(stateJson: String) -> Bool {
        pendingStateJson = stateJson
        guard isWebViewReady, let webView = outputWebView else {
            return false
        }

        // Dispatch serialized OutputState directly into the offline /output renderer
        let script = "window.__WORSHIPFLOW_NATIVE_STATE__ && window.__WORSHIPFLOW_NATIVE_STATE__(\(stateJson));"
        webView.evaluateJavaScript(script, completionHandler: nil)
        return true
    }

    private func observeSceneLifecycle() {
        NotificationCenter.default.addObserver(
            self,
            selector: #selector(handleSceneDisconnected(_:)),
            name: UIScene.didDisconnectNotification,
            object: nil
        )
    }

    @objc private func handleSceneDisconnected(_ notification: Notification) {
        guard let scene = notification.object as? UIWindowScene else { return }
        if externalWindow?.windowScene == scene {
            detach()
        }
    }
}

extension ExternalDisplayManager: WKNavigationDelegate {
    public func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        isWebViewReady = true
        if let stateJson = pendingStateJson {
            _ = pushState(stateJson: stateJson)
        }
    }
}
