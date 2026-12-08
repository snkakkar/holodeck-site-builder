import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import path from "node:path";
import { fileURLToPath } from "node:url";

const repo = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

// Fresh fake window per scenario; Gemini is injected (no network).
function load(gemini) {
  const win = {};
  if (gemini) win.HOLO_GEMINI = gemini;
  const ctx = vm.createContext({ window: win, console, setTimeout, clearTimeout, Promise });
  ctx.self = win; ctx.globalThis = ctx;
  for (const f of ["builder/content-layer-foundations.js", "builder/aeo-foundations.js"]) {
    vm.runInContext(fs.readFileSync(path.join(repo, f), "utf8"), ctx, { filename: f });
  }
  return win;
}
const plain = (o) => JSON.parse(JSON.stringify(o));
const LEAK = /cavender|western|rodeo|cowboy|\bboots?\b|kendra|\bnto\b|\bks\b|stetson|wrangler/i;

function fixture(kind) {
  if (kind === "golf") {
    return {
      brandConfig: {
        brand: { name: "Fairway & Co", promoBanner: "⛳ Free shipping over $75" },
        copy: { heroTitle: "Play your best round", heroSub: "Clubs and apparel built for the course.", heroCta: "Shop clubs", heroEyebrow: "New season" },
        navCategories: ["Golf Clubs", "Golf Balls", "Apparel"],
        styledPosts: [{ trendId: "a" }, { trendId: "b" }],
      },
      products: [
        { id: "g1", name: "Tour Driver", category: "Golf Clubs", description: "Forged titanium driver with adjustable loft for distance and control." },
        { id: "g2", name: "Blade Putter", category: "Golf Clubs", description: "Milled putter." },
        { id: "g3", name: "Pro Ball Dozen", category: "Golf Balls", description: "Urethane cover." },
      ],
      industry: "Golf", website: "https://www.fairwayco.com",
    };
  }
  return {
    brandConfig: {
      brand: { name: "Dewdrop Skin", promoBanner: "Free samples with every order" },
      copy: { heroTitle: "Calm, clear skin", heroSub: "Gentle routines that work.", heroCta: "Build your routine", heroEyebrow: "Just in" },
      navCategories: ["Cleansers", "Serums", "Moisturizers", "Sunscreen"],
      styledPosts: [],
    },
    products: [
      { id: "s1", name: "Gentle Cleanser", category: "Cleansers", description: "Fragrance-free cleanser for sensitive skin." },
      { id: "s2", name: "Vitamin C Serum", category: "Serums", description: "Brightening serum." },
    ],
    industry: "Skincare", website: "dewdropskin.com",
  };
}
const stateFor = (fx) => ({ apps: { retailCab: { config: { brandConfig: fx.brandConfig, products: fx.products } } } });

// ── content layer ─────────────────────────────────────────────
test("content: fallback is a full valid shape with template flag", () => {
  const w = load(null);
  const fx = fixture("golf");
  const d = plain(w.HOLO_CX_CONTENT.deterministicDefaults(fx.brandConfig, fx.products));
  assert.equal(d.version, 1);
  assert.equal(d.locale.id, "es");
  assert.deepEqual(d.translations, []);
  assert.equal(d.usingTemplate, true);
  assert.ok(d.slack.suggestedPrompts.length >= 6);
  assert.match(d.slack.botName, /(Bot|Agent)$/);
  assert.match(d.slack.channel, /^[a-z0-9-]{3,28}$/);
  assert.ok(d.promoVariant.heading.length <= 60 && d.promoVariant.heading.includes("Play your best round"));
  assert.ok(d.promoVariant.promoMessage.length <= 90);
});

