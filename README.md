# Ippo Scroll

Instagram without Reels and Stories — as a **standalone iPhone app** or a **browser extension**.

Instagram doesn't give you a switch for Reels or Stories, and iOS doesn't let one app modify another. Ippo Scroll hides the parts built for endless scrolling while keeping your feed, DMs, search and posting intact. Changes apply instantly, no reload needed.

## What it blocks

| Feature | What gets hidden |
|---|---|
| **Reels** | The Reels tab (sidebar / bottom bar), Reels in the feed, "Reels" suggestion shelves, and the `/reels/` page (shows a notice instead) |
| **Suggested scroll under DM reels** | When someone sends you a reel, the reel still plays — the "Suggested Reels" rail underneath is hidden |
| **App-store nags** | "Open in App" banners and App-Store redirect dialogs (plus silent interception of native-app redirects in the iOS app) |
| **Stories** *(optional toggle)* | The story tray at the top of the feed |

## Two ways to use it

| | Standalone iPhone app | Browser extension |
|---|---|---|
| **Where it runs** | Its own app icon on your home screen | Safari on iPhone, iPad & Mac; Chrome / Edge / Brave on desktop |
| **How you browse** | Instagram inside Ippo Scroll | `instagram.com` in your normal browser |
| **Controls** | Native switches + top bar + pull-to-refresh | Toolbar popup with two switches |
| **Extra** | Optional Screen Time shield for the real Instagram app | Zero container setup on desktop Chrome |

Everything lives in this repo:

- `app/` — the standalone iOS app (SwiftUI + WKWebView + injection engine)
- `extension/` — the browser extension (Manifest V3)
- `safari/` — the Xcode wrapper that turns `extension/` into a Safari app extension
- `test/` — automated browser tests for both engines

---

## Install as a browser extension

### Option A: Safari (iPhone, iPad, or Mac)

Safari extensions ship inside a small container app. The `safari/` project builds that container for you:

1. Open `safari/Ippo Scroll/Ippo Scroll.xcodeproj` in Xcode.
2. Sign in with an Apple ID (Xcode → Settings → Accounts; a free one works).
3. Select the **Ippo Scroll (iOS)** or **Ippo Scroll (macOS)** target → Signing & Capabilities → pick your Team.
4. **On iPhone/iPad:** select your device and press Run. Then on the device go to **Settings → Apps → Safari → Extensions → Ippo Scroll**, turn it on, and allow it on `instagram.com`.
5. **On Mac:** press Run (or build & launch the Mac app once). Then in Safari go to **Settings → Extensions → Ippo Scroll**, enable it, and allow it on `instagram.com`.
6. Visit `instagram.com` in Safari. Open the extension's popup from Safari's extensions menu (puzzle-piece icon) to flip **Hide Reels** and **Hide Stories**.

*With a free Apple ID, the container app needs to be re-run from Xcode every 7 days.*

### Option B: Chrome, Edge, or Brave on desktop (no Xcode)

1. Clone or download this repo and unzip it.
2. Open your browser's extensions page (`chrome://extensions`, `edge://extensions`, or `brave://extensions`).
3. Turn on **Developer mode** (top-right corner).
4. Click **Load unpacked** and select the **`extension`** folder inside the repo (the one containing `manifest.json`).
5. Pin **Ippo Scroll** to the toolbar and open `instagram.com`. Click the extension icon to toggle Reels and Stories.

---

## Install the standalone iPhone app

1. Open `app/IppoScroll.xcodeproj` in Xcode.
2. Sign in with your Apple ID (a free one works).
3. Select the **IppoScroll** target → Signing & Capabilities → pick your Team.
4. Plug in your iPhone, select it as the destination, press Run.
5. Open Ippo Scroll, log into Instagram once — you're set.

*With a free Apple ID the app stops working after 7 days — press Run in Xcode again to renew it. To share with friends, use TestFlight (requires a paid Apple Developer account).*

### Optional: block the real Instagram app (Screen Time shield)

Ippo Scroll also includes a Screen Time shield that covers the real Instagram app and points you back to Ippo Scroll (`ScreenTimeManager.swift` + the `ShieldConfig` / `ShieldAction` extensions).

It ships **disabled** because Apple's Family Controls entitlement can't be signed with free accounts. To enable it: enroll in the paid Apple Developer Program, restore `CODE_SIGN_ENTITLEMENTS = IppoScroll/IppoScroll.entitlements` in the app target's build configs, set `ScreenTimeManager.featureEnabled = true`, and request Apple's Family Controls (Distribution) approval if you plan to share via TestFlight.

---

## Version history

- **1.1.0** — Reels opened from DMs or links (`/reel/<id>/`) stay playable while the suggested-reels rail underneath is hidden (app + extension). Native top bar, "Back to Messages" button, and pull-to-refresh in the iOS app. Extension parity: app-store banner/dialog blocking.
- **1.0.0** — Reels & Stories toggles, SPA-aware DOM scanning, and the Screen Time shield code for the real Instagram app.

## How it works

Instagram rotates obfuscated CSS class names constantly, so nothing here depends on them:

- **Reels:** hidden via stable URL patterns (`a[href^="/reels/"]`, `article:has(a[href*="/reel/"])`) and visible "Reels" shelf headers.
- **Stories:** found via the `<canvas>` gradient rings Instagram draws around story avatars; the innermost container holding several rings is the tray.
- **DM reels:** on `/reel/<id>/` pages, any other `/reel/` link's container gets hidden while the active `<video>` player is left alone.
- **Toggles:** classes on `<html>` (`extension/content.css` for the extension, injected CSS in `app/IppoScroll/inject.js` for the app) so changes apply instantly.

If an Instagram update breaks a rule, the selectors in `extension/content.js` and `app/IppoScroll/inject.js` are the place to look.

## Development & tests

Both engines run in automated tests against Instagram-like fixture pages in headless Chrome for Testing:

```sh
cd test && python3 -m http.server 8902 &
CFT_BIN=~/Library/Caches/ms-playwright/chromium-1234/chrome-mac-arm64/"Google Chrome for Testing.app"/Contents/MacOS/"Google Chrome for Testing" \
PROFILE_DIR=/tmp/ippo-app-test-profile \
node test/run-app-test.mjs
```

- `test/run-app-test.mjs` — replicates the app's exact WKUserScript injection and `window.ippoSet` toggle path, including the DM-reel page
- `test/run-test.mjs` — loads the extension (with a temporary localhost match pattern in its manifest) and exercises the storage toggles

Regenerate the Safari Xcode project after changing files in `extension/`:

```sh
xcrun safari-web-extension-converter extension --app-name "Ippo Scroll" \
  --bundle-identifier com.yordanftl.ipposcroll --swift \
  --project-location safari --no-open --force
```
