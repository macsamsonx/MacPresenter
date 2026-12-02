import SwiftUI
import Capacitor

public struct CapacitorView: UIViewControllerRepresentable {
    public func makeUIViewController(context: Context) -> WorshipFlowBridgeViewController {
        WorshipFlowBridgeViewController()
    }

    public func updateUIViewController(_ vc: WorshipFlowBridgeViewController, context: Context) {}
}