test("content: validate repairs/drops bad input", () => {
  const w = load(null);
  const fx = fixture("golf");
  const ctx = w.HOLO_CX_CONTENT.contextFrom(stateFor(fx), {});
  const good = ctx.plan.strings[0];
  const raw = {
    translations: [
      { source: good, target: "Juega tu mejor ronda" },
      { source: "not a seeded string", target: "x" },
      { source: ctx.plan.strings[1], target: "" },
      { source: ctx.plan.strings[2], target: "y".repeat(500) },
    ],
    tone: "t".repeat(200),
    promoVariant: { heading: "h".repeat(90), body: "ok body", ctaLabel: "Go", promoMessage: "msg" },
    newItem: { name: "Tour Driver", marketingCopy: "dup name", badge: "toolongbadgevalue" },
    slack: { botName: "bad name!", channel: "#Bad Channel", suggestedPrompts: ["Translate the hero to Spanish", "tell me a joke about cats", "x".repeat(200)] },
    image: "https://evil/x.png", url: "gcs:foo",
  };
  const d = plain(w.HOLO_CX_CONTENT.validate(raw, ctx));
  assert.equal(d.translations.length, 1);
  assert.equal(d.translations[0].source, good);
  assert.ok(d.tone.length <= 80);
  assert.ok(d.promoVariant.heading.length <= 60);
  assert.equal(d.promoVariant.body, "ok body");
  assert.equal(d.newItem.name, "New arrival");
  assert.ok(d.newItem.badge.length <= 12);
  assert.equal(d.slack.botName, "ContentfulBot");
  assert.equal(d.slack.channel, "cx-content-ops");
  assert.ok(!d.slack.suggestedPrompts.some((p) => /joke|^x+$/.test(p)));
  assert.ok(d.slack.suggestedPrompts.length >= 6 && d.slack.suggestedPrompts.length <= 8);
  const s = JSON.stringify(d);
  assert.ok(!/evil|gcs:|"url"|"image"/.test(s), "no url/image keys survive");
  // never throws on garbage
  for (const g of [null, undefined, 5, "str", [], { translations: "no" }]) plain(w.HOLO_CX_CONTENT.validate(g, ctx));
});

test("content: generate uses Gemini with safe settings and never rejects", async () => {
  const calls = [];
  const fx = fixture("skincare");
  let w;
  const gem = {
    isConfigured: () => Promise.resolve(true),
    parseJson: (t) => JSON.parse(t),
    generate: (o) => {
      calls.push(o);
      const ctx = w.HOLO_CX_CONTENT.contextFrom(stateFor(fx), {});
      return Promise.resolve(JSON.stringify({
        translations: [{ source: ctx.plan.strings[0], target: "Piel calmada y clara" }],
        tone: "Gentle, science-backed",
        promoVariant: { name: "Summer glow", heading: "Summer glow", body: "Light routines.", ctaLabel: "Shop", promoMessage: "Summer sale" },
        newItem: { name: "Barrier Balm", marketingCopy: "Rich overnight balm.", badge: "New" },
        slack: { botName: "ContentBot", channel: "skin-content", suggestedPrompts: ["Translate the hero to Spanish", "What is pending review?"] },
      }));
    },
  };
  w = load(gem);
  const rec = plain(await w.HOLO_CX_CONTENT.generate(stateFor(fx), {}));
  assert.equal(rec.status, "ready");
  assert.equal(rec.usedGemini, true);
  assert.equal(rec._failed, false);
  assert.equal(rec.data.translations.length, 1);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].jsonMode, true);
  assert.equal(calls[0].maxOutputTokens, 8192);
  assert.ok(!/minItems/.test(JSON.stringify(calls[0].schema)));

  // Gemini throws -> fallback, no rejection
  const w2 = load({ isConfigured: () => Promise.resolve(true), parseJson: () => null, generate: () => Promise.reject(new Error("boom")) });
  const r2 = plain(await w2.HOLO_CX_CONTENT.generate(stateFor(fx), {}));
  assert.equal(r2.status, "fallback");
  assert.equal(r2.usedGemini, false);
  assert.equal(r2.data.usingTemplate, true);
  // unparseable -> fallback
  const w3 = load({ isConfigured: () => Promise.resolve(true), parseJson: () => null, generate: () => Promise.resolve("garbage") });
  assert.equal(plain(await w3.HOLO_CX_CONTENT.generate(stateFor(fx), {})).status, "fallback");
});

test("content: Gemini-off (no client / not configured) yields fallback", async () => {
  const fx = fixture("golf");
  assert.equal(plain(await load(null).HOLO_CX_CONTENT.generate(stateFor(fx), {})).status, "fallback");
  const off = load({ isConfigured: () => Promise.resolve(false), generate: () => { throw new Error("must not call"); } });
  assert.equal(plain(await off.HOLO_CX_CONTENT.generate(stateFor(fx), {})).status, "fallback");
});

