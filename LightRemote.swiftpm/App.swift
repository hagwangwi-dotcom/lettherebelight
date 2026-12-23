import SwiftUI
import UIKit
import WebKit

@main
struct LightRemoteApp: App {
    var body: some Scene {
        WindowGroup {
            RemoteView()
                .ignoresSafeArea()
                .background(Color.black)
                .preferredColorScheme(.dark)
                .persistentSystemOverlays(.hidden)
        }
    }
}

/// 화면과 제어 로직은 WebContent.swift에 들어 있고, 블루투스와 저장은 Native가 맡습니다.
struct RemoteView: UIViewRepresentable {
    func makeCoordinator() -> Native { Native() }

    func makeUIView(context: Context) -> WKWebView {
        let native = context.coordinator
        let config = WKWebViewConfiguration()
        config.userContentController.add(native, name: "native")
        let view = WKWebView(frame: .zero, configuration: config)
        view.isOpaque = false
        view.backgroundColor = .black
        view.scrollView.isScrollEnabled = false
        view.scrollView.contentInsetAdjustmentBehavior = .never
        view.navigationDelegate = native
        native.web = view
        native.loadPage()
        UIApplication.shared.isIdleTimerDisabled = true
        return view
    }

    func updateUIView(_ view: WKWebView, context: Context) {}
}
