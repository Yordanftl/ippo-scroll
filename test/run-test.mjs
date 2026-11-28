// Ippo Scroll functional test: loads the extension in headless Chrome for
// Testing, opens the Instagram-like fixture page, and asserts that Reels
// and Stories are hidden by default and that toggling storage brings them
// back (the exact path the popup uses).
import { spawn } from "node:child_process";

const CFT = process.env.CFT_BIN;
const EXT_DIR = process.env.EXT_DIR;
const PROFILE = process.env.PROFILE_DIR;
const FIXTURE_URL = "http://127.0.0.1:8902/fixture.html";
const PORT = 9223;

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const chrome = spawn(
  CFT,
  [
    "--headless=new",
    `--remote-debugging-port=${PORT}`,
    `--user-data-dir=${PROFILE}`,
    `--load-extension=${EXT_DIR}`,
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

// Confirm the extension actually loaded (service worker / content script registration)
const targets = await (await fetch(`http://127.0.0.1:${PORT}/json/list`)).json();

const page = await (
  await fetch(`http://127.0.0.1:${PORT}/json/new?${FIXTURE_URL}`, { method: "PUT" })
).json();

const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => {
  ws.onopen = res;
  ws.onerror = rej;
});

let msgId = 0;
const pending = new Map();
const contexts = [];
ws.onmessage = (ev) => {
  const m = JSON.parse(ev.data);
  if (m.id && pending.has(m.id)) {
    pending.get(m.id)(m);
    pending.delete(m.id);
  } else if (m.method === "Runtime.executionContextCreated") {
    contexts.push(m.params.context);
  }
};
function send(method, params = {}) {
  const id = ++msgId;
  ws.send(JSON.stringify({ id, method, params }));
  return new Promise((res) => pending.set(id, res));
}
async function evalIn(contextId, expression) {
  const r = await send("Runtime.evaluate", {
    expression,
    contextId,
    awaitPromise: true,
    returnByValue: true,
  });
  if (r.result?.exceptionDetails) throw new Error(JSON.stringify(r.result.exceptionDetails));
  return r.result?.result?.value;
}

await send("Runtime.enable");
await send("Page.enable");
await sleep(2000); // content script + 300ms scan debounce settle

console.log(
  "contexts:",
  contexts.map((c) => ({ id: c.id, origin: c.origin, name: c.name, aux: c.auxData }))
);
const pageCtx = contexts.find((c) => c.auxData?.isDefault === true);
// Content scripts live in an isolated world: same origin as the page,
// but auxData.isDefault === false.
const extCtx = contexts.find(
  (c) => c.auxData?.isDefault === false || c.origin?.startsWith("chrome-extension")
);
if (!pageCtx) throw new Error("no page context found");
if (!extCtx) throw new Error("extension content-script context not found — extension did not load");

const PROBE = `JSON.stringify({
  cls: document.documentElement.className,
  navReels: getComputedStyle(document.getElementById('nav-reels')).display,
  navHome: getComputedStyle(document.querySelector('a[href="/"]')).display,
  reelArticle: getComputedStyle(document.getElementById('reel-article')).display,
  normalArticle: getComputedStyle(document.getElementById('normal-article')).display,
  tray: getComputedStyle(document.getElementById('tray')).display,
  trayMarked: document.getElementById('tray').classList.contains('ippo-story-tray'),
  shelf: getComputedStyle(document.getElementById('shelf')).display,
  shelfMarked: document.getElementById('shelf').classList.contains('ippo-reels-shelf')
})`;

const results = [];
function check(name, cond) {
  results.push([name, cond]);
  console.log(`${cond ? "PASS" : "FAIL"}  ${name}`);
}

// --- Phase 1: defaults (both toggles ON = hidden) ---
let s = JSON.parse(await evalIn(pageCtx.id, PROBE));
console.log("state (defaults):", s);
check("html has ippo-hide-reels", s.cls.includes("ippo-hide-reels"));
check("html has ippo-hide-stories", s.cls.includes("ippo-hide-stories"));
check("reels nav tab hidden", s.navReels === "none");
check("home nav tab still visible", s.navHome !== "none");
check("reel article hidden", s.reelArticle === "none");
check("normal article still visible", s.normalArticle !== "none");
check("story tray marked + hidden", s.trayMarked && s.tray === "none");
check("reels shelf marked + hidden", s.shelfMarked && s.shelf === "none");

// --- Phase 2: toggle OFF via storage (the popup's code path) ---
await evalIn(
  extCtx.id,
  `new Promise(r => chrome.storage.local.set({hideReels:false, hideStories:false}, r))`
);
await sleep(700);
s = JSON.parse(await evalIn(pageCtx.id, PROBE));
console.log("state (toggles off):", s);
check("reels nav tab visible after toggle off", s.navReels !== "none");
check("reel article visible after toggle off", s.reelArticle !== "none");
check("story tray visible after toggle off", s.tray !== "none");
check("reels shelf visible after toggle off", s.shelf !== "none");

// --- Phase 3: toggle back ON ---
await evalIn(
  extCtx.id,
  `new Promise(r => chrome.storage.local.set({hideReels:true, hideStories:true}, r))`
);
await sleep(700);
s = JSON.parse(await evalIn(pageCtx.id, PROBE));
check("reels hidden again after re-enable", s.navReels === "none" && s.reelArticle === "none");
check("stories hidden again after re-enable", s.tray === "none");

ws.close();
chrome.kill("SIGKILL");
const failed = results.filter(([, ok]) => !ok).length;
console.log(failed === 0 ? `\nALL ${results.length} CHECKS PASSED` : `\n${failed} CHECKS FAILED`);
process.exit(failed === 0 ? 0 : 1);