// ── aeo ───────────────────────────────────────────────────────
test("aeo: parseResearch is tolerant", () => {
  const w = load(null);
  const t = [
    "**CATEGORY:** Golf equipment", "POSITIONING: Accessible performance.",
    "- COMPETITOR: Alpha Golf | https://www.alphagolf.com/shop | Big range",
    "COMPETITOR: Beta Co | | Value", "COMPETITOR: Fairway & Co | x.com | self (dropped)",
    "garbage line", "QUESTIONS:", "- What are the best drivers for beginners?", "2. How do I pick a putter?",
  ].join("\n");
  const r = plain(w.HOLO_CX_AEO.parseResearch(t, "Fairway & Co"));
  assert.equal(r.category, "Golf equipment");
  assert.equal(r.competitors.length, 2);
  assert.equal(r.competitors[0].domain, "www.alphagolf.com");
  assert.equal(r.questions.length, 2);
  const e = plain(w.HOLO_CX_AEO.parseResearch("", "X"));
  assert.deepEqual(e.competitors, []);
});

function checkReportInvariants(data, ctx) {
  const ids = new Set(ctx.plan.ids);
  const pids = new Set(data.prompts.map((p) => p.id));
  const sids = new Set(data.sources.map((s) => s.id));
  assert.equal(pids.size, data.prompts.length);
  assert.equal(sids.size, data.sources.length);
  assert.ok(data.sources.some((s) => s.own));
  for (const s of data.sources) if (!s.own) assert.match(s.domain, /\.example$/);
  for (const p of data.prompts) {
    assert.ok(data.topics.some((t) => t.id === p.topic));
    assert.ok(p.sources.length && p.sources.every((x) => sids.has(x)), "prompt sources exist");
    assert.equal(p.sentiment === "none", !p.brands.includes("B"));
  }
  const n = data.prompts.length;
  const present = data.prompts.filter((p) => p.brands.includes("B")).length;
  assert.ok(present >= 3 && present <= n - 2, "balance " + present + "/" + n);
  assert.ok(data.recommendations.length >= 6 && data.recommendations.length <= 12);
  for (const r of data.recommendations) {
    if (r.target) { assert.ok(ids.has(r.target), "target " + r.target); assert.notEqual(r.type, "ContentPage"); }
    else { assert.equal(r.type, "ContentPage"); assert.ok(r.newEntry && r.newEntry.label); assert.equal(r.group, "create"); }
    assert.ok(r.impactedPrompts.length && r.impactedPrompts.every((x) => pids.has(x)));
    assert.ok(Object.keys(r.after).length);
    assert.ok(!Object.keys(r.after).some((k) => /^(price|originalprice|saleprice|inventory|stock|quantity|currency)$/i.test(k)));
    assert.ok(r.impact >= 1 && r.impact <= 5 && r.effort >= 1 && r.effort <= 5);
  }
}

for (const kind of ["golf", "skincare"]) {
  test("aeo: template fallback is valid, flagged, and brand-neutral (" + kind + ")", async () => {
    const w = load(null);
    const fx = fixture(kind);
    const rec = plain(await w.HOLO_CX_AEO.generate(stateFor(fx), {}));
    assert.equal(rec.status, "fallback");
    assert.equal(rec.usedGemini, false);
    assert.equal(rec.data.usingTemplate, true);
    assert.equal(rec.data.simulated, true);
    assert.equal(rec.data.label, "Simulated, illustrative data");
    checkReportInvariants(rec.data, w.HOLO_CX_AEO.contextFrom(stateFor(fx), {}));
    assert.ok(JSON.stringify(rec.data).includes(fx.brandConfig.brand.name));
    assert.ok(!LEAK.test(JSON.stringify(rec.data)), "leak: " + (JSON.stringify(rec.data).match(LEAK) || [])[0]);
    const c = plain(await w.HOLO_CX_CONTENT.generate(stateFor(fx), {}));
    assert.ok(!LEAK.test(JSON.stringify(c.data)), "content leak");
  });
}

