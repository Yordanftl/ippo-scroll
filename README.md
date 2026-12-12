# Ippo Scroll

An iPhone app that turns Instagram Reels and Stories on or off.
Your feed, DMs, search and posting keep working — the doomscroll parts get a switch.

It's your own Instagram app: a native SwiftUI shell around instagram.com with an
injection engine that hides Reels and Stories. Your login persists between launches.

## What the switches do

| Switch | Hides |
|---|---|
| Hide Reels | The Reels tab, Reels in the feed, "Reels" suggestion shelves, and blanks the `/reels/` page with a notice |
| Hide Stories | The story tray at the top of the feed |

Changes apply instantly, no reload needed. Links that leave Instagram open in Safari.

## Blocking the real Instagram app

Ippo Scroll can also block the real Instagram app with Apple's Screen Time API —
the same thing SocialLite does. Tap **Set up** next to "Real Instagram app",
grant Screen Time permission, and pick Instagram in Apple's app picker. From then
on, opening the real Instagram app shows an Ippo Scroll shield instead, and the
button closes it — so the only working Instagram on the phone is the Reels-free
one in Ippo Scroll.

Heads-up: this uses Apple's Family Controls entitlement, which free ("Personal
Team") accounts cannot sign. The entitlement is currently **disabled** (one line
in `project.pbxproj`: `CODE_SIGN_ENTITLEMENTS`) so the app runs on a free
account; the Screen Time code is all still there. To enable: enroll in the paid
Apple Developer Program, restore `CODE_SIGN_ENTITLEMENTS =
IppoScroll/IppoScroll.entitlements` in the app target's two build configs, and
request Apple's Family Controls (Distribution) approval for TestFlight/App Store.

## Install on your iPhone

1. Open `app/IppoScroll.xcodeproj` in Xcode.
2. In Xcode → Settings → Accounts, sign in with your Apple ID (a free one works).
3. Select the **IppoScroll** target → Signing & Capabilities → pick your Team.
4. Plug in your iPhone, select it as the destination, press Run.
5. Open Ippo Scroll on the phone, log into Instagram once — you're set.

Note: with a free Apple ID the app stops working after 7 days — press Run in
Xcode again to renew it.

## Sharing with friends

The clean way is TestFlight: it needs a paid Apple Developer account ($99/year).
Archive the app in Xcode, upload to App Store Connect, add friends as testers —
they get an invite link and install it like a normal app. Builds last 90 days.

## How it works

- `app/IppoScroll/WebView.swift` — WKWebView loading instagram.com, with the
  injection engine installed at document start and a navigation policy that
  keeps Instagram in-app and hands external links to Safari.
- `app/IppoScroll/inject.js` — the engine. Keys on stable signals (href patterns
  like `/reels/` and `/reel/`, "Reels" shelf headers, canvas story rings), never
  Instagram's obfuscated class names. The native switches call `window.ippoSet`.
- `app/IppoScroll/ContentView.swift` — the two native switches, persisted with
  `@AppStorage`, plus the "Real Instagram app" block setup.
- `app/IppoScroll/ScreenTimeManager.swift` — FamilyControls authorization and the
  ManagedSettings shield applied to the picked apps.
- `app/ShieldConfig/` + `app/ShieldAction/` — the two app extensions that draw the
  shield screen over the blocked app and handle its button.

Heads-up: Instagram changes its markup regularly. If a switch stops catching
something after an Instagram update, `inject.js` is the place to look.

## Version history

- **1.1.0** — Reels opened from DMs or links (`/reel/<id>/`) stay playable, but
  the "Suggested Reels" rail underneath is hidden so you can watch what a friend
  sent without getting pulled into an endless scroll. Adds a native "Back to
  Messages" button, a native top bar with reload + loading indicator, and
  pull-to-refresh.
- **1.0.0** — Reels & Stories toggles, app-store banner/dialog blocking, silent
  interception of native-app redirects, and a Screen Time shield for the real
  Instagram app (disabled by default pending a paid developer entitlement).

## Also in this repo: the Safari extension

`extension/` + `safari/` hold the original Safari Web Extension version (same
engine, works in Safari instead of its own app). Kept in case you ever want it.

## Development

Run the app-engine test (replicates the exact WKUserScript injection and toggle
path against an Instagram-like fixture page in headless Chrome for Testing):

```sh
cd test && python3 -m http.server 8902 &
CFT_BIN=~/Library/Caches/ms-playwright/chromium-1234/chrome-mac-arm64/"Google Chrome for Testing.app"/Contents/MacOS/"Google Chrome for Testing" \
PROFILE_DIR=/tmp/ippo-app-test-profile \
node test/run-app-test.mjs
```

The extension version has its own harness: `test/run-test.mjs`.

Regenerate the extension's Xcode project after changing files in `extension/`:

```sh
xcrun safari-web-extension-converter extension --app-name "Ippo Scroll" \
  --bundle-identifier com.yordanftl.ipposcroll --swift \
  --project-location safari --no-open --force
```
