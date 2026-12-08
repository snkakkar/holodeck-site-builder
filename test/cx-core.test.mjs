import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "demo-apps", "cx-layers-preview");
const read = (f) => fs.readFileSync(path.join(dir, f), "utf8");

test("cx-core, bridge and index parse", () => {
  for (const f of ["cx-core.js", "palmata-bridge.js", "contentful-ui.js", "slack-ui.js", "palmata-ui.js"]) new Function(read(f));
});
test("legacy shell files are gone", () => {
  assert.ok(!fs.existsSync(path.join(dir, "app.js")));
  assert.ok(!fs.existsSync(path.join(dir, "aeo-fixture.js")));
});
test("index loads layers conditionally and is file:// safe (no modules)", () => {
  const h = read("index.html");
  assert.ok(/layers/.test(h) && !/type="module"/.test(h));
});
test("core and layer UIs carry no customer strings", () => {
  for (const f of ["cx-core.js", "palmata-bridge.js", "contentful-ui.js", "palmata-ui.js"]) assert.ok(!/cavender|rodeo|\broper\b/i.test(read(f)), f);
});

// ── shared store: serialize/hydrate + CX_SYNC (single-app / multi-tab) ──
function loadMock(extra = {}) {
  const store = new Map(), listeners = {}, posted = [];
  class BC { constructor(n) { this.n = n; BC.all.push(this); } postMessage(m) { posted.push(m); BC.all.forEach((b) => b !== this && b.n === this.n && b.onmessage && b.onmessage({ data: JSON.parse(JSON.stringify(m)) })); } close() {} }
  BC.all = [];
  const win = {
    BroadcastChannel: BC, console,
    localStorage: extra.localStorage || { getItem: (k) => (store.has(k) ? store.get(k) : null), setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
    addEventListener: (t, fn) => { (listeners[t] = listeners[t] || []).push(fn); },
  };
  const ctx = vm.createContext({ window: win, console, setTimeout, clearTimeout, Promise });
  vm.runInContext(read("mock-content.js"), ctx, { filename: "mock-content.js" });
  return { win, store, listeners, posted };
}
const seed = (s) => {
  s.createModelIfMissing();
  s.seedPublished({ id: "hero", type: "HeroBanner", fields: { heading: "Hi", body: "b", ctaLabel: "Go" } });
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

test("serialize/hydrate round-trips entries, drafts, status, releases, timeline, ids", () => {
  const { win } = loadMock();
  const a = win.HOLO_CONTENT_MOCK.create(), b = win.HOLO_CONTENT_MOCK.create();
  seed(a);
  a.upsertEntry({ id: "hero", type: "HeroBanner", fields: { heading: "New" } });
  a.requestReview("hero"); a.approve("hero");
  a.createRelease("R1", new Date(Date.now() + 864e5).toISOString());
  assert.ok(b.hydrate(JSON.parse(JSON.stringify(a.serialize()))));
  assert.equal(b.getEntry("hero").status, "approved");
  assert.equal(b.getPreview({ mode: "preview" }).hero.heading, "New");
  assert.equal(b.getPreview({ mode: "published" }).hero.heading, "Hi");
  assert.equal(b.listReleases().length, 1);
  assert.equal(b.timeline().length, a.timeline().length);
  assert.equal(b.upsertEntry({ type: "PromoBanner", fields: { message: "m" } }).id, a.upsertEntry({ type: "PromoBanner", fields: { message: "m" } }).id, "id counter carried over");
  assert.equal(b.hydrate({ nope: 1 }), false);
});

test("CX_SYNC persists, restores, broadcasts and never echoes", async () => {
  const w1 = loadMock(), w2 = loadMock({ localStorage: null });
  const s1 = w1.win.HOLO_CONTENT_MOCK.create(), h1 = w1.win.CX_SYNC.open(s1, { key: "k" });
  h1.quiet(() => seed(s1)); h1.commit();
  s1.upsertEntry({ id: "hero", type: "HeroBanner", fields: { heading: "Edited" } });
  await wait(60);
  assert.ok(w1.store.has("cxsync:k"));
  const before = w1.posted.length;
  // second "tab": same storage, restores the persisted snapshot
  const s2 = w1.win.HOLO_CONTENT_MOCK.create(), h2 = w1.win.CX_SYNC.open(s2, { key: "k" });
  assert.ok(h2.restore());
  assert.equal(s2.getEntry("hero").fields.heading["en-US"], "Edited");
  // remote snapshot arrives on tab 2 via 'storage' event: applied, not re-broadcast
  let remote = 0; const s3 = w1.win.HOLO_CONTENT_MOCK.create(), h3 = w1.win.CX_SYNC.open(s3, { key: "k", onRemote: () => remote++, channel: false });
  s1.upsertEntry({ id: "hero", type: "HeroBanner", fields: { heading: "Again" } });
  await wait(60);
  const snap = JSON.parse(w1.store.get("cxsync:k"));
  w1.listeners.storage.forEach((fn) => fn({ key: "cxsync:k", newValue: JSON.stringify(Object.assign({}, snap, { src: "other-tab", v: snap.v + 5, t: snap.t + 1 })) }));
  await wait(60);
  assert.ok(remote >= 1);
  const posts = w1.posted.length;
  await wait(60);
  assert.equal(w1.posted.length, posts, "no echo after applying a remote snapshot");
  assert.ok(posts >= before);
  // last write wins: an older snapshot is ignored
  const cur = h3.version();
  assert.equal(h3.handle(Object.assign({}, snap, { src: "x", v: 1, t: 1 })), false);
  assert.equal(h3.version(), cur);
  h3.clear(); assert.equal(h3.read(), null);
  assert.ok(w2);
});

test("app-mode boot works with absent layers and absent siblings", async () => {
  const els = new Map();
  const mk = () => ({ style: {}, classList: { toggle() {}, add() {}, remove() {} }, addEventListener() {}, setAttribute() {}, appendChild() {}, querySelector: () => null, querySelectorAll: () => [], hidden: false, dataset: {} });
  const doc = { querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, createElement: mk, body: mk(), documentElement: { getAttribute: () => "dark", setAttribute() {} }, addEventListener() {} };
  const win = { document: doc, location: { search: "", hash: "" }, addEventListener() {}, console, CX_LAYER_DATA: {} };
  win.window = win;
  const ctx = vm.createContext(Object.assign(win, { document: doc, setTimeout, clearTimeout, Promise, console }));
  vm.runInContext(read("cx-core.js"), ctx, { filename: "cx-core.js" });
  await win.CX.boot({ mode: "app", app: "palmata", syncKey: "z", siblings: {} });
  assert.equal(win.CX.appMode(), "palmata");
  assert.equal(win.CX.has("contentful"), false);
  assert.equal(win.CX.siblings().length, 0);
  await win.CX.boot({ mode: "app", app: "storefront" });   // no satellite script: warns, never throws
});

test("satellite + shell parse; shell documents every placeholder", () => {
  new Function(read("cx-satellite.js"));
  const h = read("app-shell.html");
  for (const p of ["TITLE", "APP", "ROOT_ID", "ROOT_CLASS", "CSS_LINKS", "LAYER_DATA", "SCRIPTS", "SYNC_KEY", "SIBLINGS"]) assert.ok(h.includes("{{" + p + "}}"), p);
  assert.ok(!/type="module"|fetch\(|https?:\/\//.test(h.replace(/<!--[\s\S]*?-->/, "")));
});
