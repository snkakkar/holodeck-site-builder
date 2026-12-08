// ════════════════════════════════════════════════════════════════
//  aeo-foundations.js — window.HOLO_CX_AEO
//
//  Generator + validators for the Retail CAB "AEO layer" (Palmata answer-
//  engine report). See demo-apps/cx-layers-preview/LAYER_CONTRACT.md
//  section 3.
//
//  Three staged Gemini calls, strictly sequential:
//    1. Research  — GROUNDED free text (no JSON / schema / cache), parsed by
//                   a tolerant line parser (CATEGORY / POSITIONING /
//                   COMPETITOR / QUESTIONS).
//    2. Report    — JSON: topics, prompts, sources. Counts live in the
//                   prompt, code slices. If the JSON is truncated/unparseable
//                   we retry one call per topic (max 3 in parallel).
//    3. Actions   — JSON: recommendations that edit REAL content entries.
//                   The prompt lists the exact valid entry ids.
//  Any failure -> the whole layer falls back to a neutral, brand-
//  parametrized template (usingTemplate:true; the UI shows a visible notice).
//
//  Invariants:
//   • generate() NEVER rejects — it resolves with a full layer record.
//   • Every rec.target is an entry id the content seed will create (or null
//     with newEntry for a net-new ContentPage). Invalid targets are remapped
//     to the canonical entry of the rec's type, else converted to "create".
//   • No schema uses minItems; every JSON call sets maxOutputTokens; the
//     grounded call uses no JSON/schema/cache.
//   • Persisted data holds no image URLs/tokens/prices. External source
//     domains always end in ".example" (nothing fabricated that looks real).
//   • All output is labelled "Simulated, illustrative data".
// ════════════════════════════════════════════════════════════════
(function (global) {
  "use strict";

  var LABEL = "Simulated, illustrative data";
  var T_RESEARCH = 60000, T_REPORT = 90000, T_ACTIONS = 90000;
  var CANON_ID = { HeroBanner: "hero", PromoBanner: "promo", ProductCollection: "collection", NavItem: "nav-0", ProductRef: "product-0", SiteSettings: "settings" };
  // Fields a rec may set, per type (subset of mock-content TYPES; no refs, no
  // presentation selects, never price/inventory).
  var AFTER_KEYS = {
    HeroBanner: ["name", "heading", "body", "ctaLabel", "ctaUrl", "secondaryCtaLabel"],
    PromoBanner: ["name", "message", "ctaLabel", "ctaUrl"],
    ProductCollection: ["name", "title"],
    ProductRef: ["title", "marketingCopy", "badge"],
    NavItem: ["label", "path"],
    SiteSettings: ["tone"],
    ContentPage: ["name", "title", "slug", "summary", "body"]
  };
  var BLOCKED = /^(price|originalprice|saleprice|inventory|stock|quantity|currency)$/i;
  var TARGETABLE = /^(hero|promo|collection|settings|product-\d+|nav-\d+)$/;
  var NEUTRAL_COMPETITORS = [
    { name: "Northwind Goods", domain: "northwindgoods.example", note: "Broad-range competitor" },
    { name: "Harbor & Pine", domain: "harborandpine.example", note: "Premium-positioned competitor" },
    { name: "Summit Supply", domain: "summitsupply.example", note: "Value-positioned competitor" },
    { name: "Alder Row", domain: "alderrow.example", note: "Design-led competitor" },
    { name: "Fieldstone Co.", domain: "fieldstoneco.example", note: "Heritage competitor" },
    { name: "Lantern & Oak", domain: "lanternandoak.example", note: "Specialist competitor" },
    { name: "Meridian Market", domain: "meridianmarket.example", note: "Marketplace competitor" },
    { name: "Cobble Street", domain: "cobblestreet.example", note: "Direct-to-consumer competitor" },
    { name: "Juniper & Vale", domain: "juniperandvale.example", note: "Lifestyle competitor" }
  ];

  // ── helpers ─────────────────────────────────────────────────
  function str(v) { return v == null ? "" : String(v); }
  function arr(v) { return Array.isArray(v) ? v : []; }
  function clean(v) { return str(v).replace(/<[^>]*>/g, " ").replace(/[\u0000-\u001f\u00a0\u2028\u2029]/g, " ").replace(/\s+/g, " ").trim(); }
  function cut(s, n) { s = str(s); return s.length > n ? (s.slice(0, n).replace(/\s+\S*$/, "").trim() || s.slice(0, n)) : s; }
  function hashNum(s) {
    var h = 5381; s = str(s);
    for (var i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
    return h;
  }
  function hash(s) { return hashNum(s).toString(36); }
  function clampInt(v, lo, hi, d) {
    var n = Math.round(Number(v));
    if (!isFinite(n)) return d;
    return Math.max(lo, Math.min(hi, n));
  }
  function slug(s) { return str(s).toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""); }
  function withTimeout(p, ms, label) {
    return new Promise(function (resolve, reject) {
      var t = setTimeout(function () { reject(new Error(label + " timed out")); }, ms);
      Promise.resolve(p).then(function (v) { clearTimeout(t); resolve(v); }, function (e) { clearTimeout(t); reject(e); });
    });
  }
  function aborted(opts) { return !!(opts && opts.signal && opts.signal.aborted); }
  function hostOf(u) {
    var s = str(u).trim().toLowerCase();
    if (!s) return "";
    s = s.replace(/^[a-z]+:\/\//, "").replace(/^\/\//, "").split(/[\/?#]/)[0].replace(/:\d+$/, "");
    return /^[a-z0-9.-]+\.[a-z]{2,}$/.test(s) ? s : "";
  }
  function typeOfId(id) {
    id = str(id);
    var S = global.HOLO_CX_SEED;
    if (S && typeof S.TYPE_OF_ID === "function") { try { var t = S.TYPE_OF_ID(id); if (t) return t; } catch (e) { /* local map */ } }
    if (id === "hero") return "HeroBanner";
    if (id === "promo") return "PromoBanner";
    if (id === "collection") return "ProductCollection";
    if (id === "settings") return "SiteSettings";
    if (/^product-\d+$/.test(id)) return "ProductRef";
    if (/^nav-\d+$/.test(id)) return "NavItem";
    return "";
  }

  // ── context ─────────────────────────────────────────────────
  // Entry plan: ids + current copy of the entries the content seed will
  // create. Reuses the content foundations' plan (same source of truth);
  // otherwise a minimal plan from the brand config.
  function planFrom(brandConfig, products, opts) {
    if (opts && opts.entryIds) {
      var ids = arr(opts.entryIds).map(String);
      return { ids: ids, entries: (opts.entries && typeof opts.entries === "object") ? opts.entries : {}, navLabels: [] };
    }
    var C = global.HOLO_CX_CONTENT;
    if (C && typeof C.entryPlan === "function") {
      try { var p = C.entryPlan(brandConfig, products); if (p && p.ids && p.ids.length) return p; } catch (e) { /* minimal */ }
    }
    var copy = (brandConfig && brandConfig.copy) || {};
    var brand = (brandConfig && brandConfig.brand) || {};
    var nav = arr(brandConfig && brandConfig.navCategories).map(clean).filter(Boolean).slice(0, 6);
    var entries = {
      hero: { type: "HeroBanner", fields: { heading: clean(copy.heroTitle) || clean(brand.name), body: clean(copy.heroSub), ctaLabel: clean(copy.heroCta) } },
      promo: { type: "PromoBanner", fields: { message: clean(brand.promoBanner), ctaLabel: "Learn more" } },
      collection: { type: "ProductCollection", fields: { title: clean(copy.heroEyebrow) || "New Arrivals" } },
      settings: { type: "SiteSettings", fields: { tone: "Warm, helpful, brand-forward" } }
    };
    var out = ["hero", "promo"];
    arr(products).slice(0, 3).forEach(function (p, i) {
      out.push("product-" + i);
      entries["product-" + i] = { type: "ProductRef", fields: { title: clean(p && p.name), marketingCopy: cut(clean(p && p.description), 150) } };
    });
    out.push("collection");
    nav.forEach(function (l, i) { out.push("nav-" + i); entries["nav-" + i] = { type: "NavItem", fields: { label: l } }; });
    out.push("settings");
    return { ids: out, entries: entries, navLabels: nav };
  }

  function contextFrom(state, opts) {
    opts = opts || {};
    state = state || {};
    var cfg = opts.config || (state.apps && state.apps.retailCab && state.apps.retailCab.config) || state.config || {};
    var bc = opts.brandConfig || cfg.brandConfig || {};
    var products = arr(opts.products || cfg.products || cfg.catalog || state.retailCatalog);
    var brand = bc.brand || {};
    var c = {};
    try { c = (global.HOLO_RULES && global.HOLO_RULES.stateToCtx) ? global.HOLO_RULES.stateToCtx(state) : {}; } catch (e) { c = {}; }
    var name = clean(brand.name) || clean(c.customerName) || "Your brand";
    var plan = planFrom(bc, products, opts);
    var nav = arr(bc.navCategories).map(clean).filter(Boolean).slice(0, 6);
    var domain = hostOf(opts.domain) || hostOf(c.website) || hostOf(brand.website) || ("www." + (slug(name).replace(/-/g, "") || "brand") + ".example");
    var category = clean(opts.category) || clean(c.industry) || nav[0] || "products";
    return {
      brandName: name,
      domain: domain,
      category: category,
      navLabels: nav,
      plan: plan,
      products: products,
      copy: bc.copy || {},
      forceFresh: !!opts.forceFresh,
      sourceSig: hash(name + "|" + str((bc.copy || {}).heroTitle) + "|" + products.length)
    };
  }

  function validIds(ctx) {
    return arr(ctx.plan && ctx.plan.ids).filter(function (id) { return TARGETABLE.test(id); });
  }
  function entryField(ctx, id, key) {
    var e = ctx.plan && ctx.plan.entries && ctx.plan.entries[id];
    return clean(e && e.fields && e.fields[key]);
  }

  // ── stage 1: research (grounded free text) ──────────────────
  function promptForResearch(ctx) {
    return [
      "Research the brand \"" + ctx.brandName + "\" (" + ctx.domain + ", category: " + ctx.category + ") as an answer engine like ChatGPT or Gemini would, using web search.",
      "Reply in PLAIN TEXT using exactly these labelled lines:",
      "CATEGORY: <the product category in 2-4 words>",
      "POSITIONING: <one sentence on how the brand is positioned>",
      "COMPETITOR: <name> | <domain> | <one short line on how they compete>   (write 6 to 9 of these lines, one per competitor)",
      "QUESTIONS:",
      "- <a question a real shopper would ask an AI assistant in this category>   (8 to 10 bullet lines)",
      "No other commentary, no markdown tables."
    ].join("\n");
  }

  // Tolerant line parser: labels are case-insensitive, markdown/bullets are
  // stripped, unknown lines ignored. Returns { text, category, positioning,
  // competitors[], questions[] } — empty fields when nothing parsed.
  function parseResearch(text, brandName) {
    var out = { text: cut(clean(text), 6000), category: "", positioning: "", competitors: [], questions: [] };
    var inQ = false, seen = {};
    var self = clean(brandName).toLowerCase();
    str(text).split(/\r?\n/).forEach(function (raw) {
      var line = raw.replace(/[*_`#]/g, "").replace(/^\s*(?:[-\u2022]|\d+[.)])\s*/, "").trim();
      if (!line) { return; }
      var m = line.match(/^(category|positioning|competitor|questions?)\s*:\s*(.*)$/i);
      if (m) {
        var k = m[1].toLowerCase(), v = m[2].trim();
        inQ = false;
        if (k === "category") out.category = cut(clean(v), 60);
        else if (k === "positioning") out.positioning = cut(clean(v), 240);
        else if (k.indexOf("question") === 0) { inQ = true; if (v) out.questions.push(cut(clean(v), 140)); }
        else {
          var parts = v.split("|").map(function (x) { return x.trim(); });
          var nm = cut(clean(parts[0]), 40);
          if (!nm || nm.toLowerCase() === self || seen[nm.toLowerCase()] || out.competitors.length >= 9) return;
          seen[nm.toLowerCase()] = true;
          out.competitors.push({ name: nm, domain: hostOf(parts[1]), note: cut(clean(parts.slice(2).join(" ")), 120) });
        }
        return;
      }
      if (inQ && out.questions.length < 10) {
        var q = cut(clean(line), 140);
        if (q.length > 8) out.questions.push(q);
      }
    });
    return out;
  }

  // ── stage 2: report body ────────────────────────────────────
  var S = { type: "string" };
  function reportSchema() {
    return {
      type: "object",
      properties: {
        topics: { type: "array", items: { type: "object", properties: { id: S, name: S, note: S }, required: ["id", "name"] } },
        prompts: {
          type: "array",
          items: {
            type: "object",
            properties: {
              id: S, topic: S, q: S,
              brands: { type: "array", items: S },
              cited: { type: "boolean" },
              sentiment: { type: "string", enum: ["positive", "neutral", "negative", "none"] },
              answer: S,
              sources: { type: "array", items: S }
            },
            required: ["id", "topic", "q", "brands", "sentiment", "answer", "sources"]
          }
        },
        sources: {
          type: "array",
          items: {
            type: "object",
            properties: {
              id: S, domain: S, path: S, title: S, own: { type: "boolean" }, type: S,
              effect: { type: "string", enum: ["boosting", "hurting", "neutral"] }, note: S
            },
            required: ["id", "domain", "path", "title", "own", "effect"]
          }
        }
      },
      required: ["topics", "prompts", "sources"]
    };
  }

  function competitorNames(ctx, research) {
    var list = arr(research && research.competitors).map(function (c) { return c.name; }).filter(Boolean);
    if (list.length < 4) NEUTRAL_COMPETITORS.forEach(function (c) { if (list.length < 7 && list.indexOf(c.name) === -1) list.push(c.name); });
    return list.slice(0, 9);
  }

  function reportPromptCommon(ctx, research) {
    return [
      "Brand (the customer): " + ctx.brandName + " — site " + ctx.domain + " — category: " + ctx.category + ".",
      research && research.positioning ? "Positioning: " + research.positioning : "",
      "Competitors: " + competitorNames(ctx, research).join(", ") + ".",
      research && research.questions && research.questions.length ? "Shopper questions seen: " + research.questions.slice(0, 8).join(" / ") : "",
      "",
      "This is a SIMULATED answer-engine visibility study for a demo. Invent plausible but fictional results.",
      "Rules: in each prompt's `brands` array write the literal \"B\" for the customer brand and real competitor names from the list above; \"B\" is absent from some prompts (then sentiment is \"none\" and cited false). `sentiment` is positive|neutral|negative|none. `answer` is at most 200 characters. Every id in a prompt's `sources` must exist in `sources`. Use ids t1.., p1.., s-* . For sources with own:false use a made-up domain ending in .example (never a real domain); own:true sources use the domain " + ctx.domain + ". `effect` is boosting|hurting|neutral. Never mention any retailer outside this list. Output JSON only."
    ].filter(function (x) { return x !== ""; }).join("\n");
  }

  function promptForReport(ctx, research) {
    var tn = topicSeeds(ctx).map(function (t) { return t; });
    return [
      "Create the body of an AEO (answer-engine optimization) report.",
      reportPromptCommon(ctx, research),
      "",
      "Return: `topics` — about 6 topics (start from: " + tn.join(", ") + "); `prompts` — about 18, exactly 3 per topic, real-sounding shopper questions; the customer \"B\" appears in roughly 8 to 11 of them; `sources` — about 16, at least 4 with own:true (pages on " + ctx.domain + ", e.g. \"/\" and category pages) and at least 3 with effect boosting and 3 with effect hurting."
    ].join("\n");
  }

  function promptForTopic(ctx, research, topic, tid) {
    return [
      "Create answer-engine study results for ONE topic: \"" + topic + "\" (topic id " + tid + ").",
      reportPromptCommon(ctx, research),
      "",
      "Return: `topics` with just that one topic (id " + tid + "); `prompts` — exactly 3 shopper questions for it (ids " + tid + "-p1.." + tid + "-p3, topic " + tid + "); `sources` — 3 sources (ids " + tid + "-s1.., at least one own:true on " + ctx.domain + ")."
    ].join("\n");
  }

  // ── stage 3: actions ────────────────────────────────────────
  function actionsSchema() {
    return {
      type: "object",
      properties: {
        recommendations: {
          type: "array",
          items: {
            type: "object",
            properties: {
              id: S, group: { type: "string", enum: ["update", "create", "counter"] },
              kind: { type: "string", enum: ["quickWin", "strategic"] },
              impact: { type: "number" }, effort: { type: "number" }, topic: S, title: S, whyText: S, suggestedApproach: S,
              pages: { type: "array", items: S }, impactedPrompts: { type: "array", items: S }, competitors: { type: "array", items: S },
              page: S, target: S, type: S,
              after: {
                type: "object",
                properties: {
                  name: S, heading: S, body: S, ctaLabel: S, ctaUrl: S, secondaryCtaLabel: S, message: S,
                  title: S, marketingCopy: S, badge: S, label: S, path: S, tone: S, slug: S, summary: S
                }
              },
              newEntry: { type: "object", properties: { label: S } },
              lift: { type: "object", properties: { appears: { type: "number" }, cited: { type: "number" }, positive: { type: "number" } } }
            },
            required: ["id", "group", "kind", "impact", "effort", "topic", "title", "whyText", "impactedPrompts", "type", "after"]
          }
        }
      },
      required: ["recommendations"]
    };
  }

  function promptForActions(ctx, body) {
    var targets = validIds(ctx).map(function (id) {
      var e = ctx.plan.entries && ctx.plan.entries[id];
      return { id: id, type: typeOfId(id), current: (e && e.fields) || {} };
    });
    return [
      "You are an AEO strategist. Based on this simulated visibility report for " + ctx.brandName + " (" + ctx.domain + "), propose content actions.",
      "Topics (JSON): " + JSON.stringify(body.topics.map(function (t) { return { id: t.id, name: t.name }; })),
      "Prompts (JSON): " + JSON.stringify(body.prompts.map(function (p) { return { id: p.id, topic: p.topic, q: p.q, brandPresent: p.brands.indexOf("B") !== -1 }; })),
      "",
      "Return `recommendations`: about 11 — about 6 group \"update\" (rewrite an existing entry), about 3 group \"create\" (a net-new page: target \"\" with type ContentPage and newEntry.label), about 2 group \"counter\" (rewrite an existing entry to counter a competitor narrative).",
      "VALID entry ids for `target` on update/counter recs (use ONLY these, with the matching type): " + JSON.stringify(targets),
      "`after` holds the proposed new field values for that entry type only (HeroBanner: heading, body, ctaLabel; PromoBanner: message, ctaLabel; ProductCollection: title; ProductRef: marketingCopy, badge; NavItem: label; SiteSettings: tone; ContentPage: name, title, slug, summary, body). Never price, inventory or stock. Keep copy specific and factual; do not invent product claims.",
      "`impactedPrompts` must be ids from the Prompts list; `topic` an id from Topics; impact and effort are 1-5; `lift` = integers 0-30 { appears, cited, positive }. `kind`: quickWin if effort <= 2 else strategic. Output JSON only."
    ].join("\n");
  }

  // ── template defaults (Gemini off / any failure) ────────────
  function topicSeeds(ctx) {
    var t = arr(ctx.navLabels).slice(0, 6);
    ["Quality & returns", "Gifts & occasions", "Value & deals", "Fit & sizing", "Care & durability", "New arrivals"].forEach(function (x) {
      if (t.length < 6 && t.indexOf(x) === -1) t.push(x);
    });
    return t.slice(0, 6);
  }

  var Q_TEMPLATES = [
    "What are the best {t} to buy?",
    "Where can I find {t} that lasts?",
    "Which brands are worth it for {t}?",
    "How do I choose {t} for everyday use?",
    "Is it worth paying more for {t}?",
    "What should I look for when buying {t}?"
  ];

  function templateData(ctx) {
    var brand = ctx.brandName;
    var topics = topicSeeds(ctx).map(function (name, i) {
      return { id: "t" + (i + 1), name: name, note: "Shopper questions about " + name.toLowerCase() + "." };
    });
    var comps = NEUTRAL_COMPETITORS.slice(0, 9);
    var compNames = comps.map(function (c) { return c.name; });

    var sources = [{ id: "s-own-home", domain: ctx.domain, path: "/", title: "Home page", own: true, type: "Brand site", effect: "boosting", note: "Brand overview and returns information are quoted by answer engines." }];
    var ownTopics = topics.slice(0, 3);
    ownTopics.forEach(function (t, i) {
      sources.push({ id: "s-own-" + (i + 1), domain: ctx.domain, path: "/" + (slug(t.name) || "shop"), title: t.name + " category page", own: true, type: "Brand site", effect: i === 0 ? "hurting" : "boosting",
        note: i === 0 ? "Descriptive but light on specifics that answer engines can quote." : "Clear, specific copy is being quoted for this category." });
    });
    var ext = [
      ["Review site", "reviews", "Best of the category, compared", "hurting", "Ranks the brand below two competitors, citing missing detail."],
      ["Community", "forum", "Forum thread: what actually lasts", "boosting", "Members recommend the brand for everyday use."],
      ["Editorial", "magazine", "Buyer's guide to the category", "hurting", "Names only competitors in its top picks."],
      ["Directory", "directory", "Retailer directory", "boosting", "Listing confirms locations and returns."],
      ["Competitor site", "northwindgoods", "How to choose: an in-depth guide", "hurting", "Publishes detail this brand's pages lack."],
      ["Video", "video", "Hands-on review (video)", "boosting", "Reviewer recommends the brand."],
      ["Blog", "blog", "Buying basics explained", "neutral", "Neutral explainer; names no brand."],
      ["Guide", "care", "Care and upkeep 101", "neutral", "Generic advice."],
      ["Marketplace", "market", "Pre-owned marketplace", "neutral", "Listings only."],
      ["Reference", "wiki", "Category overview (encyclopedia)", "neutral", "Background reference."],
      ["Competitor site", "harborandpine", "Our wear-test results", "hurting", "Gives answer engines hard numbers to quote."],
      ["Review site", "roundup", "Reader-voted favorites", "boosting", "Readers name the brand among favorites."]
    ];
    ext.forEach(function (e, i) {
      sources.push({ id: "s-ext-" + (i + 1), domain: e[1] + ".example", path: "/" + slug(e[2]), title: e[2], own: false, type: e[0], effect: e[3], note: e[4] });
    });

    var prompts = [];
    var extIds = sources.filter(function (s) { return !s.own; }).map(function (s) { return s.id; });
    var ownIds = sources.filter(function (s) { return s.own; }).map(function (s) { return s.id; });
    topics.forEach(function (t, ti) {
      for (var k = 0; k < 3; k++) {
        var n = prompts.length + 1;
        var h = hashNum(brand + t.name + k);
        var present = (n % 2 === 0) || (n % 3 === 0);   // deterministic ~ 2/3 minus a few
        if (n === 1 || n === 7) present = false;
        var others = [compNames[h % compNames.length], compNames[(h >> 3) % compNames.length]];
        if (others[0] === others[1]) others[1] = compNames[(h + 1) % compNames.length];
        var brands = present ? ["B", others[0], others[1]] : [others[0], others[1]];
        var sent = present ? (n % 5 === 0 ? "negative" : (n % 2 === 0 ? "positive" : "neutral")) : "none";
        var tm = Q_TEMPLATES[(ti + k) % Q_TEMPLATES.length].replace("{t}", t.name.toLowerCase());
        prompts.push({
          id: "p" + n, topic: t.id, q: tm, brands: brands, cited: present && n % 4 !== 1, sentiment: sent,
          answer: present ? (brand + " is mentioned among options, alongside " + others[0] + ".") : (others[0] + " and " + others[1] + " are most often recommended."),
          sources: present ? [ownIds[(ti + k) % ownIds.length], extIds[h % extIds.length]] : [extIds[h % extIds.length], extIds[(h + 3) % extIds.length]]
        });
      }
    });

    var data = {
      version: 1, simulated: true, label: LABEL, usingTemplate: true,
      brand: brand, domain: ctx.domain, category: ctx.category,
      research: { text: "", competitors: comps, positioning: "" },
      topics: topics, prompts: prompts, sources: sources, recommendations: []
    };
    data.recommendations = templateRecs(ctx, data);
    return data;
  }

  // Neutral, brand-parametrized recs that read the REAL current copy and only
  // target ids that exist. `data` supplies prompt/topic ids.
  function templateRecs(ctx, data) {
    data = data || { prompts: [], topics: [] };
    var ids = validIds(ctx);
    var brand = ctx.brandName;
    var topics = arr(data.topics);
    var prompts = arr(data.prompts);
    function topicAt(i) { return (topics[i % Math.max(1, topics.length)] || { id: "t1", name: ctx.category }); }
    function promptIdsFor(tid) {
      var l = prompts.filter(function (p) { return p.topic === tid; }).map(function (p) { return p.id; });
      return (l.length ? l : prompts.map(function (p) { return p.id; })).slice(0, 3);
    }
    var recs = [];
    function add(r) {
      var t = topicAt(recs.length);
      r.topic = r.topic || t.id;
      r.impactedPrompts = promptIdsFor(r.topic);
      r.competitors = r.competitors || NEUTRAL_COMPETITORS.slice(0, 2).map(function (c) { return c.name; });
      r.pages = r.pages || ["/"];
      r.lift = r.lift || { appears: 6 + (recs.length * 2) % 9, cited: 10 + (recs.length * 3) % 14, positive: 4 + recs.length % 7 };
      r.kind = r.effort <= 2 ? "quickWin" : "strategic";
      recs.push(r);
    }
    var hero = ids.indexOf("hero") !== -1, promo = ids.indexOf("promo") !== -1, coll = ids.indexOf("collection") !== -1;
    var cat = ctx.category;
    var catLow = cat.toLowerCase();
    if (hero) add({ group: "update", impact: 5, effort: 1, title: "Make the hero state what the brand offers in plain, quotable language.", whyText: "Answer engines quote the first clear statement they find. The current hero leads with mood rather than a direct answer.", suggestedApproach: "Rewrite the hero heading and body so each sentence answers a shopper question.", page: "Home page", target: "hero", type: "HeroBanner",
      after: { heading: cut(entryField(ctx, "hero", "heading") || brand, 40) + ": " + catLow + " with clear specs", body: "Browse " + catLow + " from " + brand + " with straightforward sizing, materials and returns information on every page.", ctaLabel: entryField(ctx, "hero", "ctaLabel") || "Shop now" } });
    if (promo) add({ group: "update", impact: 3, effort: 1, title: "Promote the returns promise in the site-wide banner.", whyText: "Returns and shipping terms are frequently asked and rarely found on competitor pages.", suggestedApproach: "Replace the banner message with the returns promise.", page: "Site-wide promo banner", target: "promo", type: "PromoBanner",
      after: { message: "Easy returns on every order at " + brand, ctaLabel: "Returns policy" } });
    if (ids.indexOf("product-0") !== -1) add({ group: "update", impact: 4, effort: 1, title: "Add extractable detail to the featured product copy.", whyText: "Product copy without materials or fit detail gives answer engines nothing to cite.", suggestedApproach: "Add material, fit and care facts that match the product data.", page: "Product page (featured item)", target: "product-0", type: "ProductRef",
      after: { marketingCopy: cut(entryField(ctx, "product-0", "marketingCopy") || ("A " + catLow + " staple from " + brand + "."), 110) + " Specs and care details are listed on the product page.", badge: "Details added" } });
    if (coll) add({ group: "update", impact: 4, effort: 3, title: "Lead the featured collection with evidence, not mood.", whyText: "Collection titles are used as extractable labels by answer engines.", suggestedApproach: "Retitle the collection around what it contains and who it suits.", page: "Featured collection", target: "collection", type: "ProductCollection",
      after: { title: cut(entryField(ctx, "collection", "title") || "Featured", 30) + ": " + catLow + " we recommend" } });
    if (ids.indexOf("nav-0") !== -1) add({ group: "update", impact: 3, effort: 3, title: "Rename the first navigation entry to match search intent.", whyText: "Navigation labels are read as category names; shopper queries use more specific wording.", suggestedApproach: "Use the phrase shoppers type, not an internal label.", page: "Primary navigation", target: "nav-0", type: "NavItem",
      after: { label: cut((entryField(ctx, "nav-0", "label") || cat) + " guide", 28) } });
    if (ids.indexOf("settings") !== -1) add({ group: "update", impact: 3, effort: 4, title: "Shift the site tone from aspirational to factual and comparative.", whyText: "Answer engines prefer concrete, comparative statements over brand voice.", suggestedApproach: "Update the site tone guideline and apply it to new copy.", page: "Site settings (tone)", target: "settings", type: "SiteSettings",
      after: { tone: "Factual, specific and comparative — lead with materials, fit and returns." } });
    var t1 = topicAt(0).name, t2 = topicAt(1).name, t3 = topicAt(2).name;
    [[t1, "A buyer's guide to " + t1.toLowerCase(), 5, 3], [t2, "How to choose " + t2.toLowerCase() + ": what to check", 4, 4], [t3, "Frequently asked questions: " + t3.toLowerCase(), 3, 2]].forEach(function (c, i) {
      add({ group: "create", impact: c[2], effort: c[3], topic: topicAt(i).id, title: "Publish: " + c[1] + ".", whyText: "No page on the site directly answers shopper questions about " + c[0].toLowerCase() + ".", suggestedApproach: "Publish a plain-language guide with specifics and a short FAQ.", page: "New page: " + c[0], target: null, type: "ContentPage", newEntry: { label: cut(c[1], 60) },
        after: { name: cut(c[0] + " guide", 50), title: cut(c[1], 80), slug: slug(c[1]).slice(0, 60), summary: "A practical guide to " + c[0].toLowerCase() + " from " + brand + ".", body: "Key points to check, how to compare options, and answers to the questions shoppers ask most about " + c[0].toLowerCase() + "." } });
    });
    var ct = ids.indexOf("settings") !== -1 ? "settings" : (hero ? "hero" : (promo ? "promo" : ""));
    if (ct) {
      add({ group: "counter", impact: 4, effort: 3, title: "Counter the lifestyle-only narrative with verifiable detail.", whyText: "Competitors are cited for hard detail; the brand is described in general terms.", suggestedApproach: "Resurface the brand's concrete credentials in site-wide copy.", page: "Site-wide copy", target: ct, type: typeOfId(ct),
        after: ct === "settings" ? { tone: "Specific and evidence-led — state materials, fit and returns before style." } : (ct === "hero" ? { body: "Specific materials, honest sizing and simple returns — everything you need to choose with confidence." } : { message: "Specifics before style: materials, fit and returns" }) });
      add({ group: "counter", impact: 3, effort: 2, title: "Counter the 'pricey for what you get' narrative with a value breakdown.", whyText: "Value questions are frequent, and the current copy does not address them.", suggestedApproach: "State what the price includes in the featured copy.", page: "Site-wide copy", target: ct, type: typeOfId(ct),
        after: ct === "settings" ? { tone: "Transparent about value — explain what the price includes." } : (ct === "hero" ? { ctaLabel: "See what's included" } : { ctaLabel: "See what's included" }) });
    }
    recs.forEach(function (r, i) { r.id = "r" + (i + 1); });
    return recs;
  }

  // ── validator ───────────────────────────────────────────────
  // validate(raw, ctx) -> { data, repairs[] }. Never throws; always returns a
  // structurally complete data object (template parts fill gaps).
  function validate(raw, ctx) {
    ctx = ctx || contextFrom({}, {});
    var repairs = [];
    function fix(m) { repairs.push(m); }
    raw = (raw && typeof raw === "object") ? raw : {};
    var tpl = null;
    function template() { return tpl || (tpl = templateData(ctx)); }

    // research (sanitized echo)
    var rr = (raw.research && typeof raw.research === "object") ? raw.research : {};
    var research = {
      text: cut(clean(rr.text), 6000),
      competitors: arr(rr.competitors).filter(function (c) { return c && clean(c.name); }).slice(0, 9).map(function (c) {
        return { name: cut(clean(c.name), 40), domain: hostOf(c.domain), note: cut(clean(c.note), 120) };
      }),
      positioning: cut(clean(rr.positioning), 240)
    };
    var compNames = competitorNames(ctx, research);

    // topics
    var tmap = {}, topics = [];
    arr(raw.topics).slice(0, 8).forEach(function (t) {
      if (!t || !clean(t.name)) return;
      var id = "t" + (topics.length + 1);
      if (t.id != null && !tmap[str(t.id)]) tmap[str(t.id)] = id;
      topics.push({ id: id, name: cut(clean(t.name), 48), note: cut(clean(t.note), 160) });
    });
    if (!topics.length) { topics = template().topics.map(function (t) { return { id: t.id, name: t.name, note: t.note }; }); fix("no usable topics — template topics used"); }

    // sources
    var smap = {}, sources = [], used = {};
    arr(raw.sources).slice(0, 24).forEach(function (s) {
      if (!s || typeof s !== "object") return;
      var title = cut(clean(s.title), 100);
      if (!title && !clean(s.domain)) return;
      var own = s.own === true;
      var domain;
      if (own) domain = ctx.domain;
      else {
        var h = hostOf(s.domain) || ("source" + (sources.length + 1) + ".example");
        domain = /\.example$/.test(h) ? h : h.replace(/\.[a-z]{2,}$/, "") + ".example";
        if (domain !== h) fix("source domain \"" + h + "\" rewritten to a .example host");
      }
      var id = str(s.id).trim();
      if (!/^s-[A-Za-z0-9-]+$/.test(id) || used[id]) {
        var nid = "s-" + (own ? "own-" : "ext-") + (sources.length + 1);
        while (used[nid]) nid += "x";
        if (id) fix("source id \"" + id + "\" re-sequenced");
        if (id && smap[id] == null) smap[id] = nid;
        id = nid;
      } else smap[id] = id;
      used[id] = true;
      var path = str(s.path).trim();
      if (path.charAt(0) !== "/") path = "/" + path;
      var eff = /^(boosting|hurting|neutral)$/.test(s.effect) ? s.effect : "neutral";
      sources.push({ id: id, domain: domain, path: cut(path.replace(/[\s<>"]/g, ""), 120), title: title || domain, own: own,
        type: cut(clean(s.type), 24) || (own ? "Brand site" : "Web page"), effect: eff, note: cut(clean(s.note), 200) });
    });
    if (!sources.some(function (s) { return s.own; })) {
      var tHome = template().sources[0];
      var hid = "s-own-home"; while (used[hid]) hid += "x";
      used[hid] = true;
      sources.unshift({ id: hid, domain: tHome.domain, path: "/", title: tHome.title, own: true, type: tHome.type, effect: "boosting", note: tHome.note });
      fix("no own-site source — home page source added");
    }
    // effect balance: at least 3 boosting and 3 hurting (needs >= 6 sources)
    if (sources.length >= 6) {
      ["boosting", "hurting"].forEach(function (want) {
        var other = want === "boosting" ? "hurting" : "boosting";
        var have = sources.filter(function (s) { return s.effect === want; }).length;
        for (var pass = 0; pass < 2 && have < 3; pass++) {
          for (var i = sources.length - 1; i >= 0 && have < 3; i--) {
            if (sources[i].effect === "neutral" || (pass === 1 && sources[i].effect === other && sources.filter(function (s) { return s.effect === other; }).length > 3)) {
              sources[i].effect = want; have++; fix("source effect rebalanced to " + want);
            }
          }
        }
      });
    }

    // prompts
    var pmap = {}, prompts = [];
    arr(raw.prompts).slice(0, 24).forEach(function (p) {
      if (!p || typeof p !== "object" || !clean(p.q)) return;
      var id = "p" + (prompts.length + 1);
      if (p.id != null && pmap[str(p.id)] == null) pmap[str(p.id)] = id;
      var topic = tmap[str(p.topic)];
      if (!topic) {
        topic = topics[prompts.length % topics.length].id;
        fix("prompt " + id + " topic missing/unknown — assigned " + topic);
      }
      var brands = [];
      arr(p.brands).forEach(function (b) {
        b = cut(clean(b), 40);
        if (!b || b.toLowerCase() === ctx.brandName.toLowerCase()) b = b ? "B" : "";
        if (b && brands.indexOf(b) === -1 && brands.length < 6) brands.push(b);
      });
      if (!brands.length) brands.push(compNames[prompts.length % compNames.length]);
      var srcs = [];
      arr(p.sources).forEach(function (sid) { var m = smap[str(sid)]; if (m && srcs.indexOf(m) === -1) srcs.push(m); });
      if (srcs.length < arr(p.sources).length) fix("prompt " + id + " referenced unknown sources — dropped");
      if (!srcs.length) {
        srcs.push(sources.filter(function (s) { return s.own; })[0].id);
        fix("prompt " + id + " had no valid source — own-site source added");
      }
      prompts.push({ id: id, topic: topic, q: cut(clean(p.q), 160), brands: brands, cited: p.cited === true, sentiment: str(p.sentiment), answer: cut(clean(p.answer), 300), sources: srcs.slice(0, 4) });
    });
    if (prompts.length < 6) {
      var tp = template();
      topics = tp.topics.map(function (t) { return { id: t.id, name: t.name, note: t.note }; });
      sources = tp.sources.map(function (s) { return Object.assign({}, s); });
      prompts = tp.prompts.map(function (p) { return Object.assign({}, p, { brands: p.brands.slice(), sources: p.sources.slice() }); });
      pmap = {}; prompts.forEach(function (p) { pmap[p.id] = p.id; });
      tmap = {}; topics.forEach(function (t) { tmap[t.id] = t.id; });
      raw = Object.assign({}, raw, { recommendations: [] });
      fix("fewer than 6 usable prompts — template report body used");
    }
    prompts.forEach(function (p) {
      var inB = p.brands.indexOf("B") !== -1;
      if (!/^(positive|neutral|negative|none)$/.test(p.sentiment)) p.sentiment = inB ? "neutral" : "none";
      if (!inB) { p.sentiment = "none"; p.cited = false; }
      else if (p.sentiment === "none") p.sentiment = "neutral";
    });
    // balance guard: B in 3..(n-2) prompts
    var n = prompts.length;
    if (n >= 5) {
      var order = prompts.map(function (p, i) { return { i: i, h: hashNum(p.id + p.q) }; }).sort(function (a, b) { return a.h - b.h; });
      var present = function () { return prompts.filter(function (p) { return p.brands.indexOf("B") !== -1; }).length; };
      var guard = 0;
      while (present() < 3 && guard++ < n) {
        var pick = order.filter(function (o) { return prompts[o.i].brands.indexOf("B") === -1; })[0];
        if (!pick) break;
        var pp = prompts[pick.i]; pp.brands.unshift("B"); pp.sentiment = "neutral"; fix("prompt " + pp.id + " flipped to include the brand (balance)");
      }
      guard = 0;
      while (present() > n - 2 && guard++ < n) {
        var pk = order.slice().reverse().filter(function (o) { return prompts[o.i].brands.indexOf("B") !== -1; })[0];
        if (!pk) break;
        var q = prompts[pk.i];
        q.brands = q.brands.filter(function (b) { return b !== "B"; });
        if (!q.brands.length) q.brands.push(compNames[0]);
        q.sentiment = "none"; q.cited = false; fix("prompt " + q.id + " flipped to exclude the brand (balance)");
      }
    }

    // recommendations
    var ids = validIds(ctx);
    var idSet = {}; ids.forEach(function (i) { idSet[i] = true; });
    var recs = [];
    arr(raw.recommendations).slice(0, 20).forEach(function (r) {
      var rec = cleanRec(r, ctx, idSet, pmap, tmap, topics, prompts, fix);
      if (rec) recs.push(rec);
    });
    var seenTitle = {};
    recs = recs.filter(function (r) { var k = r.title.toLowerCase(); if (seenTitle[k]) return false; seenTitle[k] = true; return true; });
    if (recs.length < 6) {
      var have = {}; recs.forEach(function (r) { have[r.title.toLowerCase()] = true; });
      var shell = { prompts: prompts, topics: topics };
      templateRecs(ctx, shell).forEach(function (t) {
        if (recs.length < 6 && !have[t.title.toLowerCase()]) { recs.push(t); fix("recommendation topped up from template: " + cut(t.title, 40)); }
      });
    }
    recs = recs.slice(0, 12);
    recs.forEach(function (r, i) { r.id = "r" + (i + 1); });

    var data = {
      version: 1, simulated: true, label: LABEL, usingTemplate: false,
      brand: ctx.brandName, domain: ctx.domain, category: cut(clean(raw.category), 60) || ctx.category,
      research: research, topics: topics, prompts: prompts, sources: sources, recommendations: recs
    };
    return { data: data, repairs: repairs };
  }

  function cleanRec(r, ctx, idSet, pmap, tmap, topics, prompts, fix) {
    if (!r || typeof r !== "object") return null;
    var title = cut(clean(r.title), 160);
    if (!title) return null;
    // impacted prompts: remap, drop unknown; none left -> drop rec
    var imp = [];
    arr(r.impactedPrompts).forEach(function (pid) { var m = pmap[str(pid)]; if (m && imp.indexOf(m) === -1) imp.push(m); });
    if (!imp.length) { fix("recommendation \"" + cut(title, 30) + "\" dropped: no valid impactedPrompts"); return null; }

    var type = str(r.type).trim();
    var target = r.target == null ? null : str(r.target).trim();
    var group = /^(update|create|counter)$/.test(r.group) ? r.group : "";
    var newEntry = null;
    if (target === "" || target === "null") target = null;

    if (target != null && !idSet[target]) {
      var canon = CANON_ID[type];
      if (canon && idSet[canon]) { fix("rec target \"" + target + "\" invalid — remapped to " + canon); target = canon; }
      else { fix("rec target \"" + target + "\" invalid — converted to a new page"); target = null; type = "ContentPage"; group = "create"; }
    }
    if (target != null) {
      var real = typeOfId(target);
      if (type !== real) { if (type) fix("rec type \"" + type + "\" corrected to " + real + " for target " + target); type = real; }
      if (group === "create") group = "update";
    } else {
      type = "ContentPage"; group = "create";
      var lbl = r.newEntry && typeof r.newEntry === "object" ? cut(clean(r.newEntry.label), 80) : "";
      newEntry = { label: lbl || cut(title, 80) };
    }
    if (!group) group = "update";

    // after: only valid keys for the type, no blocked/empty values
    var allowed = AFTER_KEYS[type] || [];
    var srcAfter = (r.after && typeof r.after === "object") ? r.after : {};
    var after = {};
    allowed.forEach(function (k) {
      if (BLOCKED.test(k)) return;
      var v = clean(srcAfter[k]);
      if (!v) return;
      var max = k === "body" ? (type === "ContentPage" ? 1200 : 400) : (k === "summary" ? 300 : 200);
      after[k] = cut(v, max);
    });
    Object.keys(srcAfter).forEach(function (k) { if (allowed.indexOf(k) === -1 || BLOCKED.test(k)) { /* dropped silently: keys for other types */ } });
    if (type === "ContentPage") {
      if (!after.title) after.title = newEntry ? newEntry.label : title;
      if (!after.name) after.name = cut(after.title, 50);
      if (!after.slug) after.slug = slug(after.title).slice(0, 60);
    }
    if (!Object.keys(after).length) { fix("recommendation \"" + cut(title, 30) + "\" dropped: empty after"); return null; }

    var topic = tmap[str(r.topic)] || topics[0].id;
    var lift = (r.lift && typeof r.lift === "object") ? r.lift : {};
    var effort = clampInt(r.effort, 1, 5, 3), impact = clampInt(r.impact, 1, 5, 3);
    var pages = arr(r.pages).map(function (p) { return cut(clean(p), 80); }).filter(Boolean).slice(0, 4);
    return {
      id: "r0", group: group, kind: /^(quickWin|strategic)$/.test(r.kind) ? r.kind : (effort <= 2 ? "quickWin" : "strategic"),
      impact: impact, effort: effort, topic: topic, title: title,
      whyText: cut(clean(r.whyText), 400) || title,
      suggestedApproach: cut(clean(r.suggestedApproach), 300),
      pages: pages.length ? pages : ["/"], impactedPrompts: imp.slice(0, 6),
      competitors: arr(r.competitors).map(function (c) { return cut(clean(c), 40); }).filter(Boolean).slice(0, 3),
      page: cut(clean(r.page), 80) || (target ? target : "New page"),
      target: target, type: type, after: after, newEntry: newEntry,
      lift: { appears: clampInt(lift.appears, 0, 30, 8), cited: clampInt(lift.cited, 0, 30, 12), positive: clampInt(lift.positive, 0, 30, 5) }
    };
  }

  // ── records + generation ────────────────────────────────────
  function record(status, data, ctx, extra) {
    var r = {
      status: status, _failed: status === "failed", _reason: "", _generating: false, _progress: 1, _genStatus: "",
      usedGemini: status === "ready", generatedAt: new Date().toISOString(), sourceSig: ctx ? ctx.sourceSig : "", data: data || null
    };
    for (var k in extra) if (Object.prototype.hasOwnProperty.call(extra, k)) r[k] = extra[k];
    return r;
  }

  function templateValidated(ctx) {
    var t = templateData(ctx);
    var v = validate(t, ctx).data;
    v.usingTemplate = true;
    return v;
  }

  function jsonCall(gemini, opts) {
    return withTimeout(gemini.generate(opts.call), opts.ms, opts.label).then(function (text) {
      var parsed = typeof gemini.parseJson === "function" ? gemini.parseJson(text) : null;
      if (!parsed) throw new Error(opts.label + " returned unparseable JSON");
      return parsed;
    });
  }

  // Stage 2, with per-topic retry when the single call fails/truncates.
  function runReport(gemini, ctx, research, runOpts) {
    var main = jsonCall(gemini, {
      label: "AEO report", ms: T_REPORT,
      call: { prompt: promptForReport(ctx, research), jsonMode: true, schema: reportSchema(), temperature: 0.5, maxOutputTokens: 32768, useCache: !ctx.forceFresh }
    }).then(function (j) {
      if (!arr(j.prompts).length) throw new Error("AEO report had no prompts");
      return j;
    });
    return main.catch(function () {
      if (aborted(runOpts)) throw new Error("Cancelled");
      var seeds = topicSeeds(ctx);
      var results = new Array(seeds.length);
      var next = 0;
      function worker() {
        if (next >= seeds.length) return Promise.resolve();
        var i = next++;
        var tid = "t" + (i + 1);
        return jsonCall(gemini, {
          label: "AEO topic " + tid, ms: T_REPORT,
          call: { prompt: promptForTopic(ctx, research, seeds[i], tid), jsonMode: true, schema: reportSchema(), temperature: 0.5, maxOutputTokens: 8192, useCache: !ctx.forceFresh }
        }).then(function (j) { results[i] = { tid: tid, name: seeds[i], j: j }; }, function () { results[i] = null; }).then(worker);
      }
      return Promise.all([worker(), worker(), worker()]).then(function () {
        var topics = [], prompts = [], sources = [];
        results.forEach(function (r) {
          if (!r) return;
          topics.push({ id: r.tid, name: r.name, note: "" });
          arr(r.j.sources).forEach(function (s) { if (s && s.id) { s.id = "s-" + r.tid + "-" + str(s.id).replace(/^s-/, ""); } sources.push(s); });
          arr(r.j.prompts).slice(0, 3).forEach(function (p, k) {
            if (!p) return;
            p.topic = r.tid; p.id = r.tid + "-p" + (k + 1);
            p.sources = arr(p.sources).map(function (x) { return "s-" + r.tid + "-" + str(x).replace(/^s-/, "").replace(new RegExp("^" + r.tid + "-"), ""); });
            prompts.push(p);
          });
        });
        if (topics.length < 3 || prompts.length < 9) throw new Error("AEO per-topic retry produced too little");
        var tpl = templateData(ctx);
        tpl.sources.filter(function (s) { return s.own; }).forEach(function (s) { sources.push(s); });
        return { topics: topics, prompts: prompts, sources: sources };
      });
    });
  }

  // generate(state, { onStatus, signal, forceFresh }) -> Promise<record>. Never rejects.
  function generate(state, opts) {
    opts = opts || {};
    var onStatus = typeof opts.onStatus === "function" ? opts.onStatus : function () {};
    var ctx;
    try { ctx = contextFrom(state, opts); } catch (e) {
      return Promise.resolve(record("failed", null, null, { _progress: 0, _reason: "Could not read storefront config: " + ((e && e.message) || e) }));
    }
    function useFallback(reason) {
      return record("fallback", templateValidated(ctx), ctx, { usedGemini: false, _reason: reason || "" });
    }
    var gemini = global.HOLO_GEMINI;
    if (!gemini || typeof gemini.generate !== "function") return Promise.resolve(useFallback("Gemini is not available"));
    if (aborted(opts)) return Promise.resolve(record("failed", null, ctx, { _progress: 0, _reason: "Cancelled" }));

    var ready = typeof gemini.isConfigured === "function"
      ? Promise.resolve().then(function () { return gemini.isConfigured(); }).catch(function () { return false; })
      : Promise.resolve(true);
    var research = parseResearch("", ctx.brandName);

    return ready.then(function (ok) {
      if (!ok) return useFallback("Gemini is not configured");
      onStatus("Researching how answer engines see the brand…", 0.1);
      // Stage 1 — grounded free text. NO jsonMode / schema / cache.
      return withTimeout(gemini.generate({ prompt: promptForResearch(ctx), groundWithSearch: true, maxOutputTokens: 2048 }), T_RESEARCH, "AEO research")
        .then(function (text) { research = parseResearch(text, ctx.brandName); }, function () { /* empty parse -> neutral competitors */ })
        .then(function () {
          if (aborted(opts)) return record("failed", null, ctx, { _progress: 0, _reason: "Cancelled" });
          onStatus("Building the visibility report…", 0.35);
          return runReport(gemini, ctx, research, opts).then(function (body) {
            if (aborted(opts)) return record("failed", null, ctx, { _progress: 0, _reason: "Cancelled" });
            var v1 = validate({ topics: body.topics, prompts: body.prompts, sources: body.sources, research: research, category: research.category }, ctx);
            onStatus("Drafting content recommendations…", 0.7);
            return jsonCall(gemini, {
              label: "AEO actions", ms: T_ACTIONS,
              call: { prompt: promptForActions(ctx, v1.data), jsonMode: true, schema: actionsSchema(), temperature: 0.5, maxOutputTokens: 16384, useCache: !ctx.forceFresh }
            }).then(function (acts) {
              if (aborted(opts)) return record("failed", null, ctx, { _progress: 0, _reason: "Cancelled" });
              onStatus("Checking the report…", 0.95);
              // The stage-2 data is already validated, so ids are final: feed it back
              // as the base with the raw recs so prompt/topic ids map 1:1.
              var res = validate({
                topics: v1.data.topics, prompts: v1.data.prompts, sources: v1.data.sources, research: research, category: v1.data.category,
                recommendations: arr(acts.recommendations)
              }, ctx);
              return record("ready", res.data, ctx, { usedGemini: true });
            });
          });
        });
    }).catch(function (err) {
      return useFallback("AEO generation failed: " + ((err && err.message) || err));
    });
  }

  global.HOLO_CX_AEO = {
    generate: generate,
    validate: validate,
    templateData: templateData,
    templateRecs: templateRecs,
    parseResearch: parseResearch,
    promptForResearch: promptForResearch,
    promptForReport: promptForReport,
    promptForTopic: promptForTopic,
    promptForActions: promptForActions,
    reportSchema: reportSchema,
    actionsSchema: actionsSchema,
    contextFrom: contextFrom
  };
})(window);
