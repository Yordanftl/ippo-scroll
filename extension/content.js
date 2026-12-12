/* Ippo Scroll — content script.
 * Hides Instagram Reels and Stories on instagram.com, controlled by
 * two toggles stored in chrome.storage.local (set from the popup).
 *
 * Design notes:
 * - Defaults are applied to <html> synchronously at document_start so
 *   there is no flash of Reels/Stories before storage loads.
 * - Instagram is an SPA with obfuscated, frequently-rotated class names,
 *   so we key on stable signals: href patterns (/reels/, /reel/),
 *   visible "Reels" shelf headers, and the <canvas> gradient rings
 *   Instagram draws around story avatars.
 */
(() => {
  "use strict";

  const DEFAULTS = { hideReels: true, hideStories: true };
  let settings = { ...DEFAULTS };
  const root = document.documentElement;

  /* Optimistic defaults — classes go on before storage responds. */
  root.classList.add("ippo-hide-reels", "ippo-hide-stories");

  function applyClasses() {
    root.classList.toggle("ippo-hide-reels", settings.hideReels);
    root.classList.toggle("ippo-hide-stories", settings.hideStories);
    root.classList.toggle(
      "ippo-on-reels",
      location.pathname.startsWith("/reels")
    );
    ensureBlockedNotice();
  }

  /* ---------- storage ---------- */

  chrome.storage.local.get(DEFAULTS, (stored) => {
    settings = { ...DEFAULTS, ...stored };
    applyClasses();
    scan();
  });

  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== "local") return;
    if (changes.hideReels) settings.hideReels = changes.hideReels.newValue;
    if (changes.hideStories) settings.hideStories = changes.hideStories.newValue;
    applyClasses();
  });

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
   * playable, but hide every other reel link's container so the
   * "Suggested Reels" rail can't pull the user into an endless scroll. */
  function markSingleReelSuggestions() {
    if (!location.pathname.startsWith("/reel/")) return;
    const links = document.querySelectorAll('main a[href^="/reel/"]');
    for (const a of links) {
      const href = a.getAttribute("href") || "";
      if (location.pathname.startsWith(href)) continue;
      let el = a.parentElement;
      let depth = 0;
      while (el && el !== document.body && depth < 6) {
        if (el.querySelector("video")) break;
        if (el.offsetHeight > 0 && el.offsetHeight <= 500) {
          el.classList.add("ippo-reels-shelf");
          break;
        }
        el = el.parentElement;
        depth++;
      }
    }
  }

  /* "Open in App" banners and App-Store dialogs. */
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

  /* Stories tray: Instagram renders a canvas gradient ring around every
   * story avatar. Find the innermost container holding several rings
   * (but no feed article) — that is the tray. */
  function markStoryTrays() {
    const canvases = document.querySelectorAll("main canvas");
    for (const canvas of canvases) {
      let el = canvas.parentElement;
      let depth = 0;
      while (el && el !== document.body && depth < 15) {
        if (el.querySelector("article")) break; // climbed into the feed — stop
        if (el.querySelectorAll("canvas").length >= 3) {
          el.classList.add("ippo-story-tray");
          break;
        }
        el = el.parentElement;
        depth++;
      }
    }
  }

  /* "Reels" suggestion shelves in the feed: a header whose entire text is
   * "Reels", inside a section that is NOT a feed post. */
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
    const shouldShow =
      settings.hideReels && location.pathname.startsWith("/reels");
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
        "Ippo Scroll is hiding Reels. Flip the toggle in the extension popup if you want them back.";
      notice.append(title, sub);
      (document.body || root).appendChild(notice);
    } else if (!shouldShow && notice) {
      notice.remove();
    }
  }

  applyClasses();
})();
