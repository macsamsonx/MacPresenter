import UIKit

/// Dedicated UIWindowSceneDelegate for non-interactive external displays (HDMI / AirPlay Extended).
/// Wired in AppDelegate and Info.plist under `UIWindowSceneSessionRoleExternalDisplayNonInteractive`.
public final class ExternalDisplaySceneDelegate: UIResponder, UIWindowSceneDelegate {
    public func scene(
        _ scene: UIScene,
        willConnectTo session: UISceneSession,
        options connectionOptions: UIScene.ConnectionOptions
    ) {
        guard let windowScene = scene as? UIWindowScene else { return }
        Task { @MainActor in
            ExternalDisplayManager.shared.registerScene(windowScene)
        }
    }

    public func sceneDidDisconnect(_ scene: UIScene) {
        guard let windowScene = scene as? UIWindowScene else { return }
        Task { @MainActor in
            ExternalDisplayManager.shared.unregisterScene(windowScene)
        }
    }

    public func windowScene(
        _ windowScene: UIWindowScene,
        didUpdate previousCoordinateSpace: UICoordinateSpace,
        interfaceOrientation previousInterfaceOrientation: UIInterfaceOrientation,
        traitCollection previousTraitCollection: UITraitCollection
    ) {
        Task { @MainActor in
            ExternalDisplayManager.shared.handleGeometryUpdate(for: windowScene)
        }
    }
}
