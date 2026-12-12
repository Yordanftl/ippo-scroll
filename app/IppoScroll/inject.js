/* Ippo Scroll — injection engine for the iOS app (WKWebView user script).
 * Runs at document start on every frame. The app prepends:
 *   window.__ippoSettings = {hideReels: bool, hideStories: bool};
 * before this file, and calls window.ippoSet({...}) when a toggle changes.
 *
 * Same engine as the Safari extension's content.js, minus chrome.* APIs:
 * key on stable signals (href patterns, "Reels" shelf headers, canvas
 * story rings), never Instagram's obfuscated class names.
 */
(() => {
  "use strict";

  /* WKUserScript .atDocumentStart can fire before <html> exists —
   * wait for the root element instead of crashing on null. */
  if (!document.documentElement) {
    const timer = setInterval(() => {
      if (document.documentElement) {
        clearInterval(timer);
        main(document.documentElement);
      }
    }, 0);
    return;
  }
  main(document.documentElement);

  function main(root) {
  const DEFAULTS = { hideReels: true, hideStories: true };
  let settings = { ...DEFAULTS, ...(window.__ippoSettings || {}) };

  /* ---------- injected stylesheet ---------- */

  const CSS = `
    html.ippo-hide-reels a[href^="/reels/"] { display: none !important; }
    html.ippo-hide-reels article:has(a[href*="/reel/"]) { display: none !important; }
    html.ippo-hide-reels .ippo-reels-shelf { display: none !important; }
    html.ippo-hide-reels.ippo-on-reels main { display: none !important; }
    html.ippo-hide-stories .ippo-story-tray { display: none !important; }
    #ippo-blocked {
      position: fixed; inset: 0; z-index: 2147483647;
      display: flex; flex-direction: column; align-items: center; justify-content: center;
      gap: 12px; background: #000; color: #fafafa;
      font-family: -apple-system, BlinkMacSystemFont, sans-serif;
      text-align: center; padding: 24px;
    }
    #ippo-blocked .ippo-blocked-title { font-size: 22px; font-weight: 700; }
    #ippo-blocked .ippo-blocked-sub { font-size: 14px; color: #a8a8a8; max-width: 320px; }

    /* App-store nags: banners/dialogs pushing the native app */
    .ippo-app-banner, .ippo-app-dialog { display: none !important; }

    /* Native-app feel: no text selection / callouts, except in inputs */
    body { -webkit-user-select: none; -webkit-touch-callout: none; }
    input, textarea, [contenteditable] { -webkit-user-select: text !important; }
  `;
  const style = document.createElement("style");
  style.textContent = CSS;
  (document.head || root).appendChild(style);

  /* Optimistic defaults — classes go on before anything renders. */
  root.classList.add("ippo-hide-reels", "ippo-hide-stories");

  function applyClasses() {
    root.classList.toggle("ippo-hide-reels", settings.hideReels);
    root.classList.toggle("ippo-hide-stories", settings.hideStories);
    root.classList.toggle("ippo-on-reels", location.pathname.startsWith("/reels"));
    ensureBlockedNotice();
  }

  /* ---------- live toggle entry point called from native code ---------- */

  window.ippoSet = (next) => {
    settings = { ...settings, ...next };
    applyClasses();
    scan();
  };

  /* ---------- SPA navigation ---------- */

  let lastPath = location.pathname;
  window.addEventListener("popstate", () => {
    lastPath = location.pathname;
    applyClasses();
  });

  /* ---------- DOM scanning (Instagram injects content lazily) ---------- */

  let scanTimer = null;
  function scheduleScan() {
    if (scanTimer) return;
    scanTimer = setTimeout(() => {
      scanTimer = null;
      scan();
    }, 300);
  }

  const observer = new MutationObserver((mutations) => {
    if (location.pathname !== lastPath) {
      lastPath = location.pathname;
      applyClasses();
      scheduleScan();
    }
    for (const m of mutations) {
      if (m.addedNodes.length) {
        scheduleScan();
        return;
      }
    }
  });
  observer.observe(root, { childList: true, subtree: true });

  function scan() {
    if (settings.hideStories) markStoryTrays();
    if (settings.hideReels) {
      markReelsShelves();
      markSingleReelSuggestions();
    }
    markAppNags();
  }

  /* Single reel opened from a DM or a link (/reel/<id>/): keep the reel
   * itself playable, but hide every other reel link's container so the
   * "Suggested Reels" rail can't pull the user into an endless scroll. */
  function markSingleReelSuggestions() {
    if (!location.pathname.startsWith("/reel/")) return;
    const links = document.querySelectorAll('main a[href^="/reel/"]');
    for (const a of links) {
      const href = a.getAttribute("href") || "";
      if (location.pathname.startsWith(href)) continue; // the reel being watched
      let el = a.parentElement;
      let depth = 0;
      while (el && el !== document.body && depth < 6) {
        if (el.querySelector("video")) break; // never hide the active player
        if (el.offsetHeight > 0 && el.offsetHeight <= 500) {
          el.classList.add("ippo-reels-shelf");
          break;
        }
        el = el.parentElement;
        depth++;
      }
    }
  }

  /* "Open in App" banners and App-Store dialogs: find links to the App
   * Store, mark their banner-sized container, and auto-dismiss dialogs
   * that push the native app. */
  function markAppNags() {
    const links = document.querySelectorAll(
      'a[href*="apps.apple.com"], a[href*="itunes.apple.com"], a[href*="/download"]'
    );
    for (const a of links) {
      const dialog = a.closest('div[role="dialog"]');
      if (dialog) {
        dialog.classList.add("ippo-app-dialog");
        continue;
      }
      let el = a.parentElement;
      let depth = 0;
      while (el && el !== document.body && depth < 6) {
        if (el.querySelector("main") || el.querySelector("article")) break;
        if (el.offsetHeight > 0 && el.offsetHeight <= 220) {
          el.classList.add("ippo-app-banner");
          break;
        }
        el = el.parentElement;
        depth++;
      }
    }
  }

  /* Stories tray: canvas gradient rings around story avatars — the
   * innermost container holding several rings (but no feed article)
   * is the tray. */
  function markStoryTrays() {
    const canvases = document.querySelectorAll("main canvas");
    for (const canvas of canvases) {
      let el = canvas.parentElement;
      let depth = 0;
      while (el && el !== document.body && depth < 15) {
        if (el.querySelector("article")) break;
        if (el.querySelectorAll("canvas").length >= 3) {
          el.classList.add("ippo-story-tray");
          break;
        }
        el = el.parentElement;
        depth++;
      }
    }
  }

  /* "Reels" suggestion shelves: header whose entire text is "Reels",
   * inside a section that is not a feed post. */
  function markReelsShelves() {
    const candidates = document.querySelectorAll("main span, main h2, main h3");
    for (const el of candidates) {
      if (el.children.length > 0) continue;
      if (el.textContent.trim() !== "Reels") continue;
      const shelf = el.closest("section") || el.closest("div[class]");
      if (shelf && !shelf.querySelector("article")) {
        shelf.classList.add("ippo-reels-shelf");
      }
    }
  }

  /* ---------- /reels/ direct-visit notice ---------- */

  function ensureBlockedNotice() {
    const shouldShow = settings.hideReels && location.pathname.startsWith("/reels");
    let notice = document.getElementById("ippo-blocked");
    if (shouldShow && !notice) {
      notice = document.createElement("div");
      notice.id = "ippo-blocked";
      const title = document.createElement("div");
      title.className = "ippo-blocked-title";
      title.textContent = "Reels are off";
      const sub = document.createElement("div");
      sub.className = "ippo-blocked-sub";
      sub.textContent =
        "Ippo Scroll is hiding Reels. Flip the switch below if you want them back.";
      notice.append(title, sub);
      (document.body || root).appendChild(notice);
    } else if (!shouldShow && notice) {
      notice.remove();
    }
  }

  applyClasses();
  scan();
  }
})();
