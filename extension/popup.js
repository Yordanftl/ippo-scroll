/* Ippo Scroll — popup: two toggles backed by chrome.storage.local. */
(() => {
  "use strict";

  const DEFAULTS = { hideReels: true, hideStories: true };
  const keys = Object.keys(DEFAULTS);

  chrome.storage.local.get(DEFAULTS, (stored) => {
    for (const key of keys) {
      const input = document.getElementById(key);
      input.checked = stored[key] !== false;
      input.addEventListener("change", () => {
        chrome.storage.local.set({ [key]: input.checked });
      });
    }
  });
})();