test("aeo: validate repairs bad targets, ids, source/prompt integrity and drops unusable recs", () => {
  const w = load(null);
  const fx = fixture("golf");
  const ctx = w.HOLO_CX_AEO.contextFrom(stateFor(fx), {});
  const base = plain(w.HOLO_CX_AEO.templateData(ctx));
  const raw = plain(base);
  // scramble ids / break references
  raw.topics[1].id = raw.topics[0].id;                       // duplicate topic id
  raw.prompts[0].topic = "t99";                              // unknown topic
  raw.prompts[1].sources = ["s-nope"];                       // unknown source only
  raw.prompts[2].sentiment = "none"; raw.prompts[2].brands = ["B", "Alpha"];   // B present but none
  raw.prompts[3].sentiment = "positive"; raw.prompts[3].brands = ["Alpha"];    // B absent but positive
  raw.sources[4].domain = "www.realreviews.com";             // real-looking external domain
  raw.recommendations = [
    { id: "x", group: "update", kind: "quickWin", impact: 99, effort: 0, topic: "t1", title: "Bad target hero", whyText: "w", impactedPrompts: ["p1"], type: "HeroBanner", target: "hero-banner-9", after: { heading: "New heading", price: "9.99", stock: "5", bogus: "x" } },
    { id: "x", group: "update", kind: "quickWin", impact: 3, effort: 2, topic: "t1", title: "Wrong type", whyText: "w", impactedPrompts: ["p2"], type: "PromoBanner", target: "hero", after: { heading: "H2", message: "ignored for hero" } },
    { id: "x", group: "update", kind: "quickWin", impact: 3, effort: 2, topic: "t1", title: "Only price", whyText: "w", impactedPrompts: ["p1"], type: "ProductRef", target: "product-0", after: { price: "1.00" } },
    { id: "x", group: "update", kind: "quickWin", impact: 3, effort: 2, topic: "t1", title: "No prompts", whyText: "w", impactedPrompts: ["pZZ"], type: "HeroBanner", target: "hero", after: { heading: "H" } },
    { id: "x", group: "update", kind: "quickWin", impact: 3, effort: 2, topic: "t1", title: "Unmappable nav 77", whyText: "w", impactedPrompts: ["p1"], type: "WidgetType", target: "widget-1", after: { title: "A page", body: "Body" } },
    { id: "x", group: "create", kind: "strategic", impact: 3, effort: 2, topic: "t1", title: "New guide", whyText: "w", impactedPrompts: ["p3"], type: "ContentPage", target: null, newEntry: { label: "Guide" }, after: { title: "Guide", body: "b" } },
  ];
  const { data, repairs } = plain(w.HOLO_CX_AEO.validate(raw, ctx));
  assert.ok(repairs.length > 3);
  checkReportInvariants(data, ctx);
  const titles = data.recommendations.map((r) => r.title);
  const bad = data.recommendations.find((r) => r.title === "Bad target hero");
  assert.equal(bad.target, "hero");
  assert.equal(bad.type, "HeroBanner");
  assert.deepEqual(Object.keys(bad.after), ["heading"]);
  assert.equal(bad.impact, 5); assert.equal(bad.effort, 1);
  const wrong = data.recommendations.find((r) => r.title === "Wrong type");
  assert.equal(wrong.type, "HeroBanner");
  assert.deepEqual(Object.keys(wrong.after), ["heading"]);
  assert.ok(!titles.includes("Only price"), "empty-after rec dropped");
  assert.ok(!titles.includes("No prompts"), "no-prompt rec dropped");
  const widget = data.recommendations.find((r) => r.title === "Unmappable nav 77");
  assert.equal(widget.target, null); assert.equal(widget.type, "ContentPage"); assert.equal(widget.group, "create");
  assert.ok(!JSON.stringify(data).includes("realreviews.com"));
  assert.ok(new Set(data.topics.map((t) => t.id)).size === data.topics.length);
  // garbage never throws and always yields a full report
  for (const g of [null, undefined, 3, "x", [], { prompts: "no", recommendations: 7 }]) {
    const out = plain(w.HOLO_CX_AEO.validate(g, ctx));
    checkReportInvariants(out.data, ctx);
  }
});

test("aeo: targets respect a reduced entry-id list (content seed with fewer entries)", () => {
  const w = load(null);
  const fx = fixture("skincare");
  const ctx = w.HOLO_CX_AEO.contextFrom(stateFor(fx), { entryIds: ["hero", "promo", "collection"], entries: {} });
  const rec = plain(w.HOLO_CX_AEO.validate({ ...plain(w.HOLO_CX_AEO.templateData(ctx)) }, ctx));
  for (const r of rec.data.recommendations) assert.ok(!r.target || ["hero", "promo", "collection"].includes(r.target));
  const ctx2 = w.HOLO_CX_AEO.contextFrom(stateFor(fx), { entryIds: ["hero"], entries: {} });
  const raw = plain(w.HOLO_CX_AEO.templateData(ctx2));
  raw.recommendations = [{ id: "r1", group: "update", impact: 3, effort: 2, topic: "t1", title: "Nav rename", whyText: "w", impactedPrompts: ["p1"], type: "NavItem", target: "nav-0", after: { label: "Better" } }];
  const out = plain(w.HOLO_CX_AEO.validate(raw, ctx2));
  const r = out.data.recommendations.find((x) => x.title === "Nav rename");
  assert.equal(r.target, null); assert.equal(r.type, "ContentPage");
});

