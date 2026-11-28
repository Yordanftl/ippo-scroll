import ManagedSettings
import UIKit

/// Handles taps on the shield screen. The primary button deep-links into
/// Ippo Scroll; the secondary button just closes the shielded app.
final class ShieldActionExtension: ShieldActionDelegate {

    override func handle(action: ShieldAction,
                         for application: ApplicationToken,
                         completionHandler: @escaping (ShieldActionResponse) -> Void) {
        respond(to: action, completionHandler: completionHandler)
    }

    override func handle(action: ShieldAction,
                         for category: ActivityCategoryToken,
                         completionHandler: @escaping (ShieldActionResponse) -> Void) {
        respond(to: action, completionHandler: completionHandler)
    }

    override func handle(action: ShieldAction,
                         for webDomain: WebDomainToken,
                         completionHandler: @escaping (ShieldActionResponse) -> Void) {
        respond(to: action, completionHandler: completionHandler)
    }

    private func respond(to action: ShieldAction,
                         completionHandler: @escaping (ShieldActionResponse) -> Void) {
        switch action {
        case .primaryButtonPressed, .secondaryButtonPressed:
            // iOS gives shields no way to open another app, so the button
            // closes the shielded app — Ippo Scroll is one tap away.
            completionHandler(.close)
        @unknown default:
            completionHandler(.none)
        }
    }
}
