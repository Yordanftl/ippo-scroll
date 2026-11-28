import SwiftUI
import WebKit

/// WKWebView pointed at instagram.com with the Ippo Scroll injection
/// engine installed at document start. Login persists via the default
/// website data store.
struct WebView: UIViewRepresentable {
    @Binding var hideReels: Bool
    @Binding var hideStories: Bool

    private var settingsJSON: String {
        "{\"hideReels\":\(hideReels),\"hideStories\":\(hideStories)}"
    }

    func makeCoordinator() -> Coordinator { Coordinator() }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        config.websiteDataStore = .default()

        if let jsURL = Bundle.main.url(forResource: "inject", withExtension: "js"),
           let js = try? String(contentsOf: jsURL, encoding: .utf8) {
            let source = "window.__ippoSettings = \(settingsJSON);\n" + js
            config.userContentController.addUserScript(
                WKUserScript(source: source, injectionTime: .atDocumentStart, forMainFrameOnly: false)
            )
        }

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        webView.allowsBackForwardNavigationGestures = true
        webView.allowsLinkPreview = false
        webView.load(URLRequest(url: URL(string: "https://www.instagram.com/")!))
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {
        // Live-toggle: same entry point the test harness exercises.
        webView.evaluateJavaScript("window.ippoSet && window.ippoSet(\(settingsJSON));")
    }

    final class Coordinator: NSObject, WKNavigationDelegate, WKUIDelegate {

        /// Keep Instagram inside the app; hand everything else to Safari.
        func webView(_ webView: WKWebView,
                     decidePolicyFor navigationAction: WKNavigationAction,
                     decisionHandler: @escaping (WKNavigationActionPolicy) -> Void) {
            guard let url = navigationAction.request.url,
                  navigationAction.targetFrame?.isMainFrame != false else {
                decisionHandler(.allow)
                return
            }
            let host = url.host ?? ""
            let scheme = url.scheme ?? ""
            // Swallow silent attempts to bounce the user into the App Store
            // or the native Instagram app — that's what makes it feel like
            // a browser.
            if scheme == "itms" || scheme == "itms-apps" || scheme == "instagram"
                || host == "apps.apple.com" || host == "itunes.apple.com" {
                decisionHandler(.cancel)
                return
            }
            if url.scheme == "about"
                || host.hasSuffix("instagram.com")
                || host.hasSuffix("cdninstagram.com") {
                decisionHandler(.allow)
            } else {
                UIApplication.shared.open(url)
                decisionHandler(.cancel)
            }
        }

        /// target="_blank" links load in the same view instead of dying.
        func webView(_ webView: WKWebView,
                     createWebViewWith configuration: WKWebViewConfiguration,
                     for navigationAction: WKNavigationAction,
                     windowFeatures: WKWindowFeatures) -> WKWebView? {
            if let url = navigationAction.request.url {
                webView.load(URLRequest(url: url))
            }
            return nil
        }
    }
}