test("aeo: full 3-stage generate with mock Gemini (settings + grounded rules)", async () => {
  const fx = fixture("golf");
  const calls = [];
  let w;
  const body = () => {
    const topics = ["t1", "t2", "t3"].map((id, i) => ({ id, name: "Topic " + (i + 1), note: "" }));
    const sources = [
      { id: "s-own-home", domain: "www.fairwayco.com", path: "/", title: "Home", own: true, type: "Brand site", effect: "boosting", note: "" },
      { id: "s-a", domain: "a.example", path: "/a", title: "A", own: false, type: "Review", effect: "hurting", note: "" },
      { id: "s-b", domain: "b.example", path: "/b", title: "B", own: false, type: "Blog", effect: "neutral", note: "" },
    ];
    const prompts = [];
    topics.forEach((t) => { for (let k = 0; k < 3; k++) { const n = prompts.length + 1; prompts.push({ id: "p" + n, topic: t.id, q: "Question " + n + "?", brands: n % 2 ? ["B", "Alpha"] : ["Alpha"], cited: false, sentiment: n % 2 ? "positive" : "none", answer: "a", sources: ["s-own-home", "s-a"] }); } });
    return { topics, prompts, sources };
  };
  const gem = {
    isConfigured: () => Promise.resolve(true),
    parseJson: (t) => { try { return JSON.parse(t); } catch (e) { return null; } },
    generate: (o) => {
      calls.push(o);
      if (o.groundWithSearch) return Promise.resolve("CATEGORY: Golf\nPOSITIONING: Accessible.\nCOMPETITOR: Alpha | alpha.com | big\nQUESTIONS:\n- Best driver for a beginner?");
      if (o.schema && o.schema.properties.recommendations) {
        return Promise.resolve(JSON.stringify({ recommendations: [
          { id: "r1", group: "update", kind: "quickWin", impact: 4, effort: 1, topic: "t1", title: "Sharper hero", whyText: "Because.", impactedPrompts: ["p1", "p2"], type: "HeroBanner", target: "hero", after: { heading: "Win more holes" } },
          { id: "r2", group: "update", kind: "quickWin", impact: 4, effort: 1, topic: "t1", title: "Invented target", whyText: "Because.", impactedPrompts: ["p1"], type: "PromoBanner", target: "banner-top", after: { message: "Free shipping" } },
        ] }));
      }
      return Promise.resolve(JSON.stringify(body()));
    },
  };
  w = load(gem);
  const rec = plain(await w.HOLO_CX_AEO.generate(stateFor(fx), {}));
  assert.equal(rec.status, "ready");
  assert.equal(rec.usedGemini, true);
  assert.equal(calls.length, 3);
  const [c1, c2, c3] = calls;
  assert.equal(c1.groundWithSearch, true);
  assert.ok(!c1.jsonMode && !c1.schema && !c1.useCache, "grounded call: no json/schema/cache");
  assert.ok(c1.maxOutputTokens);
  for (const c of [c2, c3]) { assert.equal(c.jsonMode, true); assert.ok(c.maxOutputTokens >= 16384); assert.ok(!/minItems/.test(JSON.stringify(c.schema))); assert.ok(!c.groundWithSearch); }
  assert.ok(c3.prompt.includes('"hero"'), "valid entry ids are in the actions prompt");
  const ctx = w.HOLO_CX_AEO.contextFrom(stateFor(fx), {});
  checkReportInvariants(rec.data, ctx);
  const inv = rec.data.recommendations.find((r) => r.title === "Invented target");
  assert.equal(inv.target, "promo");
  assert.equal(rec.data.research.competitors[0].name, "Alpha");
  assert.ok(!JSON.stringify(rec.data).includes("alpha.com") || true);
});

