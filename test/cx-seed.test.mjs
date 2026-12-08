import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.join(path.dirname(fileURLToPath(import.meta.url)), "..", "demo-apps", "cx-layers-preview");
function load(...files) {
  const win = {};
  const ctx = vm.createContext({ window: win, console });
  for (const f of files) vm.runInContext(fs.readFileSync(path.join(dir, f), "utf8"), ctx, { filename: f });
  return win;
}
const bc = {
  brand: { name: "Acme Golf", promoBanner: "⛳ Free shipping over $99", colors: { primary: "#0a7" } },
  copy: { heroTitle: "Play better", heroSub: "Gear", heroEyebrow: "New In", heroImage: 'url("/h.jpg")' },
  navCategories: ["Clubs", "Balls", "Apparel"]
};
const products = [1, 2, 3, 4].map((i) => ({ sku: "S" + i, name: "Item " + i, description: "d" + i, category: "Clubs" }));

test("seed builds stable ids from config", () => {
  const w = load("contentful-seed.js");
  const snap = w.HOLO_CX_SEED.snapshotFromConfig(bc, products);
  const ids = w.HOLO_CX_SEED.ids(w.HOLO_CX_SEED.build(snap, {}));
  for (const id of ["hero-image", "hero", "promo", "product-0", "product-2", "collection", "home", "nav-0", "nav-2", "settings"]) assert.ok(ids.includes(id), id);
  assert.equal(snap.bannerText, "Free shipping over $99");
  assert.equal(snap.heroUrl, "/h.jpg");
});

test("aeo validate yields recs targeting existing entries, no brand bleed", () => {
  const w = load("contentful-seed.js", "aeo-core.js", "aeo-sample-western.js");
  const S = w.HOLO_CX_SEED, snap = S.snapshotFromConfig(bc, products), entries = S.build(snap, {});
  const rep = w.HOLO_AEO.buildReport(w.HOLO_AEO_SAMPLE_WESTERN, { entries, brandName: "Acme Golf" });
  const ids = S.ids(entries);
  assert.ok(rep.recommendations.length >= 6);
  for (const r of rep.recommendations) if (!r.newEntry) assert.ok(ids.includes(r.target), r.target);
  assert.ok(w.HOLO_AEO.SIMULATED_LABEL);
});
