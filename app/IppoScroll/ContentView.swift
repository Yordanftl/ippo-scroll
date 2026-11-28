import SwiftUI

struct ContentView: View {
    @AppStorage("hideReels") private var hideReels = true
    @AppStorage("hideStories") private var hideStories = true

    var body: some View {
        VStack(spacing: 0) {
            WebView(hideReels: $hideReels, hideStories: $hideStories)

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
            .padding(.vertical, 10)
            .background(.bar)
        }
        .ignoresSafeArea(.keyboard)
    }
}

#Preview {
    ContentView()
}
