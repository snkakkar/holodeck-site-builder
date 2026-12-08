import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

// Load zip-exporter with the real generator + seed, and a fetch that serves repo files.
function loadZip() {
  const win = { location: { origin: "http://localhost:3100" }, HOLO_CONFIG: { toHolodeckConfigJs: () => "window.HOLODECK={};", toJsonString: () => "{}" } };
  const ctx = vm.createContext({ window: win, console, URL, Uint8Array, AbortController });
  ctx.self = win; ctx.globalThis = ctx;
  const run = (f) => vm.runInContext(fs.readFileSync(path.join(repo, f), "utf8"), ctx, { filename: f });
  run("builder/retail-cab-config-generator.js");
  run("demo-apps/cx-layers-preview/contentful-seed.js");
  run("demo-apps/cx-layers-preview/aeo-core.js");
  ctx.fetch = async (src) => {
    const p = path.join(repo, "builder", String(src).split("?")[0]);
    if (!fs.existsSync(p)) return { ok: false, status: 404 };
    const buf = fs.readFileSync(p);
    return { ok: true, status: 200, text: async () => buf.toString("utf8"), arrayBuffer: async () => buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) };
  };
  run("builder/holodeck-shared.js");
  run("builder/zip-exporter.js");
  return { win, ctx };
}

const brandConfig = {
  brand: { name: "Acme Golf", promoBanner: "Free shipping over $99", colors: { primary: "#0a7" } },
  copy: { heroTitle: "Play better", heroSub: "Gear up", heroEyebrow: "New In", heroCta: "Shop now", heroImage: 'url("/h.jpg?X-Goog-Signature=abc")' },
  navCategories: ["Clubs", "Balls"],
};
const products = [1, 2, 3, 4].map((i) => ({ sku: "S" + i, name: "Item " + i, description: "desc " + i, category: "Clubs", price: 99 + i, inventory: 7 }));
const contentData = {
  version: 1, locale: { id: "es", label: "Español" }, tone: "Warm",
  translations: [{ source: "Play better", target: "Juega mejor" }],
  promoVariant: { name: "SECRET-VARIANT", heading: "x" }, newItem: { name: "SECRET-NEW" }, slack: { botName: "SECRET-BOT" },
};

function stateWith(layers, win) {
  const cx = {};
  if (layers.includes("content")) cx.content = { status: "ready", data: contentData };
  if (layers.includes("aeo")) cx.aeo = { status: "fallback", data: win.HOLO_AEO.templateData({ brandName: "Acme Golf", brand: "Acme Golf", website: "https://www.acme.test", navCategories: ["Clubs", "Balls"] }) };
  return { name: "T", project: { customerName: "Acme" }, slides: [], personas: [], storyActs: [],
    apps: { retailCab: { enabled: true, config: { brandConfig, products } } }, cxLayers: cx };
}

test("report source list points at real files", () => {
  const { win } = loadZip();
  for (const f of win.HOLO_ZIP.cxReportSourceFiles()) assert.ok(fs.existsSync(path.join(repo, "builder", f.src)), f.src);
});

test("BrandConfig.content: published only, no price/gcs/signed urls, translations merged", async () => {
  const { win } = loadZip();
  const SEED = win.HOLO_CX_SEED;
  const block = win.HOLO_ZIP.buildContentBlock(SEED, brandConfig, products, contentData);
  const json = JSON.stringify(block);
  assert.ok(block.entries.hero && block.entries["product-0"] && block.entries.collection);
  assert.equal(block.entries.hero.fields.heading.es, "Juega mejor");
  assert.ok(!/price|inventory|stock|gcs:|X-Goog|SECRET/i.test(json), "leaked field");
  assert.equal(block.entries["hero-image"].fields.url["en-US"], "");
  // emitted brand-config.js parses and carries content
  const GEN = win.HOLO_RETAILCABGEN;
  const out = GEN.toBrandConfigJs(Object.assign({}, brandConfig, { content: block }), "Acme");
  const w = {}; vm.runInNewContext(out, { window: w, document: {}, console });
  assert.ok(w.BrandConfig.content.entries.hero);
});

test("BrandConfig.content absent when layer off", () => {
  const { win } = loadZip();
  const out = win.HOLO_RETAILCABGEN.toBrandConfigJs(brandConfig, "Acme");
  assert.ok(!/"content"/.test(out));
});

