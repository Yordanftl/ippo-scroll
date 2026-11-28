import SwiftUI

@main
struct IppoScrollApp: App {
    var body: some Scene {
        WindowGroup {
            ContentView()
                .onOpenURL { _ in
                    // Deep link from the shield screen — the app already
                    // shows the Instagram wrapper, nothing else to do.
                }
        }
    }
}
