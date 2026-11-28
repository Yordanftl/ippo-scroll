import Foundation
import FamilyControls
import ManagedSettings

/// Owns the Screen Time side of Ippo Scroll: authorization, the user's
/// app selection, and the ManagedSettings shield that makes the real
/// Instagram app show our "open in Ippo Scroll" screen instead.
@MainActor
final class ScreenTimeManager: ObservableObject {
    static let shared = ScreenTimeManager()

    /// Master switch for the Screen Time block feature. Requires the
    /// Family Controls entitlement, which free ("Personal Team") accounts
    /// cannot sign — so the feature ships disabled. To enable: paid
    /// developer account, restore CODE_SIGN_ENTITLEMENTS in the app target,
    /// and flip this to true.
    static let featureEnabled = false

    @Published private(set) var isAuthorized = false
    @Published var blockEnabled: Bool {
        didSet {
            UserDefaults.standard.set(blockEnabled, forKey: Self.blockKey)
            applyShield()
        }
    }
    @Published var selection = FamilyActivitySelection() {
        didSet {
            persistSelection()
            applyShield()
        }
    }
    @Published var lastError: String?

    /// Created lazily and only when the feature is enabled — touching
    /// ManagedSettingsStore without the entitlement spams sandbox errors.
    private lazy var store = ManagedSettingsStore(named: ManagedSettingsStore.Name("ipposcroll"))
    private static let blockKey = "blockNativeApps"
    private static let selectionKey = "familyActivitySelection"

    private init() {
        blockEnabled = UserDefaults.standard.bool(forKey: Self.blockKey)
        guard Self.featureEnabled else { return }
        if let data = UserDefaults.standard.data(forKey: Self.selectionKey),
           let decoded = try? JSONDecoder().decode(FamilyActivitySelection.self, from: data) {
            selection = decoded
        }
        Task { await refreshStatus() }
    }

    func refreshStatus() async {
        guard Self.featureEnabled else { return }
        isAuthorized = AuthorizationCenter.shared.authorizationStatus == .approved
        applyShield()
    }

    func requestAuthorization() async {
        guard Self.featureEnabled else { return }
        do {
            try await AuthorizationCenter.shared.requestAuthorization(for: .individual)
            await refreshStatus()
        } catch {
            lastError = error.localizedDescription
        }
    }

    func applyShield() {
        guard Self.featureEnabled else { return }
        guard blockEnabled, isAuthorized, !selection.applicationTokens.isEmpty else {
            store.shield.applications = nil
            return
        }
        store.shield.applications = selection.applicationTokens
    }

    private func persistSelection() {
        if let data = try? JSONEncoder().encode(selection) {
            UserDefaults.standard.set(data, forKey: Self.selectionKey)
        }
    }
}