test("AEO_REPORT.html: banner, inline only, no external loads", async () => {
  const { win } = loadZip();
  const state = stateWith(["aeo"], win);
  const srcs = await Promise.all(win.HOLO_ZIP.cxReportSourceFiles().map(async (f) => ({ kind: f.kind, text: fs.readFileSync(path.join(repo, "builder", f.src), "utf8") })));
  const entries = win.HOLO_CX_SEED.build(win.HOLO_CX_SEED.snapshotFromConfig(brandConfig, products), {});
  const html = win.HOLO_ZIP.generateAeoReportHtml(srcs, state.cxLayers.aeo.data, entries, "Acme Golf");
  assert.ok(html.includes("Simulated, illustrative data"));
  assert.ok(/<title>Simulated, illustrative data/.test(html));
  assert.ok(!/<script[^>]*\ssrc=/i.test(html), "external script");
  assert.ok(!/<link[^>]*href=/i.test(html), "external link");
  assert.ok(!/<img[^>]*src=["']?https?:/i.test(html));
  assert.ok(!/@import/.test(html));
  assert.ok(!/(src|href)=["']https?:/i.test(html));
  // inline data survives a script-context parse
  const m = html.match(/<script>window\.CX_LAYER_DATA = (.*?);<\/script>/s);
  assert.ok(m && JSON.parse(m[1]).aeo.simulated === true);
});

// Whole payload through the real buildDemoZipPayload (fetch stub serves repo files).
export async function payloadFor(layers) {
  const { win } = loadZip();
  return { win, files: (await win.HOLO_ZIP.buildDemoZipPayload(stateWith(layers, win))).files };
}
const names = (files) => files.map((f) => f.path.replace(/^holodeck-[^/]+\//, ""));
const cfgOf = (files) => files.find((f) => /apps\/retailCab\/js\/brand-config\.js$/.test(f.path)).content;

test("ZIP variations list the right files", async () => {
  const none = await payloadFor([]);
  const content = await payloadFor(["content"]);
  const aeo = await payloadFor(["aeo"]);
  const both = await payloadFor(["content", "aeo"]);
  assert.ok(!names(none.files).includes("AEO_REPORT.html"));
  assert.ok(!names(content.files).includes("AEO_REPORT.html"));
  assert.ok(names(aeo.files).includes("AEO_REPORT.html") && names(both.files).includes("AEO_REPORT.html"));
  assert.ok(!/"content"\s*:/.test(cfgOf(none.files)) && !/"content"\s*:/.test(cfgOf(aeo.files)));
  assert.ok(/"content"\s*:/.test(cfgOf(content.files)) && /"content"\s*:/.test(cfgOf(both.files)));
  // layers off: identical file list to the storefront-only build
  assert.equal(JSON.stringify(names(aeo.files).filter((n) => n !== "AEO_REPORT.html" && !/apps\/retailCab\/(layers\.html|storefront\.html|contentful\.html|slack\.html|palmata\.html|cx\/)/.test(n))), JSON.stringify(names(none.files)));
  assert.ok(!names(none.files).some((n) => /apps\/retailCab\/(layers\.html|cx\/)/.test(n)));
  const hub = (r) => r.files.find((f) => /^holodeck-[^/]+\/index\.html$/.test(f.path)).content;
  assert.ok(!hub(none).includes("AEO_REPORT.html") && hub(both).includes("AEO_REPORT.html"));
  const doc = (r, n) => r.files.find((f) => f.path.endsWith("/" + n)).content;
  assert.ok(!doc(none, "README.md").includes("Optional layers") && doc(both, "README.md").includes("Optional layers"));
  assert.ok(!doc(none, "HOW_TO_RUN.md").includes("AEO_REPORT") && doc(both, "HOW_TO_RUN.md").includes("AEO_REPORT"));
});

test("ZIP ships the full layers app (tabs + Edit in Contentful) when a layer is present, no server needed", async () => {
  const both = await payloadFor(["content", "aeo"]);
  const onlyAeo = await payloadFor(["aeo"]);
  const get = (r, n) => r.files.find((f) => f.path.replace(/^holodeck-[^/]+\//, "") === n);
  const A = "apps/retailCab/";
  for (const n of ["cx-core.js", "contentful-ui.js", "slack-ui.js", "palmata-ui.js", "palmata-bridge.js", "mock-content.js", "tokens.css", "contentful.css"]) assert.ok(get(both, A + "cx/" + n), n);
  const idx = get(both, A + "layers.html").content;
  // storefront is embedded inline (same-origin on file://), not a separate-file iframe
  assert.ok(idx.includes("getElementById('sf-frame').srcdoc ="));
  assert.ok(!/storefrontSrc/.test(idx) && !/\.\.\/retail-cab/.test(idx));
  assert.ok(idx.includes('href="cx/tokens.css"') && !idx.includes("../../builder"));
  for (const s of ["contentful-ui.js", "slack-ui.js", "palmata-ui.js", "palmata-bridge.js"]) assert.ok(idx.includes('src="cx/' + s + '"'), s);
  assert.ok(!/demo-western|aeo-sample|aeo-standalone/.test(idx.replace(/<script>window\.CX_LAYER_DATA[^\n]*/, "")));
  const m = idx.match(/<script>window\.CX_LAYER_DATA = (.*?);<\/script>/s);
  const d = JSON.parse(m[1]);
  assert.ok(d.content && d.aeo);
  assert.ok(!/gcs:|X-Goog|Signature=/.test(m[1]));
  // embedded storefront html must not be able to close the host script
  const emb = idx.slice(idx.indexOf("srcdoc ="));
  assert.ok(!/<\/script/i.test(emb.slice(0, emb.indexOf("var d = window.CX_LAYER_DATA"))));
  // aeo only: no contentful/slack scripts
  const ia = get(onlyAeo, A + "layers.html").content;
  assert.ok(!ia.includes('src="cx/contentful-ui.js"') && ia.includes('src="cx/palmata-ui.js"') && !ia.includes('src="cx/palmata-bridge.js"'));
  // hub + docs: no server wording
  const hub = both.files.find((f) => /^holodeck-[^/]+\/index\.html$/.test(f.path)).content;
  assert.ok(hub.includes('href="apps/retailCab/layers.html"') && hub.includes("All in one view") && hub.includes("Open them in separate tabs; they stay in sync (same browser)."));
  const doc = (n) => both.files.find((f) => f.path.endsWith("/" + n)).content;
  assert.ok(doc("HOW_TO_RUN.md").includes("layers.html") && doc("README.md").includes("layers.html"));
  assert.ok(!/needs? (a )?(local )?server|need the Terminal route/i.test(doc("README.md") + doc("HOW_TO_RUN.md").split("## Why")[0]));
});

test("layers app failure never fails the export", async () => {
  const { win, ctx } = loadZip();
  const real = ctx.fetch;
  ctx.fetch = async (src) => /cx-layers-preview\/slack-ui\.js/.test(src) ? { ok: false, status: 404 } : real(src);
  const files = (await win.HOLO_ZIP.buildDemoZipPayload(stateWith(["content", "aeo"], win))).files;
  assert.ok(!files.some((f) => /retailCab\/(layers\.html|cx\/)/.test(f.path)));
  assert.ok(files.some((f) => /apps\/retailCab\/index\.html$/.test(f.path)));
});

test("standalone app pages: file list per variation, one shared sync key, no server wording", async () => {
  const A = "apps/retailCab/";
  const pages = (r) => names(r.files).filter((n) => n.startsWith(A) && /^apps\/retailCab\/(storefront|contentful|slack|palmata|layers)\.html$/.test(n)).map((n) => n.slice(A.length)).sort();
  const none = await payloadFor([]), content = await payloadFor(["content"]), aeo = await payloadFor(["aeo"]), both = await payloadFor(["content", "aeo"]);
  assert.equal(JSON.stringify(pages(none)), JSON.stringify([]));
  assert.equal(JSON.stringify(pages(content)), JSON.stringify(["contentful.html", "layers.html", "slack.html", "storefront.html"]));
  assert.equal(JSON.stringify(pages(aeo)), JSON.stringify(["layers.html", "palmata.html"]));
  assert.equal(JSON.stringify(pages(both)), JSON.stringify(["contentful.html", "layers.html", "palmata.html", "slack.html", "storefront.html"]));
  const get = (r, n) => r.files.find((f) => f.path.endsWith("/" + A + n)).content;
  // storefront index.html stays the plain storefront
  assert.ok(!get(both, "index.html").includes("cx-satellite"));
  assert.ok(get(both, "storefront.html").includes("cx/cx-satellite.js") && get(both, "cx/cx-satellite.js"));
  // one sync key per export, shared by every page, different between exports
  const key = (h) => (h.match(/"syncKey":"(cx-[0-9a-z]+)"/) || [])[1];
  const keys = ["storefront", "contentful", "slack", "palmata"].map((n) => key(get(both, n + ".html")));
  assert.ok(keys[0] && keys.every((k) => k === keys[0]));
  const both2 = await payloadFor(["content", "aeo"]);
  assert.notEqual(key(get(both2, "contentful.html")), keys[0]);
  // siblings only list existing pages
  assert.ok(!/"palmata":/.test(get(content, "contentful.html").match(/"siblings":\{[^}]*\}/)[0]));
  assert.ok(/"palmata":"palmata.html"/.test(get(both, "slack.html")));
  for (const n of ["storefront", "contentful", "slack", "palmata"]) {
    const h = get(both, n + ".html");
    assert.ok(!/\{\{[A-Z_]+\}\}/.test(h), n + " placeholder left");
    if (n !== "storefront") assert.ok(!/(src|href)=["']https?:/i.test(h), n + " external");
    // embedded JSON cannot close its script
    const m = h.match(/window\.CX_LAYER_DATA = (.*?);<\/script>/s);
    assert.ok(m && !/<\/script/i.test(m[1]) && JSON.parse(m[1]).meta.entries.length > 5, n);
    assert.ok(!/gcs:|X-Goog|Signature=/.test(m[1]));
  }
  for (const f of ["cx/app-shell.html"]) assert.ok(!names(both.files).includes(A + f));
  const hub = both.files.find((f) => /^holodeck-[^/]+\/index\.html$/.test(f.path)).content;
  for (const t of ["Storefront (with Edit in Contentful)", "Contentful editor", ">Slack<", "Palmata AEO", "All in one view"]) assert.ok(hub.includes(t), t);
  const docs = get(both, "index.html") && both.files.filter((f) => /\/(README|HOW_TO_RUN)\.md$/.test(f.path)).map((f) => f.content).join("\n");
  assert.ok(docs.includes("contentful.html") && docs.includes("separate tabs"));
});
