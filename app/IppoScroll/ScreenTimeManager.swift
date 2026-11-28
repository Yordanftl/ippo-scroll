import Foundation
import FamilyControls
import ManagedSettings

/// Owns the Screen Time side of Ippo Scroll: authorization, the user's
/// app selection, and the ManagedSettings shield that makes the real
/// Instagram app show our "open in Ippo Scroll" screen instead.
@MainActor
final class ScreenTimeManager: ObservableObject {
    static let shared = ScreenTimeManager()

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

    private let store = ManagedSettingsStore(named: ManagedSettingsStore.Name("ipposcroll"))
    private static let blockKey = "blockNativeApps"
    private static let selectionKey = "familyActivitySelection"

    private init() {
        blockEnabled = UserDefaults.standard.bool(forKey: Self.blockKey)
        if let data = UserDefaults.standard.data(forKey: Self.selectionKey),
           let decoded = try? JSONDecoder().decode(FamilyActivitySelection.self, from: data) {
            selection = decoded
        }
        Task { await refreshStatus() }
    }

    func refreshStatus() async {
        isAuthorized = AuthorizationCenter.shared.authorizationStatus == .approved
        applyShield()
    }

    func requestAuthorization() async {
        do {
            try await AuthorizationCenter.shared.requestAuthorization(for: .individual)
            await refreshStatus()
        } catch {
            lastError = error.localizedDescription
        }
    }

    func applyShield() {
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
