import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

// project-store.js is a browser IIFE; load it with just enough globals to expose HOLO_STORE.
function loadStore() {
  const ls = { getItem: () => null, setItem() {}, removeItem() {} };
  const win = { localStorage: ls, HOLO_ENV: {} };
  const ctx = vm.createContext({ window: win, localStorage: ls, console, setTimeout, clearTimeout, URL });
  ctx.self = win; ctx.globalThis = ctx; ctx.global = win;
  vm.runInContext(fs.readFileSync(path.join(repo, "builder/project-store.js"), "utf8"), ctx, { filename: "project-store.js" });
  return win.HOLO_STORE || ctx.HOLO_STORE;
}
const STORE = loadStore();

function oldProject() {
  return {
    id: "p_old", name: "Old Cimulate project",
    project: { customerName: "Acme Wine" },
    mode: "simple",
    simple: { panel: "done", selected: ["cimulate", "clienteling"], answers: { general: { searchTerms: ["red wine"] }, cimulate: { note: "x" } } },
    apps: {
      slides: { enabled: true },
      clienteling: { enabled: true, config: { a: 1 } },
      cimulate: { enabled: true, expanded: false, extracted: true, _aiGenerated: true, config: { products: [{ id: "sku1" }] }, productImages: { sku1: "gcs:x" } },
    },
    retailCatalog: [{ id: "sku1", name: "Merlot" }],
    cxComponents: [
      { id: "cx_app_cimulate", name: "Cimulate search demo (Built app)", url: "/demo-apps/cimulate/?holo=t", _exportUrl: "../apps/cimulate/index.html", type: "app", _builtAppComponent: true, _builtAppId: "cimulate", linkedSlideIds: ["simple-cimulate"] },
      { id: "cx_app_clienteling", _builtAppComponent: true, _builtAppId: "clienteling" },
    ],
    slides: [
      { id: "simple-cimulate", title: "Cimulate search demo · Acme Wine", layout: "appConsoleIframe", appId: "cimulate", linkedCxComponentIds: ["cx_app_cimulate"], speakerNotes: "keep me" },
      { id: "simple-clienteling", layout: "appConsoleIframe", appId: "clienteling", linkedCxComponentIds: ["cx_app_clienteling"] },
    ],
  };
}

test("old cimulate project converts to retailCab with no stranded refs", () => {
  const s = STORE.migrateCimulateToRetailCab(oldProject());
  assert.equal(s.apps.cimulate, undefined);
  assert.equal(s.apps.retailCab.enabled, true);
  assert.equal(s.apps.clienteling.enabled, true);
  assert.deepEqual(s.simple.selected, ["retailCab", "clienteling"]);
  assert.equal(s.simple.answers.cimulate, undefined);
  assert.equal(s.simple.answers.general.cxContent, "no");
  assert.equal(s.simple.answers.general.cxAeo, "no");
  assert.equal(s.simple.answers.general.note, "x");
  assert.deepEqual(s.retailCatalog, [{ id: "sku1", name: "Merlot" }]);
  const cx = s.cxComponents.find((c) => c.id === "cx_app_retailCab");
  assert.ok(cx && cx._builtAppId === "retailCab");
  assert.deepEqual(cx.linkedSlideIds, ["simple-retailCab"]);
  const sl = s.slides.find((x) => x.id === "simple-retailCab");
  assert.ok(sl);
  assert.equal(sl.appId, "retailCab");
  assert.equal(sl.speakerNotes, "keep me");
  assert.deepEqual(sl.linkedCxComponentIds, ["cx_app_retailCab"]);
  assert.ok(!JSON.stringify(s).includes("cx_app_cimulate"));
  assert.ok(!s.slides.some((x) => x.appId === "cimulate"));
});

test("migration is idempotent", () => {
  const once = STORE.migrateCimulateToRetailCab(oldProject());
  const snap = JSON.stringify(once);
  assert.equal(JSON.stringify(STORE.migrateCimulateToRetailCab(once)), snap);
});

test("legacy apps.simulate alias and existing layer data are handled", () => {
  const p = oldProject();
  p.apps.simulate = p.apps.cimulate; delete p.apps.cimulate;
  p.cxLayers = { content: { status: "ready", data: { a: 1 } } };
  const s = STORE.migrateCimulateToRetailCab(p);
  assert.equal(s.apps.simulate, undefined);
  assert.equal(s.simple.answers.general.cxContent, "yes");
  assert.equal(s.simple.answers.general.cxAeo, "no");
});

test("existing retailCab component and slide are not duplicated", () => {
  const p = oldProject();
  p.apps.retailCab = { enabled: true };
  p.cxComponents.push({ id: "cx_app_retailCab", _builtAppComponent: true, _builtAppId: "retailCab", linkedSlideIds: ["simple-retailCab"] });
  p.slides.push({ id: "simple-retailCab", appId: "retailCab", layout: "appConsoleIframe" });
  p.simple.selected = ["cimulate", "retailCab"];
  const s = STORE.migrateCimulateToRetailCab(p);
  assert.equal(s.cxComponents.filter((c) => c.id === "cx_app_retailCab").length, 1);
  assert.equal(s.slides.filter((x) => x.id === "simple-retailCab").length, 1);
  assert.deepEqual(s.simple.selected, ["retailCab"]);
});

test("disabled/unused cimulate slice is dropped without enabling retailCab; non-cimulate projects untouched", () => {
  const s = STORE.migrateCimulateToRetailCab({ apps: { cimulate: { enabled: false }, retailCab: { enabled: false } } });
  assert.equal(s.apps.cimulate, undefined);
  assert.equal(s.apps.retailCab.enabled, false);
  const clean = { apps: { retailCab: { enabled: true } }, slides: [{ id: "a" }] };
  const snap = JSON.stringify(clean);
  assert.equal(JSON.stringify(STORE.migrateCimulateToRetailCab(clean)), snap);
  assert.equal(STORE.migrateCimulateToRetailCab(null), null);
});

test("zip exporter no longer ships cimulate", () => {
  const src = fs.readFileSync(path.join(repo, "builder/zip-exporter.js"), "utf8");
  assert.ok(!/demo-apps\/cimulate/.test(src));
});

test("signAssets re-signs gcs tokens in cxLayers.content.data.images", async () => {
  const ls = { getItem: () => null, setItem() {}, removeItem() {} };
  const win = { localStorage: ls, HOLO_ENV: {} };
  const fetchStub = async (_u, o) => {
    const paths = JSON.parse(o.body).paths;
    const urls = {}; paths.forEach((p) => { urls[p] = "https://storage.googleapis.com/b/" + p + "?X-Goog-Signature=fresh"; });
    return { ok: true, json: async () => ({ urls }) };
  };
  const ctx = vm.createContext({ window: win, localStorage: ls, console, setTimeout, clearTimeout, URL, fetch: fetchStub });
  ctx.self = win; ctx.globalThis = ctx; ctx.global = win;
  vm.runInContext(fs.readFileSync(path.join(repo, "builder/project-store.js"), "utf8"), ctx, { filename: "project-store.js" });
  const store = win.HOLO_STORE;
  const st = { cxLayers: { content: { status: "ready", data: { images: { "banner-anon": "gcs:ai/x.png", "product-1": "https://cdn.example/p.jpg" } } } } };
  await store.signAssets(st);
  assert.match(st.cxLayers.content.data.images["banner-anon"], /^https:\/\/storage\.googleapis\.com\/b\/ai\/x\.png\?X-Goog-Signature=fresh/);
  assert.equal(st.cxLayers.content.data.images["product-1"], "https://cdn.example/p.jpg");
});
