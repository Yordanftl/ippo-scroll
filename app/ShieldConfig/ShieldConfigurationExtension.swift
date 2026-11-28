import ManagedSettings
import ManagedSettingsUI
import UIKit

/// Draws the screen that covers the real Instagram app while it is
/// shielded: explains why it's blocked and offers the way into
/// Ippo Scroll's Reels-free Instagram.
final class ShieldConfigurationExtension: ShieldConfigurationDataSource {

    private func makeConfig() -> ShieldConfiguration {
        ShieldConfiguration(
            backgroundBlurStyle: .systemMaterialDark,
            backgroundColor: UIColor(red: 0.04, green: 0.04, blue: 0.05, alpha: 1),
            icon: UIImage(systemName: "eye.slash.fill")?
                .withTintColor(.systemPink, renderingMode: .alwaysOriginal),
            title: ShieldConfiguration.Label(
                text: "Reels are off",
                color: .white
            ),
            subtitle: ShieldConfiguration.Label(
                text: "Ippo Scroll is blocking this app. Open Instagram inside Ippo Scroll instead — same feed and DMs, no Reels or Stories.",
                color: UIColor(white: 0.7, alpha: 1)
            ),
            primaryButtonLabel: ShieldConfiguration.Label(
                text: "Close",
                color: .white
            ),
            primaryButtonBackgroundColor: .systemPink,
            secondaryButtonLabel: nil
        )
    }

    override func configuration(shielding application: Application) -> ShieldConfiguration {
        makeConfig()
    }

    override func configuration(shielding application: Application, in category: ActivityCategory) -> ShieldConfiguration {
        makeConfig()
    }

    override func configuration(shielding webDomain: WebDomain) -> ShieldConfiguration {
        makeConfig()
    }

    override func configuration(shielding webDomain: WebDomain, in category: ActivityCategory) -> ShieldConfiguration {
        makeConfig()
    }
}
