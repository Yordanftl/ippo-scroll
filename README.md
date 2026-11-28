# Ippo Scroll

An iOS Safari extension that turns Instagram Reels and Stories on or off.
Your feed, DMs, search and posting keep working — the doomscroll parts get a toggle.

Works on `instagram.com` in Safari on iPhone, iPad and Mac.

## What the toggles do

| Toggle | Hides |
|---|---|
| Hide Reels | The Reels tab (sidebar / bottom bar), Reels in the feed, "Reels" suggestion shelves, and blanks the `/reels/` page with a notice |
| Hide Stories | The story tray at the top of the feed |

Changes apply instantly, no page reload needed.

## Install on your iPhone

1. Open `safari/Ippo Scroll/Ippo Scroll.xcodeproj` in Xcode.
2. In Xcode → Settings → Accounts, sign in with your Apple ID (a free one works).
3. Select the project → **Ippo Scroll (iOS)** target → Signing & Capabilities → pick your Team.
4. Plug in your iPhone, select it as the destination, press Run.
5. On the iPhone: **Settings → Apps → Safari → Extensions → Ippo Scroll** → turn it on and allow it on instagram.com.
6. Use Instagram at `instagram.com` in Safari. Tap the puzzle-piece icon in the address bar to reach the toggles.

Note: with a free Apple ID the app stops working after 7 days — just press Run in Xcode again to renew it.

## Sharing with friends

The clean way is TestFlight: it needs a paid Apple Developer account ($99/year).
Archive the app in Xcode, upload to App Store Connect, add your friends as testers —
they get an invite link and install it like a normal app. Builds last 90 days.

## How it works

It's a standard WebExtension wrapped as a Safari app extension:

- `extension/content.css` hides elements using stable selectors (href patterns like
  `/reels/` and `/reel/`), never Instagram's obfuscated class names.
- `extension/content.js` handles the SPA navigation, marks the story tray (found via
  the canvas gradient rings Instagram draws around avatars) and "Reels" shelves, and
  listens for toggle changes from storage.
- `extension/popup.html` is the two-switch popup.

Heads-up: Instagram changes its markup regularly. If a toggle stops catching
something after an Instagram update, the selectors in `content.css` / `content.js`
are the place to look.

## Development

Run the functional test (loads the extension in headless Chrome for Testing against
an Instagram-like fixture page and flips the toggles through storage):

```sh
cd test && python3 -m http.server 8902 &
CFT_BIN=~/Library/Caches/ms-playwright/chromium-1234/chrome-mac-arm64/"Google Chrome for Testing.app"/Contents/MacOS/"Google Chrome for Testing" \
EXT_DIR=<copy of extension/ with manifest matches set to http://127.0.0.1/*> \
PROFILE_DIR=/tmp/ippo-test-profile \
node test/run-test.mjs
```

Regenerate the Xcode project after changing files in `extension/`:

```sh
xcrun safari-web-extension-converter extension --app-name "Ippo Scroll" \
  --bundle-identifier com.yordanftl.ipposcroll --swift \
  --project-location safari --no-open --force
```
