import UIKit
import Capacitor

/// Custom CAPBridgeViewController subclass registering WorshipFlow's local native Swift plugins
/// and applying the broadcast dark theme background (`#101216`) natively to eliminate white flashes.
public final class WorshipFlowBridgeViewController: CAPBridgeViewController {
    private static let consoleBackgroundColor = UIColor(
        red: 16.0 / 255.0,
        green: 18.0 / 255.0,
        blue: 22.0 / 255.0,
        alpha: 1.0
    )

    public override func capacitorDidLoad() {
        super.capacitorDidLoad()
        bridge?.registerPluginInstance(ExternalDisplayPlugin())
        bridge?.registerPluginInstance(ScreenWakePlugin())
    }

    public override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = Self.consoleBackgroundColor
        webView?.isOpaque = false
        webView?.backgroundColor = Self.consoleBackgroundColor
        webView?.scrollView.backgroundColor = Self.consoleBackgroundColor
        webView?.scrollView.bounces = false
    }

    public override var preferredStatusBarStyle: UIStatusBarStyle {
        .lightContent
    }
}
