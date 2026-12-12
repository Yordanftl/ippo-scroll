// Ippo Scroll iOS app — injection engine test.
// Replicates exactly what WebView.swift does: prepend
//   window.__ippoSettings = {...};
// to inject.js and install it at document start (CDP equivalent of
// WKUserScript .atDocumentStart), then exercise window.ippoSet the way
// the native toggles do.
import { spawn } from "node:child_process";
import { readFileSync } from "node:fs";

const CFT = process.env.CFT_BIN;
const PROFILE = process.env.PROFILE_DIR;
const FIXTURE_URL = "http://127.0.0.1:8902/fixture.html";
const PORT = 9224;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const injectJS = readFileSync(new URL("../app/IppoScroll/inject.js", import.meta.url), "utf8");
const appSource = (settings) =>
  `window.__ippoSettings = ${JSON.stringify(settings)};\n` + injectJS;

const chrome = spawn(
  CFT,
  [
    "--headless=new",
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${PROFILE}`,
    "--no-first-run",
    "--no-default-browser-check",
    "about:blank",
  ],
  { stdio: "ignore" }
);
process.on("exit", () => chrome.kill("SIGKILL"));

async function waitForChrome() {
  for (let i = 0; i < 60; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/json/version`);
      if (r.ok) return;
    } catch {}
    await sleep(250);
  }
  throw new Error("Chrome for Testing did not start");
}
await waitForChrome();

const page = await (
  await fetch(`http://127.0.0.1:${PORT}/json/new?about:blank`, { method: "PUT" })
).json();
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });

let msgId = 0;
const pending = new Map();
const events = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) { pending.get(m.id)(m); pending.delete(m.id); }
  else if (m.method) events.push(m.method);
};
const send = (method, params = {}) => {
  const id = ++msgId;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((res) => pending.set(id, res));
};
async function evalPage(expression) {
  const r = await send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails));
  return r.result?.result?.value;
}
async function navigateAndWait(url) {
  events.length = 0;
  await send("Page.navigate", { url });
  for (let i = 0; i < 40 && !events.includes("Page.loadEventFired"); i++) await sleep(100);
  await sleep(800); // scan debounce settle
}

await send("Runtime.enable");
await send("Page.enable");

const PROBE = `JSON.stringify({
  cls: document.documentElement.className,
  navReels: getComputedStyle(document.getElementById('nav-reels')).display,
  navHome: getComputedStyle(document.querySelector('a[href="/"]')).display,
  reelArticle: getComputedStyle(document.getElementById('reel-article')).display,
  normalArticle: getComputedStyle(document.getElementById('normal-article')).display,
  tray: getComputedStyle(document.getElementById('tray')).display,
  trayMarked: document.getElementById('tray').classList.contains('ippo-story-tray'),
  shelf: getComputedStyle(document.getElementById('shelf')).display,
  appBanner: getComputedStyle(document.getElementById('appbanner')).display,
  appBannerMarked: document.getElementById('appbanner').classList.contains('ippo-app-banner'),
  appDialog: getComputedStyle(document.getElementById('appdialog')).display
})`;

const results = [];
const check = (name, cond) => {
  results.push([name, cond]);
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}`);
};

// --- Phase 1: app launches with both toggles ON ---
let script = await send("Page.addScriptToEvaluateOnNewDocument", {
  source: appSource({ hideReels: true, hideStories: true }),
});
await navigateAndWait(FIXTURE_URL);
let s = JSON.parse(await evalPage(PROBE));
console.log("launch (toggles on):", s);
check("reels nav tab hidden at launch", s.navReels === "none");
check("home nav tab visible", s.navHome !== "none");
check("reel article hidden", s.reelArticle === "none");
check("normal article visible", s.normalArticle !== "none");
check("story tray marked + hidden", s.trayMarked && s.tray === "none");
check("reels shelf hidden", s.shelf === "none");
check("app-store banner marked + hidden", s.appBannerMarked && s.appBanner === "none");
check("app-store dialog auto-dismissed", s.appDialog === "none");

// --- Phase 2: native toggle OFF -> window.ippoSet (WebView.updateUIView path) ---
await evalPage(`window.ippoSet({hideReels:false, hideStories:false})`);
await sleep(300);
s = JSON.parse(await evalPage(PROBE));
console.log("after ippoSet(false):", s);
check("reels visible after toggle off", s.navReels !== "none" && s.reelArticle !== "none");
check("stories visible after toggle off", s.tray !== "none");
check("shelf visible after toggle off", s.shelf !== "none");

// --- Phase 3: relaunch with toggles OFF persisted (AppStorage path) ---
await send("Page.removeScriptToEvaluateOnNewDocument", { identifier: script.result.identifier });
script = await send("Page.addScriptToEvaluateOnNewDocument", {
  source: appSource({ hideReels: false, hideStories: false }),
});
await navigateAndWait(FIXTURE_URL);
s = JSON.parse(await evalPage(PROBE));
console.log("relaunch (toggles off):", s);
check("reels visible on relaunch with toggle off", s.navReels !== "none" && s.reelArticle !== "none");
check("stories visible on relaunch with toggle off", s.tray !== "none");
check("no leftover hide classes", !s.cls.includes("ippo-hide"));

// --- Phase 4: single reel opened from DMs (/reel/abc/) with Hide Reels ON ---
await send("Page.removeScriptToEvaluateOnNewDocument", { identifier: script.result.identifier });
script = await send("Page.addScriptToEvaluateOnNewDocument", {
  source: appSource({ hideReels: true, hideStories: true }),
});
await navigateAndWait("http://127.0.0.1:8902/reel/abc/");
const REEL_PROBE = `JSON.stringify({
  player: getComputedStyle(document.getElementById('player')).display,
  suggestions: getComputedStyle(document.getElementById('suggestions')).display
})`;
s = JSON.parse(await evalPage(REEL_PROBE));
console.log("single reel page (toggles on):", s);
check("reel from DM stays playable", s.player !== "none");
check("suggested reels rail hidden under DM reel", s.suggestions === "none");

await evalPage(`window.ippoSet({hideReels:false})`);
await sleep(300);
s = JSON.parse(await evalPage(REEL_PROBE));
check("suggested reels return when toggle off", s.suggestions !== "none");

ws.close();
chrome.kill("SIGKILL");
const failed = results.filter(([, ok]) => !ok).length;
console.log(failed === 0 ? `\nALL ${results.length} CHECKS PASSED` : `\n${failed} CHECKS FAILED`);
process.exit(failed === 0 ? 0 : 1);
