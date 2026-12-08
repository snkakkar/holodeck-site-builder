// ════════════════════════════════════════════════════════════════
//  content-layer-foundations.js — window.HOLO_CX_CONTENT
//
//  Generator + validators for the Retail CAB "content layer" add-on
//  (mock Contentful + Slack). See demo-apps/cx-layers-preview/
//  LAYER_CONTRACT.md section 2.
//
//  What is generated vs derived:
//   • Contentful ENTRIES are never generated or persisted — they are derived
//     deterministically from the storefront config (HOLO_CX_SEED). This file
//     only needs the entry PLAN (ids + current copy + translatable strings),
//     which it mirrors locally when HOLO_CX_SEED is not loaded.
//   • ONE Gemini call returns translations (es), tone, a promo variant, a
//     "new item" and Slack bot/channel/prompts. Everything is validated; any
//     bad part falls back to a neutral default built from the brand's own copy.
//
//  Invariants:
//   • generate() NEVER rejects — it resolves with a full layer record.
//   • No image URLs, tokens, prices or entries are ever persisted.
//   • Fallback text derives only from the brand's own config: no Cavender's /
//     KS / NTO / Western strings.
//   • responseSchema has no minItems; maxOutputTokens is always set.
// ════════════════════════════════════════════════════════════════
(function (global) {
  "use strict";

  var LOCALE = { id: "es", label: "Español" };
  var GEN_TIMEOUT_MS = 90000;

  // ── tiny helpers ────────────────────────────────────────────
  function str(v) { return v == null ? "" : String(v); }
  function clean(v) {
    // strip tags + control chars, collapse whitespace
    return str(v).replace(/<[^>]*>/g, " ").replace(/[\u0000-\u001f\u00a0\u2028\u2029]/g, " ").replace(/\s+/g, " ").trim();
  }
  function cut(s, n) { s = str(s); return s.length > n ? s.slice(0, n).replace(/\s+\S*$/, "").trim() || s.slice(0, n) : s; }
  function arr(v) { return Array.isArray(v) ? v : []; }
  function hash(s) {
    var h = 5381; s = str(s);
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }
  function stripEmoji(s) {
    return str(s).replace(/^[^A-Za-z0-9$"'(]+/, "").replace(/\s+/g, " ").trim();
  }
  function withTimeout(p, ms, label) {
    return new Promise(function (resolve, reject) {
      var t = setTimeout(function () { reject(new Error(label + " timed out")); }, ms);
      Promise.resolve(p).then(function (v) { clearTimeout(t); resolve(v); }, function (e) { clearTimeout(t); reject(e); });
    });
  }
  function aborted(opts) { return !!(opts && opts.signal && opts.signal.aborted); }
  // Shared with aeo-foundations.js (which loads after this file).
  global.HOLO_CX_UTIL = { str: str, arr: arr, clean: clean, cut: cut, withTimeout: withTimeout, aborted: aborted };

  // ── context from builder state ──────────────────────────────
  // Where the storefront config lives: opts.config, else the retailCab app
  // slice, else state.config. config = { brandConfig, products|catalog }.
  function configFrom(state, opts) {
    opts = opts || {};
    state = state || {};
    var cfg = opts.config || (state.apps && state.apps.retailCab && state.apps.retailCab.config) || state.config || {};
    var bc = opts.brandConfig || cfg.brandConfig || {};
    var products = opts.products || cfg.products || cfg.catalog || state.retailCatalog || [];
    return { brandConfig: bc, products: arr(products) };
  }

  function industryFrom(state, opts) {
    if (opts && opts.industry) return clean(opts.industry);
    try {
      var rules = global.HOLO_RULES;
      var c = (rules && rules.stateToCtx) ? rules.stateToCtx(state || {}) : {};
      return clean(c.industry || "");
    } catch (e) { return ""; }
  }

  // ── entry plan (ids + current copy + translatable strings) ──
  // Mirrors HOLO_CX_SEED.build(snapshotFromConfig(...)) per the contract
  // (section 2.1). Ids are index-based so they match the real seed exactly.
  function localPlan(brandConfig, products) {
    brandConfig = brandConfig || {};
    var brand = brandConfig.brand || {};
    var copy = brandConfig.copy || {};
    var name = clean(brand.name) || "Your brand";
    var navLabels = arr(brandConfig.navCategories).map(clean).filter(Boolean).slice(0, 6);
    var first = navLabels[0] || "";
    var prods = arr(products);
    var famProds = first ? prods.filter(function (p) { return clean(p && p.category).toLowerCase() === first.toLowerCase(); }) : [];
    var cards = (famProds.length ? famProds : prods).slice(0, 3);

    var trendSeen = {};
    arr(brandConfig.styledPosts).forEach(function (s) { if (s && s.trendId) trendSeen[s.trendId] = true; });
    var nMedia = Math.min(5, Object.keys(trendSeen).length);

    var bannerText = stripEmoji(brand.promoBanner || "") || ("New arrivals at " + name);
    var entries = {};
    var ids = ["hero-image"];
    for (var i = 0; i < nMedia; i++) ids.push("img-style-" + i);
    ids.push("hero", "promo");
    cards.forEach(function (p, k) { ids.push("product-" + k); });
    ids.push("collection", "home");
    navLabels.forEach(function (l, k) { ids.push("nav-" + k); });
    ids.push("settings");

    entries.hero = {
      type: "HeroBanner",
      fields: {
        heading: clean(copy.heroTitle) || name,
        body: clean(copy.heroSub),
        ctaLabel: clean(copy.heroCta) || (first ? "Shop " + first : "Shop the collection"),
        secondaryCtaLabel: ""
      }
    };
    entries.promo = { type: "PromoBanner", fields: { message: bannerText, ctaLabel: "Learn more" } };
    entries.collection = { type: "ProductCollection", fields: { title: clean(copy.heroEyebrow) || "New Arrivals" } };
    cards.forEach(function (p, k) {
      entries["product-" + k] = { type: "ProductRef", fields: { title: clean(p && p.name), marketingCopy: cut(clean(p && p.description), 150), sku: clean(p && (p.id || p.sku)) } };
    });
    navLabels.forEach(function (l, k) { entries["nav-" + k] = { type: "NavItem", fields: { label: l } }; });
    entries.settings = { type: "SiteSettings", fields: { tone: "Warm, helpful, brand-forward" } };

    // translatableStrings (contract order, deduped, max 25)
    var strings = [];
    function add(s) { s = clean(s); if (s && strings.indexOf(s) === -1 && strings.length < 25) strings.push(s); }
    var h = entries.hero.fields;
    add(h.heading); add(h.body); add(h.ctaLabel); add(h.secondaryCtaLabel);
    add(entries.promo.fields.message); add(entries.promo.fields.ctaLabel);
    add(entries.collection.fields.title);
    navLabels.forEach(add);
    cards.slice(0, 3).forEach(function (p, k) { add(entries["product-" + k].fields.marketingCopy); });

    return { brandName: name, ids: ids, entries: entries, strings: strings, navLabels: navLabels, bannerText: bannerText };
  }

  // Prefer the real seed's ids/strings when A's module is loaded; any failure
  // or odd shape falls back to the local mirror (never throws).
  function entryPlan(brandConfig, products) {
    var plan = localPlan(brandConfig, products);
    try {
      var S = global.HOLO_CX_SEED;
      if (S && typeof S.build === "function" && typeof S.snapshotFromConfig === "function" && typeof S.ids === "function") {
        var list = S.build(S.snapshotFromConfig(brandConfig, products), {});
        var ids = S.ids(list);
        if (Array.isArray(ids) && ids.length && ids.indexOf("hero") !== -1) {
          plan.ids = ids.map(String);
          if (typeof S.translatableStrings === "function") {
            var ts = S.translatableStrings(list);
            if (Array.isArray(ts) && ts.length) plan.strings = ts.map(clean).filter(Boolean).slice(0, 25);
          }
        }
      }
    } catch (e) { /* keep local plan */ }
    return plan;
  }

  function contextFrom(state, opts) {
    var c = configFrom(state, opts);
    var plan = entryPlan(c.brandConfig, c.products);
    var copy = (c.brandConfig && c.brandConfig.copy) || {};
    return {
      brandName: plan.brandName,
      industry: industryFrom(state, opts),
      brandConfig: c.brandConfig,
      products: c.products,
      plan: plan,
      copy: copy,
      forceFresh: !!(opts && opts.forceFresh),
      sourceSig: hash(plan.brandName + "|" + str(copy.heroTitle) + "|" + c.products.length)
    };
  }

  // ── defaults ────────────────────────────────────────────────
  var DEFAULT_PROMPTS = [
    "Translate the hero to Spanish",
    "Translate the promo banner to Spanish",
    "What is pending review?",
    "Run the release now",
    "Show what is waiting for approval",
    "Publish the pending drafts"
  ];

  function defaultPromo(ctx) {
    var c = ctx.copy || {};
    var brand = ctx.brandName;
    return {
      name: "Seasonal refresh hero",
      heading: cut("Seasonal: " + (clean(c.heroTitle) || brand), 60),
      body: cut(clean(c.heroSub) || ("Discover what's new at " + brand + "."), 160),
      ctaLabel: cut(clean(c.heroCta) || "Shop now", 24),
      promoMessage: cut(ctx.plan.bannerText, 90),
      seasonLabel: "Seasonal"
    };
  }

  function defaultNewItem(ctx) {
    return { name: "New arrival", marketingCopy: cut("Fresh from the " + ctx.brandName + " collection.", 120), badge: "New" };
  }

  function defaultSlack() {
    return { botName: "ContentfulBot", channel: "cx-content-ops", suggestedPrompts: DEFAULT_PROMPTS.slice() };
  }

  // The Slack bot is regex-scripted, so suggested prompts must be ones it
  // understands. Uses A's exported matcher when present; otherwise mirrors the
  // intent regexes in slack-ui.js (translate / new item / recommend / run /
  // pending / send).
  function slackKnows(text) {
    var M = global.HOLO_CX_SLACK;
    if (M && typeof M.matchIntent === "function") {
      try { return M.matchIntent(text) !== "unknown"; } catch (e) { return false; }
    }
    var t = String(text).toLowerCase();
    return /translat|spanish|\bes\b|\b(new|add|create|make|draft)\b|recommend|aeo|quick win|\btop\b|\b(run|publish|go live)\b|release now|pending|review|waiting|status|\b(send|schedule|push|write)\b/.test(t);
  }

  function fallback(ctx) {
    ctx = ctx || {};
    return {
      version: 1,
      locale: { id: LOCALE.id, label: LOCALE.label },
      translations: [],
      tone: "Warm, practical, brand-forward",
      promoVariant: defaultPromo(ctx),
      newItem: defaultNewItem(ctx),
      slack: defaultSlack(),
      usingTemplate: true
    };
  }

  // ── validator ───────────────────────────────────────────────
  // Never throws; returns a complete data object. Output is built ONLY from
  // whitelisted text fields, so no url/image/src/icon keys can survive.
  function validate(raw, ctx) {
    ctx = ctx || {};
    raw = (raw && typeof raw === "object") ? raw : {};
    var plan = ctx.plan || { strings: [] };
    var def = fallback(ctx);
    var repairs = [];

    // translations
    var allowed = {};
    arr(plan.strings).forEach(function (s) { allowed[s] = true; });
    var seen = {};
    var translations = [];
    arr(raw.translations).forEach(function (t) {
      if (!t || typeof t !== "object") return;
      var src = clean(t.source), tgt = clean(t.target);
      if (!src || !allowed[src] || seen[src]) { if (src) repairs.push("translation dropped: unknown/duplicate source"); return; }
      if (!tgt || tgt.length > 3 * src.length + 20) { repairs.push("translation dropped: bad target for \"" + cut(src, 30) + "\""); return; }
      seen[src] = true;
      translations.push({ source: src, target: tgt });
    });

    var tone = cut(clean(raw.tone), 80);
    if (!tone) tone = def.tone;

    // promoVariant: every field non-empty and within limit, else default
    var pv = (raw.promoVariant && typeof raw.promoVariant === "object") ? raw.promoVariant : {};
    var dp = def.promoVariant;
    function pick(key, max) {
      var v = clean(pv[key]);
      if (v && v.length <= max) return v;
      if (v) repairs.push("promoVariant." + key + " too long/empty — default used");
      return dp[key];
    }
    var promoVariant = {
      name: cut(clean(pv.name), 60) || dp.name,
      heading: pick("heading", 60),
      body: pick("body", 160),
      ctaLabel: pick("ctaLabel", 24),
      promoMessage: pick("promoMessage", 90),
      seasonLabel: cut(clean(pv.seasonLabel), 24) || dp.seasonLabel
    };

    // newItem
    var ni = (raw.newItem && typeof raw.newItem === "object") ? raw.newItem : {};
    var existing = {};
    arr(ctx.products).forEach(function (p) { if (p && p.name) existing[clean(p.name).toLowerCase()] = true; });
    var niName = clean(ni.name);
    if (!niName || niName.length > 50 || existing[niName.toLowerCase()]) {
      if (niName) repairs.push("newItem.name invalid/duplicate — default used");
      niName = def.newItem.name;
    }
    var niCopy = clean(ni.marketingCopy);
    if (!niCopy || niCopy.length > 120) niCopy = def.newItem.marketingCopy;
    var niBadge = clean(ni.badge);
    if (!niBadge || niBadge.length > 12) niBadge = def.newItem.badge;
    var newItem = { name: niName, marketingCopy: niCopy, badge: niBadge };

    // slack
    var sl = (raw.slack && typeof raw.slack === "object") ? raw.slack : {};
    var botName = clean(sl.botName);
    if (!/^[A-Za-z][A-Za-z0-9 ]{1,22}(Bot|Agent)$/.test(botName)) botName = def.slack.botName;
    var channel = str(sl.channel).replace(/^#/, "").trim();
    if (!/^[a-z0-9-]{3,28}$/.test(channel)) channel = def.slack.channel;
    var prompts = [];
    arr(sl.suggestedPrompts).forEach(function (p) {
      p = clean(p);
      if (!p || p.length > 90 || prompts.indexOf(p) !== -1 || prompts.length >= 8) return;
      if (!slackKnows(p)) { repairs.push("slack prompt dropped (not understood by the bot): " + cut(p, 40)); return; }
      prompts.push(p);
    });
    for (var i = 0; i < DEFAULT_PROMPTS.length && prompts.length < 6; i++) {
      if (prompts.indexOf(DEFAULT_PROMPTS[i]) === -1) prompts.push(DEFAULT_PROMPTS[i]);
    }

    var data = {
      version: 1,
      locale: { id: LOCALE.id, label: LOCALE.label },
      translations: translations,
      tone: tone,
      promoVariant: promoVariant,
      newItem: newItem,
      slack: { botName: botName, channel: channel, suggestedPrompts: prompts },
      usingTemplate: false
    };
    Object.defineProperty(data, "_repairs", { value: repairs, enumerable: false });
    return data;
  }

  // ── prompt + schema ─────────────────────────────────────────
  function schema() {
    var s = { type: "string" };
    return {
      type: "object",
      properties: {
        version: { type: "number" },
        locale: { type: "object", properties: { id: s, label: s } },
        translations: { type: "array", items: { type: "object", properties: { source: s, target: s }, required: ["source", "target"] } },
        tone: s,
        promoVariant: {
          type: "object",
          properties: { name: s, heading: s, body: s, ctaLabel: s, promoMessage: s, seasonLabel: s },
          required: ["name", "heading", "body", "ctaLabel", "promoMessage"]
        },
        newItem: { type: "object", properties: { name: s, marketingCopy: s, badge: s }, required: ["name", "marketingCopy"] },
        slack: {
          type: "object",
          properties: { botName: s, channel: s, suggestedPrompts: { type: "array", items: s } },
          required: ["botName", "channel", "suggestedPrompts"]
        }
      },
      required: ["translations", "tone", "promoVariant", "newItem", "slack"]
    };
  }

  function promptForContentLayer(ctx) {
    var plan = ctx.plan || { strings: [], navLabels: [] };
    var names = arr(ctx.products).slice(0, 3).map(function (p) { return clean(p && p.name); }).filter(Boolean);
    var allNames = arr(ctx.products).map(function (p) { return clean(p && p.name); }).filter(Boolean).slice(0, 40);
    return [
      "You are preparing a CMS (Contentful-style) content demo for a retailer.",
      "Brand: " + ctx.brandName + (ctx.industry ? " (" + ctx.industry + ")" : "") + ".",
      "Brand navigation: " + (plan.navLabels.join(", ") || "n/a") + ".",
      "Sample products: " + (names.join("; ") || "n/a") + ".",
      "",
      "Return ONE JSON object with these keys:",
      "1. translations — translate each of these EXACT English strings into Spanish (es). Return one {source, target} pair per string; `source` must be copied character-for-character from the list; keep brand names untranslated; keep each target about the same length as its source. Strings (JSON array): " + JSON.stringify(plan.strings.slice(0, 25)),
      "2. tone — a brand voice description, at most 80 characters.",
      "3. promoVariant — a seasonal alternative hero banner for this brand: name, heading (<=60 chars), body (<=160 chars), ctaLabel (<=24 chars), promoMessage (<=90 chars), seasonLabel (one word).",
      "4. newItem — a plausible NEW product for this brand's category: name (<=50 chars, must NOT be any of: " + JSON.stringify(allNames) + "), marketingCopy (<=120 chars), badge (<=12 chars, e.g. New).",
      "5. slack — botName (ends in Bot, letters only), channel (lowercase-with-dashes, 3-28 chars), suggestedPrompts: 6 short (<=90 chars) messages a content editor might send to the bot. The bot only understands requests about: translating the hero/promo/nav to Spanish, creating a new item/product, what is pending review, and running/publishing a release.",
      "",
      "Rules: no invented prices, SKUs or image URLs. Do not mention any other retailer. Output JSON only."
    ].join("\n");
  }

  // ── record helpers ──────────────────────────────────────────
  function record(status, data, ctx, extra) {
    var r = {
      status: status,
      _failed: status === "failed",
      _reason: "",
      _generating: false,
      _progress: status === "idle" ? 0 : 1,
      _genStatus: "",
      usedGemini: status === "ready",
      generatedAt: new Date().toISOString(),
      sourceSig: ctx ? ctx.sourceSig : "",
      data: data || null
    };
    for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) r[k] = extra[k];
    return r;
  }

  // Deterministic result (Gemini off or failed): same shape, status "fallback".
  function deterministicDefaults(brandConfig, products) {
    var plan = entryPlan(brandConfig, products);
    var ctx = { brandName: plan.brandName, plan: plan, copy: (brandConfig && brandConfig.copy) || {}, products: arr(products) };
    return validateFallback(ctx);
  }
  function validateFallback(ctx) {
    var d = validate(fallback(ctx), ctx);
    d.usingTemplate = true;
    return d;
  }

  // ── layer images (built at site creation, never live) ───────
  // data.images = { id: url } for ids banner-anon, banner-member, product-1..3;
  // data.imageStatus = { id: "generated" | "fallback" }. A missing/failed
  // generated image falls back (deterministically) to the storefront's own
  // hero / product image, or is omitted when the storefront has none.
  function cssUrlOf(v) { var m = String(v == null ? "" : v).match(/url\(\s*(['"]?)(.*?)\1\s*\)/); return m ? m[2] : String(v == null ? "" : v); }
  function fallbackImages(brandConfig, products) {
    var copy = (brandConfig && brandConfig.copy) || {}, out = {};
    var a = cssUrlOf(copy.heroImage), m = cssUrlOf(copy.heroImageSignedIn);
    if (a) out["banner-anon"] = a;
    if (m) out["banner-member"] = m;
    arr(products).filter(function (p) { return p && p.name; }).slice(0, 3).forEach(function (p, i) {
      if (typeof p.image === "string" && p.image) out["product-" + (i + 1)] = p.image;
    });
    return out;
  }
  var IMG_TIMEOUT_MS = 240000;
  function addImages(rec, ctx, state, opts, onStatus) {
    if (!rec || !rec.data || rec.status === "failed" || aborted(opts)) return rec;
    var images = fallbackImages(ctx.brandConfig, ctx.products), st = {};
    Object.keys(images).forEach(function (k) { st[k] = "fallback"; });
    function done() { rec.data.images = images; rec.data.imageStatus = st; return rec; }
    var F = global.HOLO_RETAILCABFOUND, gemini = global.HOLO_GEMINI;
    if (!rec.usedGemini || !F || typeof F.generateContentLayerImages !== "function" || !gemini || typeof gemini.runImageJobs !== "function") return Promise.resolve(done());
    onStatus("Creating Contentful images…", 0.6);
    return Promise.resolve().then(function () {
      var cx = typeof F.ctxFrom === "function" ? F.ctxFrom(state || {}) : {};
      return withTimeout(F.generateContentLayerImages(cx, {
        catalog: ctx.products, products: ctx.products, signal: opts.signal,
        onProgress: function (d, t) { onStatus("Contentful images " + d + "/" + t + "…", 0.6 + (t ? 0.3 * d / t : 0)); }
      }), IMG_TIMEOUT_MS, "Content layer images");
    }).then(function (made) {
      made = made || {};
      Object.keys(made).forEach(function (k) {
        if (typeof made[k] === "string" && made[k] && /^(banner-anon|banner-member|product-[1-3])$/.test(k)) { images[k] = made[k]; st[k] = "generated"; }
      });
    }).catch(function () { /* keep fallbacks */ }).then(done);
  }

  // generate(state, { onStatus, signal, forceFresh }) -> Promise<record>. Never rejects.
  function generate(state, opts) {
    opts = opts || {};
    var onStatus = typeof opts.onStatus === "function" ? opts.onStatus : function () {};
    return generateText(state, opts).then(function (rec) {
      var ctx; try { ctx = contextFrom(state, opts); } catch (e) { return rec; }
      return addImages(rec, ctx, state, opts, onStatus).then(function (r) {
        return aborted(opts) && r && r.status !== "failed" ? record("failed", null, ctx, { _reason: "Cancelled" }) : r;
      });
    }).catch(function () { return Promise.resolve(null).then(function () { return record("failed", null, null, { _reason: "Content layer failed" }); }); });
  }
  function generateText(state, opts) {
    opts = opts || {};
    var onStatus = typeof opts.onStatus === "function" ? opts.onStatus : function () {};
    var ctx;
    try { ctx = contextFrom(state, opts); } catch (e) {
      return Promise.resolve(record("failed", null, null, { _reason: "Could not read storefront config: " + ((e && e.message) || e) }));
    }
    function useFallback(reason) {
      var d = validateFallback(ctx);
      return record("fallback", d, ctx, { usedGemini: false, _reason: reason || "" });
    }
    var gemini = global.HOLO_GEMINI;
    if (!gemini || typeof gemini.generate !== "function") return Promise.resolve(useFallback("Gemini is not available"));
    if (aborted(opts)) return Promise.resolve(record("failed", null, ctx, { _reason: "Cancelled" }));

    onStatus("Drafting the content layer…", 0.1);
    var ready = typeof gemini.isConfigured === "function"
      ? Promise.resolve().then(function () { return gemini.isConfigured(); }).catch(function () { return false; })
      : Promise.resolve(true);
    return ready.then(function (ok) {
      if (!ok) return useFallback("Gemini is not configured");
      return withTimeout(gemini.generate({
        prompt: promptForContentLayer(ctx),
        jsonMode: true,
        schema: schema(),
        temperature: 0.6,
        maxOutputTokens: 8192,
        useCache: !ctx.forceFresh
      }), GEN_TIMEOUT_MS, "Content layer generation").then(function (text) {
        if (aborted(opts)) return record("failed", null, ctx, { _reason: "Cancelled" });
        var parsed = typeof gemini.parseJson === "function" ? gemini.parseJson(text) : null;
        if (!parsed) return useFallback("Gemini returned unparseable output");
        onStatus("Checking the content layer…", 0.9);
        return record("ready", validate(parsed, ctx), ctx, { usedGemini: true });
      });
    }).catch(function (err) {
      return useFallback("Gemini call failed: " + ((err && err.message) || err));
    });
  }

  global.HOLO_CX_CONTENT = {
    generate: generate,
    promptForContentLayer: promptForContentLayer,
    schema: schema,
    validate: validate,
    fallback: fallback,
    deterministicDefaults: deterministicDefaults,
    fallbackImages: fallbackImages,
    entryPlan: entryPlan,
    contextFrom: contextFrom
  };
})(window);