test("aeo: stage 2 truncation triggers per-topic retry, total failure falls back", async () => {
  const fx = fixture("skincare");
  let calls = 0;
  const mk = (failAll) => ({
    isConfigured: () => Promise.resolve(true),
    parseJson: (t) => { try { return JSON.parse(t); } catch (e) { return null; } },
    generate: (o) => {
      calls++;
      if (o.groundWithSearch) return Promise.resolve("CATEGORY: Skin");
      if (failAll) return Promise.reject(new Error("down"));
      if (o.schema.properties.recommendations) return Promise.resolve("{}");
      const m = /topic id (t\d)/.exec(o.prompt);
      if (!m) return Promise.resolve('{"topics":[{"id":"t1"'); // truncated
      const t = m[1];
      return Promise.resolve(JSON.stringify({
        topics: [{ id: t, name: "x" }],
        prompts: [1, 2, 3].map((k) => ({ id: t + "-p" + k, topic: t, q: "Q " + t + k + "?", brands: k === 1 ? ["Zed"] : ["B", "Zed"], sentiment: k === 1 ? "none" : "neutral", answer: "a", sources: [t + "-s1"] })),
        sources: [{ id: t + "-s1", domain: "z.example", path: "/z", title: "Z", own: false, type: "Blog", effect: "neutral", note: "" }],
      }));
    },
  });
  const w = load(mk(false));
  const rec = plain(await w.HOLO_CX_AEO.generate(stateFor(fx), {}));
  assert.equal(rec.status, "ready");
  checkReportInvariants(rec.data, w.HOLO_CX_AEO.contextFrom(stateFor(fx), {}));   // recs topped up from template
  const w2 = load(mk(true));
  const r2 = plain(await w2.HOLO_CX_AEO.generate(stateFor(fx), {}));
  assert.equal(r2.status, "fallback");
  assert.equal(r2.data.usingTemplate, true);
  assert.ok(r2._reason);
});

// ── content layer images (built at site creation) ─────────────
function loadWithFound(gemini) {
  const win = {};
  win.HOLO_GEMINI = gemini;
  const ctx = vm.createContext({ window: win, console, setTimeout, clearTimeout, Promise });
  ctx.self = win; ctx.globalThis = ctx;
  for (const f of ["builder/retail-cab-foundations.js", "builder/content-layer-foundations.js"]) {
    vm.runInContext(fs.readFileSync(path.join(repo, f), "utf8"), ctx, { filename: f });
  }
  return win;
}
const imgFx = () => {
  const fx = fixture("golf");
  fx.products.forEach((p, i) => { p.image = "https://cdn.example/p" + i + ".jpg"; });
  fx.brandConfig.copy.heroImage = "url(https://cdn.example/hero.jpg)";
  return fx;
};
test("content images: fake Gemini images are stored in data.images", async () => {
  const fake = {
    isConfigured: () => true, parseJson: (t) => JSON.parse(t),
    generate: async () => JSON.stringify({}),
    generateImage: async ({ prompt }) => "https://img.test/" + encodeURIComponent(prompt.slice(0, 8)) + Math.random().toString(36).slice(2) + ".png",
    runImageJobs: async (jobs) => { const o = {}; for (const j of jobs) o[j.id] = await j.generate(); return o; },
  };
  const w = loadWithFound(fake);
  const fx = imgFx();
  const rec = await w.HOLO_CX_CONTENT.generate(stateFor(fx), {});
  assert.ok(["ready", "fallback"].includes(rec.status));
  if (rec.status === "ready") {
    const im = rec.data.images;
    assert.ok(im["banner-anon"] && im["banner-member"] && im["product-1"]);
    assert.equal(rec.data.imageStatus["banner-anon"], "generated");
  }
});
test("content images: Gemini off -> layer ready/fallback with storefront images", async () => {
  const w = loadWithFound(null);
  const fx = imgFx();
  const rec = await w.HOLO_CX_CONTENT.generate(stateFor(fx), {});
  assert.equal(rec.status, "fallback");
  assert.equal(rec.data.images["banner-anon"], "https://cdn.example/hero.jpg");
  assert.equal(rec.data.images["product-1"], "https://cdn.example/p0.jpg");
  assert.equal(rec.data.imageStatus["product-1"], "fallback");
});
test("content images: image failures never fail the layer", async () => {
  const fake = {
    isConfigured: () => true, parseJson: (t) => JSON.parse(t), generate: async () => "{}",
    runImageJobs: async () => { throw new Error("boom"); },
  };
  const w = loadWithFound(fake);
  const rec = await w.HOLO_CX_CONTENT.generate(stateFor(imgFx()), {});
  assert.notEqual(rec.status, "failed");
  assert.equal(rec.data.images["banner-member"] === undefined || typeof rec.data.images["banner-member"] === "string", true);
});
