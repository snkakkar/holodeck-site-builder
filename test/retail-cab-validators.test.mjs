import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const win = {};
const ctx = vm.createContext({ window: win, console });
ctx.self = win; ctx.globalThis = ctx;
vm.runInContext(fs.readFileSync(path.join(repo, "builder/retail-cab-config-generator.js"), "utf8"), ctx, { filename: "retail-cab-config-generator.js" });
const GEN = win.HOLO_RETAILCABGEN;
const V = GEN.validators;
const eq = (a, b) => assert.deepEqual(JSON.parse(JSON.stringify(a)), b);

const P = (id, name, family, category, description = "", priceTier = "mid") =>
  ({ id, name, family, category, description, priceTier, type: family, colors: [], gender: "unisex", price: "10.00", image: "" });
const PRODUCTS = [
  P("sku1", "Trail Runner Shoe", "Shoes", "Running", "lightweight mesh upper"),
  P("sku2", "Road Racer Shoe", "Shoes", "Running", "cushioned road shoe"),
  P("sku3", "Court Classic Shoe", "Shoes", "Lifestyle", "leather court shoe"),
  P("sku4", "Merino Beanie", "Hats", "Beanies", "warm merino wool"),
];

test("validateInterests drops keywords absent from catalog text and unknown families/categories", () => {
  const repairs = [];
  const out = V.validateInterests({ families: ["shoes", "Boats"], categories: ["Running", "Sailing"], stones: ["MESH", "turquoise", "mesh"] }, PRODUCTS, repairs);
  eq(out.families, ["Shoes"]);
  eq(out.categories, ["Running"]);
  eq(out.stones, ["mesh"]);
  assert.ok(repairs.some((r) => r.includes("turquoise")));
  assert.ok(repairs.some((r) => r.includes("Boats")));
});

test("validateInterests derives non-empty, catalog-matching interests when Gemini gave none", () => {
  const repairs = [];
  const out = V.validateInterests({}, PRODUCTS, repairs);
  assert.ok(out.families.length && out.categories.length && out.stones.length);
  const texts = PRODUCTS.map((p) => (p.name + " " + p.description).toLowerCase());
  for (const k of out.stones) assert.ok(texts.some((t) => t.includes(k)), "stone not in catalog: " + k);
  assert.ok(repairs.length >= 3);
});

test("validateTrends drops trends matching no product and flags sparse ones", () => {
  const repairs = [];
  const trends = [
    { id: "a", label: "Running", filterSpec: { families: ["Shoes"], categories: ["Running"], keywords: [], priceTier: "" } },
    { id: "b", label: "Ghost", filterSpec: { families: ["Boats"], categories: [], keywords: [], priceTier: "" } },
    { id: "c", label: "Empty", filterSpec: { families: [], categories: [], keywords: [], priceTier: "" } },
  ];
  const out = V.validateTrends(trends, PRODUCTS, repairs);
  eq(out.map((t) => t.id), ["a"]);
  assert.ok(repairs.some((r) => r.includes("Ghost")));
  assert.ok(repairs.some((r) => r.includes("sparse")));
});

test("trendMatches mirrors the emitted LOADER predicate", () => {
  const spec = { families: ["shoes"], categories: [], keywords: ["leather"], priceTier: "" };
  const body = GEN.LOADER.trendFilterBody;
  const tr = { filterSpec: spec };
  new Function("tr", body)(tr);
  for (const p of PRODUCTS) assert.equal(!!tr.filter(p), V.trendMatches(spec, p), p.name);
});

test("buildStores derives from persona city only; none when blank", () => {
  const s = V.buildStores("Denver, CO");
  eq(Object.keys(s.directory), ["denver"]);
  assert.equal(s.directory.denver.length, 3);
  assert.equal(s.pickupWindows.length, 3);
  eq(V.buildStores("").directory, {});
});

test("safeImageUrl blocks script-capable schemes", () => {
  assert.equal(V.safeImageUrl("javascript:alert(1)"), "");
  assert.equal(V.safeImageUrl("data:text/html;base64,AA"), "");
  assert.equal(V.safeImageUrl("data:image/png;base64,AA"), "data:image/png;base64,AA");
  assert.equal(V.safeImageUrl("https://x.com/a.jpg"), "https://x.com/a.jpg");
  assert.equal(V.safeImageUrl(null), "");
});

test("buildStorefrontConfig emits contract-valid persona, trends, stores and no invented city", () => {
  const found = {
    brand: { name: "Acme" },
    navCategories: ["Running", "Lifestyle", "Beanies"],
    catalog: PRODUCTS.map((p) => ({ ...p, price: 10 })),
    persona: { firstName: "Sam", gender: "women", interests: { families: ["Shoes"], categories: ["Running"], stones: ["zzz-nope", "mesh"] }, profile: {} },
    trends: [{ label: "Ghost", filterSpec: { families: ["Nope"] } }, { label: "Runs", filterSpec: { categories: ["Running"] } }],
    offers: [{ id: "b", code: "B", type: "tiered-unit" }, { id: "f", code: "F", type: "family-percent", percent: 15, family: "Nope" }],
  };
  const out = GEN.buildStorefrontConfig(found, {}, {}, null, {}, {}, { heroImage: "javascript:x" });
  eq(out.persona.interests.stones, ["mesh"]);
  assert.equal(out.persona.profile.location, "");
  assert.equal(out.brandConfig.stores, undefined);
  // Gemini's one valid trend is kept first, then topped up to 3 from the catalog.
  assert.equal(out.trends[0].label, "Runs");
  assert.equal(out.trends.length, 3);
  out.trends.forEach((t) => assert.ok(PRODUCTS.some((p) => V.trendMatches(t.filterSpec, p)), t.label));
  assert.equal(out.brandConfig.copy.heroImage, "");
  const fam = out.offers.find((o) => o.type === "family-percent");
  assert.equal(fam.family, "Shoes");
  assert.equal(fam.percent, 0.15);
  assert.ok(out.autoRepairs.some((r) => r.includes("zzz-nope")));
  found.persona.profile.location = "Denver, CO";
  assert.ok(GEN.buildStorefrontConfig(found, {}, {}, null, {}, {}, {}).brandConfig.stores.directory.denver);
});

test("ensureMinTrends tops up to 3 catalog-derived trends that each match a product", () => {
  const repairs = [];
  const one = [{ id: "a", label: "Running", tag: "", icon: "x", filterSpec: { families: ["Shoes"], categories: ["Running"], keywords: [], priceTier: "" } }];
  const out = V.ensureMinTrends(one, PRODUCTS, 3, repairs);
  assert.equal(out.length, 3);
  assert.equal(new Set(out.map((t) => t.id)).size, 3);
  out.forEach((t) => assert.ok(PRODUCTS.some((p) => V.trendMatches(t.filterSpec, p)), t.label));
  assert.ok(repairs.length >= 2);
});

test("ensureMinTrends leaves 3+ trends untouched and only adds trends that match", () => {
  const three = ["a", "b", "c"].map((id) => ({ id, label: id, filterSpec: { families: ["Shoes"], categories: [], keywords: [], priceTier: "" } }));
  assert.equal(V.ensureMinTrends(three, PRODUCTS, 3, []).length, 3);
  V.ensureMinTrends([], [PRODUCTS[0]], 3, []).forEach((t) => assert.ok(V.trendMatches(t.filterSpec, PRODUCTS[0])));
});
