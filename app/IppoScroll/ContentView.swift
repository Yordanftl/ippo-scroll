import SwiftUI
import FamilyControls

struct ContentView: View {
    @AppStorage("hideReels") private var hideReels = true
    @AppStorage("hideStories") private var hideStories = true
    @StateObject private var screenTime = ScreenTimeManager.shared
    @StateObject private var web = WebController()
    @State private var showPicker = false

    var body: some View {
        VStack(spacing: 0) {
            // Native top bar: identity, loading state, manual reload.
            HStack {
                Text("Ippo Scroll")
                    .font(.headline)
                if web.isLoading {
                    ProgressView().controlSize(.small)
                }
                Spacer()
                Button { web.reload() } label: {
                    Image(systemName: "arrow.clockwise")
                        .font(.body.weight(.semibold))
                }
                .disabled(web.isLoading)
            }
            .padding(.horizontal, 20)
            .padding(.vertical, 10)
            .background(.bar)

            ZStack(alignment: .bottom) {
                WebView(hideReels: $hideReels, hideStories: $hideStories, controller: web)

                // Watching a reel someone sent in DMs? Offer a native way
                // back instead of dumping you into suggested reels.
                if hideReels && web.currentPath.hasPrefix("/reel/") {
                    Button { web.goBack() } label: {
                        Label("Back to Messages", systemImage: "chevron.left")
                            .font(.subheadline.weight(.semibold))
                            .padding(.horizontal, 16)
                            .padding(.vertical, 10)
                            .background(.ultraThickMaterial, in: Capsule())
                            .shadow(radius: 6, y: 2)
                    }
                    .padding(.bottom, 20)
                    .transition(.move(edge: .bottom).combined(with: .opacity))
                }
            }
            .animation(.easeInOut(duration: 0.2), value: web.currentPath)

            VStack(spacing: 0) {
                HStack(spacing: 24) {
                    Toggle(isOn: $hideReels) {
                        Text("Hide Reels").font(.subheadline.weight(.semibold))
                    }
                    Toggle(isOn: $hideStories) {
                        Text("Hide Stories").font(.subheadline.weight(.semibold))
                    }
                }
                .tint(.pink)
                .padding(.horizontal, 20)
                .padding(.top, 10)

                if ScreenTimeManager.featureEnabled {
                    Divider().padding(.vertical, 8)

                    HStack {
                        Image(systemName: screenTime.blockEnabled ? "lock.fill" : "lock.open")
                            .foregroundStyle(screenTime.blockEnabled ? .pink : .secondary)
                        VStack(alignment: .leading, spacing: 1) {
                            Text("Real Instagram app")
                                .font(.subheadline.weight(.semibold))
                            Text(statusLine)
                                .font(.caption)
                                .foregroundStyle(.secondary)
                        }
                        Spacer()
                        if screenTime.blockEnabled {
                            Button("Unblock") { screenTime.blockEnabled = false }
                                .font(.subheadline)
                        }
                        Button(screenTime.blockEnabled ? "Edit" : "Set up") {
                            Task { await setUpTapped() }
                        }
                        .font(.subheadline.weight(.semibold))
                    }
                    .padding(.horizontal, 20)
                    .padding(.bottom, 10)
                }
            }
            .background(.bar)
        }
        .ignoresSafeArea(.keyboard)
        .familyActivityPicker(isPresented: $showPicker, selection: $screenTime.selection)
        .alert("Screen Time", isPresented: .constant(screenTime.lastError != nil)) {
            Button("OK") { screenTime.lastError = nil }
        } message: {
            Text(screenTime.lastError ?? "")
        }
    }

    private var statusLine: String {
        if !screenTime.isAuthorized { return "Needs Screen Time permission" }
        if screenTime.blockEnabled {
            let n = screenTime.selection.applicationTokens.count
            return n > 0 ? "Blocked — opens in Ippo Scroll (\(n) app\(n == 1 ? "" : "s"))"
                         : "On, but no apps chosen yet"
        }
        return "Not blocked"
    }

    private func setUpTapped() async {
        if !screenTime.isAuthorized {
            await screenTime.requestAuthorization()
        }
        guard screenTime.isAuthorized else { return }
        screenTime.blockEnabled = true
        showPicker = true
    }
}

#Preview {
    ContentView()
}
