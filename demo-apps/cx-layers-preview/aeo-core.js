// ════════════════════════════════════════════════════════════════
//  AEO CORE  (window.HOLO_AEO)  — pure, no DOM, no network.
//  Replaces aeo-fixture.js. The persisted raw data (LAYER_CONTRACT.md 3.1:
//  topics, prompts, sources, recommendations, research competitors) is
//  validated and then turned into the full report. EVERY number is computed
//  from the prompt rows, so tiles, coverage map and rank always agree.
//  Competitors are fictional; domains use the reserved .example TLD.
//  This is NOT real answer-engine data and every view says so.
//    HOLO_AEO.validate(data, ctx)    -> { data, repairs[] }
//    HOLO_AEO.buildReport(data, ctx) -> report
//    HOLO_AEO.templateData(ctx)      -> raw data (neutral template defaults)
//    HOLO_AEO.templateRecs(ctx, data)-> recommendations[]
//  ctx = { entries: [seed entries], brandName, domain?, category? }
// ════════════════════════════════════════════════════════════════
(function (global) {
  "use strict";

  var SIMULATED_LABEL = "Simulated, illustrative data";
  var RUNS = 10;   // each prompt is "run" this many times against the answer engines (simulated)
  var SENT = ["positive", "neutral", "negative", "none"];
  var SENT_LABEL = { positive: "Positive", neutral: "Neutral", negative: "Negative", none: "Not mentioned" };
  var NEUTRAL_COMPETITORS = [
    { name: "Northwind Goods", domain: "northwindgoods.example", note: "Large online retailer" },
    { name: "Harbor & Pine", domain: "harborandpine.example", note: "Specialist retailer" },
    { name: "Summit Supply", domain: "summitsupply.example", note: "Value-focused retailer" },
    { name: "Alder Row", domain: "alderrow.example", note: "Premium boutique" },
    { name: "Fieldstone Co.", domain: "fieldstoneco.example", note: "Heritage brand" },
    { name: "Cobalt Mercantile", domain: "cobaltmercantile.example", note: "Marketplace" },
    { name: "Juniper Lane", domain: "juniperlane.example", note: "Lifestyle label" },
    { name: "Basil & Birch", domain: "basilandbirch.example", note: "Boutique" },
    { name: "Quarry Outfitters", domain: "quarryoutfitters.example", note: "Outfitter" }
  ];
  var GENERIC = [
    ["Buying guide", "guides.buyersdesk.example", "/buying-guide", "Guide"],
    ["Customer reviews roundup", "reviews.openshelf.example", "/roundup", "Review site"],
    ["Seasonal trends", "style.weeklyedit.example", "/trends", "Editorial"],
    ["Fit and sizing questions answered", "answers.askaround.example", "/q/fit", "Community"],
    ["Local stores near you", "local.shopmain.example", "/stores", "Directory"],
    ["Materials explained", "learn.makerhouse.example", "/materials", "Reference"],
    ["Care and storage tips", "tips.carenotes.example", "/care", "Blog"],
    ["Seasonal sale tracker", "deals.pricewatch.example", "/sales", "Marketplace"]
  ];
  var NOTES = {
    pos: ["publishes specs and details buyers can check", "proven durability and strong reviews", "clear value for the price"],
    neg: ["thinner evidence than competitors on materials", "described as less proven for heavy use", "pricier for what the pages explain"],
    neu: ["mentioned as an alternative", "named without a clear recommendation"]
  };
  // Fields each entry type may carry in a recommendation's `after` (text fields only).
  var TYPE_KEYS = {
    HeroBanner: ["heading", "body", "ctaLabel", "secondaryCtaLabel"],
    PromoBanner: ["message", "ctaLabel"],
    ProductRef: ["title", "marketingCopy", "badge"],
    ProductCollection: ["title"],
    NavItem: ["label"],
    SiteSettings: ["tone"],
    ContentPage: ["name", "title", "slug", "summary", "body"]
  };
  var CANON = { HeroBanner: "hero", PromoBanner: "promo", ProductCollection: "collection", NavItem: "nav-0", ProductRef: "product-0", SiteSettings: "settings" };
  var BLOCKED = /^(price|originalprice|saleprice|compareatprice|inventory|stock|stocklevel|quantity|currency)$/i;

  function str(v) { return v == null ? "" : String(v); }
  function arr(v) { return Array.isArray(v) ? v : []; }
  function clone(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }
  function hsh(s) { var h = 7; s = String(s); for (var i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) % 100003; } return h; }
  function ord(n) { var s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  function pct(a, b) { return b ? Math.round((a / b) * 100) : 0; }
  function slug(name) { return str(name || "brand").toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 24) || "brand"; }
  function dash(name) { return str(name).toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, ""); }
  function firstSentence(t) { var m = str(t).match(/^[\s\S]*?[.!?](?=\s|$)/); return (m ? m[0] : str(t)).trim(); }
  function entryIdsOf(ctx) { return arr(ctx && ctx.entries).map(function (e) { return e.id; }); }
  function typeOfId(id) {
    id = str(id);
    if (id === "hero") return "HeroBanner";
    if (id === "promo") return "PromoBanner";
    if (id === "collection") return "ProductCollection";
    if (id === "settings") return "SiteSettings";
    if (/^product-\d+$/.test(id)) return "ProductRef";
    if (/^nav-\d+$/.test(id)) return "NavItem";
    return "";
  }
  function entryOf(ctx, id) { return arr(ctx && ctx.entries).filter(function (e) { return e.id === id; })[0] || null; }
  function fieldsOf(ctx, id, keys) {
    var e = entryOf(ctx, id), out = {};
    if (!e) return out;
    (keys || Object.keys(e.fields)).forEach(function (k) { var v = e.fields[k]; if (v != null && typeof v !== "object") out[k] = v; });
    return out;
  }
  function brandOf(data, ctx) { return str(data && data.brand) || str(ctx && ctx.brandName) || "The brand"; }
  function domainOf(data, ctx) { return str(data && data.domain) || str(ctx && ctx.domain) || ("www." + slug(brandOf(data, ctx)) + ".example"); }

  // ── deterministic metrics (same logic the fixture used) ──
  function compute(rows, competitors) {
    var n = rows.length;
    var appears = rows.filter(function (r) { return r.brands.indexOf("B") !== -1; });
    var cited = rows.filter(function (r) { return r.cited; });
    var positive = appears.filter(function (r) { return r.sentiment === "positive"; });
    var names = ["B"].concat(competitors);
    var stats = names.map(function (nm) {
      var hits = rows.filter(function (r) { return r.brands.indexOf(nm) !== -1; });
      var avgPos = hits.length ? hits.reduce(function (a, r) { return a + r.brands.indexOf(nm) + 1; }, 0) / hits.length : 99;
      return { name: nm, mentions: hits.length, avgPos: avgPos, share: pct(hits.length, n) };
    }).sort(function (a, b) { return b.mentions - a.mentions || a.avgPos - b.avgPos; });
    var rank = stats.map(function (x) { return x.name; }).indexOf("B") + 1;
    return { total: n, appearsPct: pct(appears.length, n), citedPct: pct(cited.length, n), positivePct: pct(positive.length, appears.length),
      appearsN: appears.length, citedN: cited.length, positiveN: positive.length, rank: rank, of: names.length, leaderboard: stats };
  }
  function coverage(rows, topics) {
    return topics.map(function (t) {
      var counts = { positive: 0, neutral: 0, negative: 0, none: 0 };
      var rs = rows.filter(function (r) { return r.topic === t.id; });
      rs.forEach(function (r) { counts[r.sentiment] += 1; });
      return { topic: t, counts: counts, total: rs.length };
    });
  }
  function scoreFor(pid, name, sent, isB) {
    var h = hsh(pid + name);
    if (isB) { if (sent === "positive") return 45 + h % 36; if (sent === "negative") return -(45 + h % 36); return h % 21 - 10; }
    var r = (h % 100) / 100;
    if (r < 0.45) return 15 + h % 66;
    if (r < 0.70) return -(15 + h % 61);
    return h % 21 - 10;
  }
  function band(s) { return s > 10 ? "positive" : s < -10 ? "negative" : "neutral"; }
  function profileOf(nm) { var h = hsh(nm); return { cr: 0.2 + (h % 40) / 100, co: 0.2 + ((h >> 3) % 20) / 100 }; }

  function buildBrands(brand, rows, competitors, sources) {
    var names = [brand].concat(competitors), ownIds = sources.filter(function (s) { return s.own; }).map(function (s) { return s.id; });
    var list = names.map(function (nm) {
      var isB = nm === brand;
      var hits = rows.filter(function (r) { return r.positioning.some(function (p) { return p.name === nm; }); });
      var scores = hits.map(function (r) { return r.positioning.filter(function (p) { return p.name === nm; })[0].score; });
      var posN = scores.filter(function (s) { return band(s) === "positive"; }).length;
      var negN = scores.filter(function (s) { return band(s) === "negative"; }).length;
      var mentions = hits.length * RUNS, cited, considered;
      if (isB) {
        cited = rows.filter(function (r) { return r.cited; }).length * RUNS;
        considered = rows.filter(function (r) { return r.brandInAnswer || r.cited || r.sources.some(function (s) { return ownIds.indexOf(s) !== -1; }); }).length * RUNS;
      } else {
        var pr = profileOf(nm);
        cited = Math.round(mentions * pr.cr); considered = Math.round(mentions * (pr.cr + pr.co));
      }
      var avgPos = hits.length ? hits.reduce(function (a, r) { return a + r.positioning.map(function (p) { return p.name; }).indexOf(nm) + 1; }, 0) / hits.length : 99;
      return { name: nm, isB: isB, mentions: mentions, prompts: hits.length, cited: cited, considered: Math.max(considered, cited),
        pos: posN, neg: negN, neu: hits.length - posN - negN, posPct: pct(posN, hits.length), negPct: pct(negN, hits.length), neuPct: pct(hits.length - posN - negN, hits.length), avgPos: avgPos };
    });
    list.sort(function (a, b) { return b.mentions - a.mentions || a.avgPos - b.avgPos; });
    list.forEach(function (b, i) { b.rank = i + 1; });
    return list;
  }

  // ═══════════ validate ═══════════
  function dedupeIds(list, prefix, fix, label) {
    var seen = {}, map = {}, n = 0, changed = false;
    list.forEach(function (x) {
      var old = str(x.id);
      var ok = old && !seen[old];
      var id = ok ? old : prefix + (++n);
      while (seen[id]) id = prefix + (++n);
      if (!ok) changed = true;
      seen[id] = 1; if (old && !map[old]) map[old] = id; x.id = id;
    });
    if (changed) fix(label + " ids re-sequenced");
    return map;
  }

  function validate(data, ctx) {
    var repairs = [];
    function fix(m) { repairs.push(m); }
    var raw = data && typeof data === "object" ? clone(data) : null;
    if (!raw || !arr(raw.topics).length || !arr(raw.prompts).length) {
      fix("no usable report body: template defaults used");
      raw = templateData(ctx || {});
    }
    var brand = brandOf(raw, ctx), d = {
      version: 1, simulated: true, label: SIMULATED_LABEL, usingTemplate: !!raw.usingTemplate,
      brand: brand, domain: domainOf(raw, ctx), category: str(raw.category) || "this category",
      research: { text: str(raw.research && raw.research.text), competitors: [], positioning: str(raw.research && raw.research.positioning) },
      topics: arr(raw.topics).filter(function (t) { return t && str(t.name); }).map(function (t) { return { id: str(t.id), name: str(t.name), note: str(t.note) }; }),
      prompts: arr(raw.prompts).filter(function (p) { return p && str(p.q); }).map(function (p) {
        return { id: str(p.id), topic: str(p.topic), q: str(p.q), brands: arr(p.brands).map(str).filter(Boolean), cited: !!p.cited,
          sentiment: SENT.indexOf(p.sentiment) >= 0 ? p.sentiment : "none", answer: str(p.answer), sources: arr(p.sources).map(str) };
      }),
      sources: arr(raw.sources).filter(function (s) { return s && str(s.title); }).map(function (s) {
        return { id: str(s.id), domain: str(s.domain), path: str(s.path) || "/", title: str(s.title), own: !!s.own, type: str(s.type) || "Web page",
          effect: ["boosting", "hurting", "neutral"].indexOf(s.effect) >= 0 ? s.effect : "neutral", note: str(s.note) };
      }),
      recommendations: arr(raw.recommendations).filter(function (r) { return r && typeof r === "object"; })
    };
    // research competitors (names only matter downstream)
    var seenC = {};
    arr(raw.research && raw.research.competitors).forEach(function (c) {
      var nm = str(c && (c.name || c)).trim();
      if (nm && nm !== "B" && nm !== brand && !seenC[nm]) { seenC[nm] = 1; d.research.competitors.push({ name: nm, domain: str(c.domain), note: str(c.note) }); }
    });

    // ids: topics, prompts, sources
    var tmap = dedupeIds(d.topics, "t", fix, "topic");
    var pmap = dedupeIds(d.prompts, "p", fix, "prompt");
    var smap = dedupeIds(d.sources, "s-x", fix, "source");
    var topicIds = d.topics.map(function (t) { return t.id; });
    d.prompts.forEach(function (p, i) {
      if (tmap[p.topic] != null) p.topic = tmap[p.topic];
      if (topicIds.indexOf(p.topic) < 0) { p.topic = topicIds[i % topicIds.length]; fix("prompt " + p.id + " topic reassigned"); }
    });
    var ownSrc = d.sources.filter(function (s) { return s.own; })[0];
    if (!ownSrc) {
      ownSrc = { id: "s-own-home", domain: d.domain, path: "/", title: "Home page", own: true, type: "Brand site", effect: "boosting", note: "" };
      d.sources.unshift(ownSrc); fix("own-site source added");
    }
    d.sources.forEach(function (s) {
      if (s.own) s.domain = s.domain || d.domain;
      else if (!/\.example$/i.test(s.domain)) { s.domain = (dash(s.domain.replace(/\.[a-z]+$/i, "")) || "source") + ".example"; fix("source " + s.id + " domain forced to .example"); }
    });
    var srcIds = d.sources.map(function (s) { return s.id; });
    d.prompts.forEach(function (p) {
      p.sources = p.sources.map(function (x) { return smap[x] != null ? smap[x] : x; }).filter(function (x) { return srcIds.indexOf(x) >= 0; });
      if (!p.sources.length) { p.sources = [ownSrc.id]; fix("prompt " + p.id + " sources defaulted"); }
      var hasB = p.brands.indexOf("B") >= 0 || p.brands.indexOf(brand) >= 0;
      p.brands = p.brands.map(function (b) { return b === brand ? "B" : b; });
      if (!hasB) { if (p.sentiment !== "none") { p.sentiment = "none"; fix("prompt " + p.id + " sentiment reset"); } p.cited = false; }
      else if (p.sentiment === "none") { p.sentiment = "neutral"; fix("prompt " + p.id + " sentiment raised"); }
    });
    // balance guard: the customer appears in 3..(n-2) prompts
    var n = d.prompts.length;
    if (n >= 6) {
      var withB = function () { return d.prompts.filter(function (p) { return p.brands.indexOf("B") >= 0; }); };
      var byHash = function (list) { return list.slice().sort(function (a, b) { return hsh(a.id) - hsh(b.id); }); };
      while (withB().length < 3) {
        var cand = byHash(d.prompts.filter(function (p) { return p.brands.indexOf("B") < 0; }))[0]; if (!cand) break;
        cand.brands.splice(Math.min(1, cand.brands.length), 0, "B"); cand.sentiment = "neutral"; fix("prompt " + cand.id + " now names the brand (balance)");
      }
      while (withB().length > n - 2) {
        var c2 = byHash(withB()).reverse()[0]; if (!c2) break;
        c2.brands = c2.brands.filter(function (b) { return b !== "B"; }); c2.sentiment = "none"; c2.cited = false; fix("prompt " + c2.id + " no longer names the brand (balance)");
      }
    }
    // effects: at least 3 boosting and 3 hurting among third-party sources
    ["boosting", "hurting"].forEach(function (eff) {
      var have = d.sources.filter(function (s) { return s.effect === eff; }).length;
      d.sources.filter(function (s) { return !s.own && s.effect === "neutral"; }).forEach(function (s) {
        if (have < 3) { s.effect = eff; have++; fix("source " + s.id + " effect set to " + eff); }
      });
    });
    // recommendations
    var ids = entryIdsOf(ctx), hasEntries = ids.length > 0, outRecs = [];
    var topicsOk = {}; topicIds.forEach(function (t) { topicsOk[t] = 1; });
    var promptIds = d.prompts.map(function (p) { return p.id; });
    d.recommendations.forEach(function (r) {
      var rec = cleanRec(r, { ids: ids, hasEntries: hasEntries, topicsOk: topicsOk, promptIds: promptIds, pmap: pmap, tmap: tmap, topicIds: topicIds }, fix);
      if (rec) outRecs.push(rec);
    });
    if (hasEntries && outRecs.length < 6) {
      var tpl = templateRecs(ctx || {}, d);
      tpl.forEach(function (t) { if (outRecs.length < 12 && !outRecs.some(function (x) { return x.target === t.target && x.type === t.type && x.group === t.group; })) outRecs.push(t); });
      fix("recommendations topped up from template");
    }
    outRecs = outRecs.slice(0, 12);
    outRecs.forEach(function (r, i) { r.id = "r" + (i + 1); });
    d.recommendations = outRecs;
    return { data: d, repairs: repairs };
  }

  function cleanRec(r, k, fix) {
    var type = str(r.type), target = r.target == null ? null : str(r.target).replace(/^(product|nav)(\d+)$/, "$1-$2");
    var newEntry = r.newEntry && typeof r.newEntry === "object" ? { label: str(r.newEntry.label) || str(r.title) } : null;
    if (target && k.hasEntries && k.ids.indexOf(target) < 0) {
      var canon = CANON[type] || CANON[typeOfId(target)];
      if (canon && k.ids.indexOf(canon) >= 0) { fix("rec target remapped to " + canon); target = canon; }
      else { fix("rec target missing: converted to a new page"); target = null; type = "ContentPage"; newEntry = newEntry || { label: str(r.title) || "New page" }; }
    }
    if (target) { var t = typeOfId(target); if (t && t !== type) type = t; newEntry = null; }
    else { if (!newEntry) newEntry = { label: str(r.title) || "New page" }; type = "ContentPage"; }
    var allowed = TYPE_KEYS[type] || [], after = {};
    Object.keys(r.after && typeof r.after === "object" ? r.after : {}).forEach(function (key) {
      var v = r.after[key];
      if (allowed.indexOf(key) < 0 || BLOCKED.test(key) || typeof v === "object" || !str(v).trim()) return;
      after[key] = str(v);
    });
    if (!Object.keys(after).length) { fix("rec dropped (no usable fields)"); return null; }
    var imp = arr(r.impactedPrompts).map(function (x) { x = str(x); return k.pmap[x] != null ? k.pmap[x] : x; }).filter(function (x) { return k.promptIds.indexOf(x) >= 0; });
    if (!imp.length) { fix("rec dropped (no impacted prompts)"); return null; }
    function clamp(v, lo, hi, def) { v = Math.round(Number(v)); return isNaN(v) ? def : Math.max(lo, Math.min(hi, v)); }
    var tp = k.tmap[str(r.topic)] != null ? k.tmap[str(r.topic)] : str(r.topic);
    var lift = r.lift && typeof r.lift === "object" ? r.lift : {};
    var group = ["update", "create", "counter"].indexOf(r.group) >= 0 ? r.group : (newEntry ? "create" : "update");
    if (target && group !== "update" && group !== "counter") group = "update";
    if (!target) group = group === "update" ? "create" : group;
    return { id: str(r.id), group: group, kind: r.kind === "quickWin" ? "quickWin" : "strategic", impact: clamp(r.impact, 1, 5, 3), effort: clamp(r.effort, 1, 5, 3),
      topic: k.topicsOk[tp] ? tp : k.topicIds[0], title: str(r.title) || "Recommendation", whyText: str(r.whyText || r.why), suggestedApproach: str(r.suggestedApproach),
      pages: arr(r.pages).map(str).filter(Boolean).slice(0, 4), impactedPrompts: imp, competitors: arr(r.competitors).map(str).filter(Boolean).slice(0, 4),
      page: str(r.page) || (newEntry ? "New page: " + newEntry.label : "Page"), target: target, type: type, newEntry: newEntry, after: after,
      lift: { appears: clamp(lift.appears, 0, 30, 3), cited: clamp(lift.cited, 0, 30, 5), positive: clamp(lift.positive, 0, 30, 3) } };
  }

  // ═══════════ template defaults (Gemini off / failure) ═══════════
  function navLabels(ctx) {
    return arr(ctx && ctx.entries).filter(function (e) { return /^nav-\d+$/.test(e.id); }).sort(function (a, b) { return parseInt(a.id.slice(4), 10) - parseInt(b.id.slice(4), 10); })
      .map(function (e) { return str(e.fields && e.fields.label); }).filter(Boolean);
  }
  function templateData(ctx) {
    ctx = ctx || {};
    var brand = str(ctx.brandName) || "The brand", domain = str(ctx.domain) || ("www." + slug(brand) + ".example");
    var labels = navLabels(ctx).slice(0, 6);
    ["Quality & returns", "Gifts & occasions", "Sizing & fit", "Care & longevity", "Value & deals", "New arrivals"].forEach(function (x) { if (labels.length < 6 && labels.indexOf(x) < 0) labels.push(x); });
    var category = str(ctx.category) || (labels[0] ? labels[0].toLowerCase() : "products");
    var topics = labels.map(function (name, i) { return { id: "t" + (i + 1), name: name, note: "Shopper questions about " + name.toLowerCase() + "." }; });
    var comps = NEUTRAL_COMPETITORS.slice();
    var sources = [{ id: "s-own-home", domain: domain, path: "/", title: "Home page", own: true, type: "Brand site", effect: "boosting", note: "Brand overview and returns information are quoted by answer engines." }];
    topics.slice(0, 3).forEach(function (t, i) {
      sources.push({ id: "s-own-" + (i + 1), domain: domain, path: "/" + (dash(t.name) || "shop"), title: t.name + " category page", own: true, type: "Brand site", effect: i === 0 ? "hurting" : "boosting",
        note: i === 0 ? "Descriptive but light on specifics that answer engines can quote." : "Clear, specific copy is being quoted for this category." });
    });
    [["Review site", "reviews", "Best of the category, compared", "hurting", "Ranks the brand below two competitors, citing missing detail."],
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
      ["Review site", "roundup", "Reader-voted favorites", "boosting", "Readers name the brand among favorites."]].forEach(function (e, i) {
      sources.push({ id: "s-ext-" + (i + 1), domain: e[1] + ".example", path: "/" + dash(e[2]), title: e[2], own: false, type: e[0], effect: e[3], note: e[4] });
    });
    var QT = ["What are the best {t} to buy?", "Where can I find {t} that last?", "How do I choose {t}?"];
    var ownIds = sources.filter(function (s) { return s.own; }).map(function (s) { return s.id; });
    var extIds = sources.filter(function (s) { return !s.own; }).map(function (s) { return s.id; });
    var compNames = comps.map(function (c) { return c.name; }), prompts = [];
    topics.forEach(function (t, ti) {
      for (var k = 0; k < 3; k++) {
        var n = prompts.length + 1, h = hsh(brand + t.name + k);
        var present = (n % 2 === 0) || (n % 3 === 0);
        if (n === 1 || n === 7) present = false;
        var o0 = compNames[h % compNames.length], o1 = compNames[(h >> 3) % compNames.length];
        if (o0 === o1) o1 = compNames[(h + 1) % compNames.length];
        prompts.push({ id: "p" + n, topic: t.id, q: QT[(ti + k) % QT.length].replace("{t}", t.name.toLowerCase()),
          brands: present ? ["B", o0, o1] : [o0, o1], cited: present && n % 4 !== 1,
          sentiment: present ? (n % 5 === 0 ? "negative" : (n % 2 === 0 ? "positive" : "neutral")) : "none",
          answer: present ? brand + " is mentioned among options, alongside " + o0 + "." : o0 + " and " + o1 + " are most often recommended.",
          sources: present ? [ownIds[(ti + k) % ownIds.length], extIds[h % extIds.length]] : [extIds[h % extIds.length], extIds[(h + 3) % extIds.length]] });
      }
    });
    var data = { version: 1, simulated: true, label: SIMULATED_LABEL, usingTemplate: true, brand: brand, domain: domain, category: category,
      research: { text: "", competitors: comps, positioning: "" }, topics: topics, prompts: prompts, sources: sources, recommendations: [] };
    data.recommendations = templateRecs(ctx, data);
    return data;
  }

  function templateRecs(ctx, data) {
    ctx = ctx || {}; data = data || { prompts: [], topics: [] };
    var brand = str(ctx.brandName || data.brand) || "The brand", ids = entryIdsOf(ctx);
    var pids = arr(data.prompts).map(function (p) { return p.id; }), tids = arr(data.topics).map(function (t) { return t.id; });
    var cat = str(data.category || ctx.category) || "products", out = [];
    function promptsFor(tid, n) {
      var l = arr(data.prompts).filter(function (p) { return p.topic === tid; }).map(function (p) { return p.id; });
      if (!l.length) l = pids.slice(0, n || 3);
      return l.slice(0, n || 3);
    }
    function add(r) { r.id = "r" + (out.length + 1); r.competitors = r.competitors || ["Northwind Goods", "Harbor & Pine"]; out.push(r); }
    var tid = function (i) { return tids[i % Math.max(1, tids.length)] || "t1"; };
    if (ids.indexOf("hero") >= 0) {
      var h = fieldsOf(ctx, "hero");
      add({ group: "update", kind: "quickWin", impact: 5, effort: 1, topic: tid(0), title: "Make the home page hero state concrete, checkable claims.",
        whyText: "Answer engines quote specific, verifiable statements. A hero written as mood is rarely cited for quality questions, so competitors that publish facts fill the gap.",
        suggestedApproach: "Rewrite the hero heading, body and button around what " + brand + " offers and why it can be trusted, then link to the supporting details.",
        pages: ["/"], impactedPrompts: promptsFor(tid(0)), page: "Home page", target: "hero", type: "HeroBanner",
        after: { heading: brand + ": " + cat + " built to be checked, not just admired", body: "Clear materials, honest fit guidance and a returns policy you can read before you buy.", ctaLabel: h.ctaLabel ? "See the details" : "Explore" },
        lift: { appears: 8, cited: 17, positive: 6 } });
    }
    if (ids.indexOf("promo") >= 0) {
      add({ group: "update", kind: "quickWin", impact: 3, effort: 1, topic: tid(3), title: "Make the returns promise the site-wide promo headline.",
        whyText: "Returns questions already favor the brand. A short, quotable statement on every page gives answer engines something to cite.",
        suggestedApproach: "Swap the promo message for the returns promise and point the button at the returns policy.",
        pages: ["/"], impactedPrompts: promptsFor(tid(3), 2), page: "Site-wide promo banner", target: "promo", type: "PromoBanner",
        after: { message: "Easy returns: not right? Send it back, no questions asked", ctaLabel: "Returns policy" }, lift: { appears: 2, cited: 8, positive: 3 } });
    }
    if (ids.indexOf("product-0") >= 0) {
      add({ group: "update", kind: "quickWin", impact: 4, effort: 1, topic: tid(1), title: "Give answer engines extractable detail on the featured product.",
        whyText: "Review sites rank the brand lower citing missing detail. Product copy is the most quotable surface and should carry plain facts.",
        suggestedApproach: "Add a short block of materials, fit and care facts to the top product descriptions, written as plain statements.",
        pages: ["/"], impactedPrompts: promptsFor(tid(1)), page: "Product page (featured)", target: "product-0", type: "ProductRef",
        after: { marketingCopy: "Made with durable materials and a considered fit. Details on materials, sizing and care are listed below so you can compare with confidence.", badge: "Details added" },
        lift: { appears: 4, cited: 8, positive: 4 } });
    }
    if (ids.indexOf("collection") >= 0) {
      add({ group: "update", kind: "strategic", impact: 4, effort: 3, topic: tid(0), title: "Lead the featured collection with evidence, not a seasonal label.",
        whyText: "A collection titled around proof points gives answer engines a quotable summary of why these products are worth choosing.",
        suggestedApproach: "Retitle the featured collection around the qualities shoppers ask about and keep the same products.",
        pages: ["/"], impactedPrompts: promptsFor(tid(0)), page: "Featured collection", target: "collection", type: "ProductCollection",
        after: { title: "Best sellers, with the details that matter" }, lift: { appears: 5, cited: 8, positive: 3 } });
    }
    if (ids.indexOf("nav-0") >= 0) {
      var nv = fieldsOf(ctx, "nav-0");
      add({ group: "update", kind: "strategic", impact: 3, effort: 3, topic: tid(1), title: "Rename the first navigation entry to match how shoppers search.",
        whyText: "Shoppers ask for products by descriptive phrase. A generic nav label weakens topical relevance on every page.",
        suggestedApproach: "Use the phrase buyers actually type in the first navigation entry; keep the URL unchanged.",
        pages: ["/"], impactedPrompts: promptsFor(tid(1), 2), page: "Primary navigation", target: "nav-0", type: "NavItem",
        after: { label: (nv.label ? nv.label + " guide & shop" : "Shop all") }, lift: { appears: 3, cited: 0, positive: 0 } });
    }
    if (ids.indexOf("settings") >= 0) {
      add({ group: "update", kind: "strategic", impact: 3, effort: 4, topic: tid(3), title: "Shift the site tone toward factual and comparative copy.",
        whyText: "The brand voice drives every page. An evidence-first tone changes how answer engines describe the brand when it is mentioned.",
        suggestedApproach: "Update the tone guidance so new and revised copy leads with materials, construction and fit.",
        pages: ["/"], impactedPrompts: promptsFor(tid(3), 2), page: "Site settings (tone)", target: "settings", type: "SiteSettings",
        after: { tone: "Factual, specific and comparative: lead with materials, construction and fit." }, lift: { appears: 4, cited: 8, positive: 6 } });
    }
    [["guide", "Buying guide", "How to choose " + cat + ": a plain-language buying guide", 0, "Publish a structured guide that explains how to compare options, with a comparison table and FAQ markup."],
     ["care", "Care and longevity", "Care guide: how to make " + cat + " last", 2, "Create a care and longevity page with practical steps and what to expect over time."],
     ["sizing", "Sizing and fit", "Sizing and fit guide", 1, "Create a sizing hub with a printable chart and fit advice, linked from product pages."]].forEach(function (c, i) {
      add({ group: "create", kind: "strategic", impact: 5 - i, effort: 2 + i, topic: tid(c[3]), title: "Publish a " + c[1].toLowerCase() + " page that answer engines can cite.",
        whyText: "Competitors own these questions because they publish a page that answers them directly. " + brand + " has no equivalent page to cite.",
        suggestedApproach: c[4], pages: ["/"], impactedPrompts: promptsFor(tid(c[3])), page: "New page: " + c[1].toLowerCase(), target: null, type: "ContentPage", newEntry: { label: c[1] },
        after: { name: c[1], title: c[2], slug: dash(c[1]), summary: "A clear, factual answer to the questions shoppers ask most.", body: "This page explains the key points in plain language, with the details and evidence behind each claim." },
        lift: { appears: 7 - i, cited: 12 - i * 2, positive: 5 - i } });
    });
    [["Counter the lifestyle-only narrative with the facts behind the brand", "Gather materials, tests and customer proof in one factual page and link it from the home page.", 4],
     ["Counter the value-for-money narrative with a transparent breakdown", "Create a what-you-pay-for page that compares materials, longevity and care in plain terms.", 3]].forEach(function (c, i) {
      add({ group: "counter", kind: i ? "quickWin" : "strategic", impact: c[2], effort: 3 - i, topic: tid(3 + i), title: c[0] + ".",
        whyText: "Answers describe the brand in general terms. The supporting evidence exists but is buried or unlinked.",
        suggestedApproach: c[1], pages: ["/"], impactedPrompts: promptsFor(tid(3 + i), 2), page: "New page: " + (i ? "value breakdown" : "built to last"), target: null, type: "ContentPage",
        newEntry: { label: i ? "What you pay for: value breakdown" : "Built to last: the facts" },
        after: { name: i ? "Value breakdown" : "Built to last", title: i ? "What you pay for: a plain-language value breakdown" : "Built to last: the facts behind the brand", slug: i ? "value-breakdown" : "built-to-last",
          summary: "Where the price goes and what you get for it.", body: "Materials, construction and care, with the evidence behind each claim." },
        lift: { appears: 4 - i, cited: 7 - i, positive: 6 - i } });
    });
    return out;
  }

  // ═══════════ buildReport ═══════════
  function buildReport(data, ctx) {
    ctx = ctx || {};
    var v = validate(data, ctx), d = v.data, brand = d.brand, domain = d.domain;
    var topics = d.topics, sources = d.sources, srcById = {};
    sources.forEach(function (s) { srcById[s.id] = s; });
    var competitors = d.research.competitors.map(function (c) { return c.name; });
    d.prompts.forEach(function (p) { p.brands.forEach(function (b) { if (b !== "B" && b !== brand && competitors.indexOf(b) < 0) competitors.push(b); }); });
    if (!competitors.length) competitors = NEUTRAL_COMPETITORS.slice(0, 4).map(function (c) { return c.name; });

    var rows = d.prompts.map(function (r) {
      var out = clone(r);
      out.also = [];
      out.brandInAnswer = r.brands.indexOf("B") !== -1;
      out.brands = r.brands.map(function (b) { return b === "B" ? brand : b; });
      out.answer = str(r.answer).replace(/\bB\b/g, brand);
      var all = out.brands;
      out.positioning = all.map(function (nm) {
        var isB = nm === brand, sc = scoreFor(r.id, nm, r.sentiment, isB), b = band(sc);
        var pool = b === "positive" ? NOTES.pos : b === "negative" ? NOTES.neg : NOTES.neu;
        return { name: nm, isB: isB, score: sc, note: isB ? "" : pool[hsh(r.id + nm) % pool.length] };
      }).sort(function (a, b) { return b.score - a.score; });
      var me = out.positioning.filter(function (p) { return p.isB; })[0];
      out.score = me ? me.score : null;
      var tp = topics.filter(function (t) { return t.id === r.topic; })[0] || topics[0];
      out.tags = [["Awareness", "Consideration", "Evaluation", "Purchase"][hsh(r.id) % 4], "Topic: " + tp.name, out.brandInAnswer ? "Mentioned" : "Not mentioned"];
      out.keywords = tp.name.toLowerCase().replace(/&/g, "and");
      out.sourceItems = out.sources.map(function (sid) {
        var s = srcById[sid], h = hsh(r.id + sid), dl = null, ins = "";
        if (s.effect === "boosting") { dl = (s.own ? 20 : 15) + h % 25; ins = "This source framed the brand favorably, which lifted brand perception in the answer."; }
        else if (s.effect === "hurting") { dl = -(30 + h % 40); ins = "This source positioned a competitor ahead on evidence, pulling brand perception down in the answer."; }
        return { id: s.id, title: s.title, domain: s.domain, path: s.path, own: s.own, type: s.type, delta: dl, insight: ins };
      });
      out.sourcesOf = out.sourceItems.length + 8 + hsh(r.id) % 14;
      var need = out.sourcesOf - out.sourceItems.length, citedSet = out.sources;
      out.consideredItems = sources.filter(function (s) { return citedSet.indexOf(s.id) === -1; }).slice(0, need).map(function (s) {
        return { id: s.id, title: s.title, domain: s.domain, path: s.path, own: s.own, type: s.type };
      });
      for (var ci = 0; out.consideredItems.length < need; ci++) {
        var g = GENERIC[(hsh(r.id) + ci) % GENERIC.length];
        out.consideredItems.push({ id: "g-" + r.id + "-" + ci, title: g[0], domain: g[1], path: g[2] + "-" + (ci + 1), own: false, type: g[3] });
      }
      return out;
    });
    var neutral = rows.map(function (r) {
      return { id: r.id, topic: r.topic, cited: r.cited, sentiment: r.sentiment, brands: r.brands.map(function (b) { return b === brand ? "B" : b; }) };
    });
    var m = compute(neutral, competitors), cov = coverage(neutral, topics), lead = m.leaderboard[0];
    var weakest = cov.slice().sort(function (a, b) { return b.counts.none - a.counts.none || b.counts.negative - a.counts.negative; })[0];
    var summary = brand + " is named in " + m.appearsPct + "% of the simulated answers and cited in " + m.citedPct + "%. When it is named, " + m.positivePct + "% of mentions are positive, and it ranks " + m.rank + " of " + m.of + " in share of voice" + (lead.name === "B" ? "." : " behind " + lead.name + " (" + lead.share + "%).");
    var strongest = cov.slice().sort(function (a, b) { return (b.counts.positive - a.counts.positive) || (a.counts.none - b.counts.none); })[0];
    var analysis = [
      "Strongest on “" + strongest.topic.name + "”, where " + strongest.counts.positive + " of " + strongest.total + " prompts describe the brand positively.",
      "Weakest on “" + weakest.topic.name + "” — " + weakest.counts.none + " of " + weakest.total + " prompts do not mention the brand" + (weakest.counts.negative ? " and " + weakest.counts.negative + " describe it negatively" : "") + ".",
      "The fastest gains are copy changes that put facts where answer engines look: the hero, product descriptions and the promo banner."
    ];

    var brands = buildBrands(brand, rows, competitors, sources);
    var me = brands.filter(function (b) { return b.isB; })[0];
    var totalRuns = rows.length * RUNS;
    var rivals = brands.filter(function (b) { return !b.isB; }).slice(0, 3).map(function (b) { return b.name; });
    var perception = {
      mentioned: { yes: me.mentions, no: totalRuns - me.mentions, pct: pct(me.mentions, totalRuns) },
      cited: { cited: me.cited, considered: me.considered - me.cited, notConsidered: totalRuns - me.considered, pct: pct(me.cited, totalRuns) },
      sentiment: { pos: me.pos, neu: me.neu, neg: me.neg, posPct: me.posPct }, runs: totalRuns };
    var headline = [{ t: brand + " " }, { t: "appears in " + pct(me.mentions, totalRuns) + "% of " + d.category + " answers", tone: "good" }, { t: ", but answer engines often " },
      { t: "describe it in general terms", tone: "bad" }, { t: " and " }, { t: "steer buyers to " + (rivals.length > 1 ? rivals.slice(0, -1).join(", ") + ", or " + rivals[rivals.length - 1] : (rivals[0] || "competitors")), tone: "bad" }, { t: "." }];

    var recsRaw = d.recommendations;
    var topicList = topics.map(function (t) {
      var rs = rows.filter(function (r) { return r.topic === t.id; }), per = {};
      rs.forEach(function (r) { r.positioning.forEach(function (p) { var o = per[p.name] || (per[p.name] = { name: p.name, n: 0, pos: 0 }); o.n += 1; if (band(p.score) === "positive") o.pos += 1; }); });
      var arrp = Object.keys(per).map(function (k) { return per[k]; });
      var byVis = arrp.slice().sort(function (a, b) { return b.n - a.n; }), byPer = arrp.slice().sort(function (a, b) { return b.pos - a.pos || b.n - a.n; });
      var mine = per[brand] || { n: 0, pos: 0 };
      var bestRival = arrp.filter(function (x) { return x.name !== brand; }).reduce(function (a, x) { return Math.max(a, x.n); }, 0);
      var trailing = mine.n < bestRival, visIn = rs.filter(function (r) { return r.brandInAnswer; }).length, sourced = rs.filter(function (r) { return r.cited; }).length;
      var acts = recsRaw.filter(function (x) { return x.topic === t.id; }).length;
      var grid = arrp.sort(function (a, b) { return b.n - a.n; }).map(function (x) {
        return { name: x.name, isB: x.name === brand, mentions: x.n, coverage: pct(x.n, rs.length),
          cells: rs.map(function (r) { var p = r.positioning.filter(function (q) { return q.name === x.name; })[0]; return { pid: r.id, q: r.q, score: p ? p.score : null }; }) };
      });
      return { id: t.id, name: t.name, note: t.note, group: trailing ? "trailing" : "leading", opportunity: trailing ? "Low" : "High", prompts: rs.map(function (r) { return r.id; }), promptsN: rs.length, actionsN: acts,
        mentionedPct: pct(visIn, rs.length), sourcedPct: pct(sourced, rs.length),
        perceptionRank: byPer.map(function (x) { return x.name; }).indexOf(brand) + 1 || byPer.length + 1, visibilityRank: byVis.map(function (x) { return x.name; }).indexOf(brand) + 1 || byVis.length + 1,
        visibleIn: visIn, invisibleIn: rs.length - visIn, grid: grid, insight: t.note + " " + brand + " is named in " + visIn + " of " + rs.length + " prompts here." };
    });

    var srcList = sources.map(function (s) {
      var ps = rows.filter(function (r) { return r.sources.indexOf(s.id) !== -1; });
      return { id: s.id, title: s.title, domain: s.domain, path: s.path, own: s.own, type: s.type, effect: s.effect, note: s.note, prompts: ps.length };
    });
    var maxP = srcList.reduce(function (a, s) { return Math.max(a, s.prompts); }, 1);
    srcList.forEach(function (s) { s.barPct = Math.round((s.prompts / maxP) * 100); });
    var sortP = function (a, b) { return b.prompts - a.prompts; };
    var sourceGroups = { boosting: srcList.filter(function (s) { return s.effect === "boosting"; }).sort(sortP), hurting: srcList.filter(function (s) { return s.effect === "hurting"; }).sort(sortP), considered: srcList.filter(function (s) { return s.effect === "neutral"; }).sort(sortP) };
    var domMap = {};
    srcList.forEach(function (s) { var o = domMap[s.domain] || (domMap[s.domain] = { domain: s.domain, own: s.own, sources: 0, prompts: 0 }); o.sources += 1; o.prompts += s.prompts; });
    var topDomains = Object.keys(domMap).map(function (k) { return domMap[k]; }).sort(function (a, b) { return b.prompts - a.prompts || (a.domain < b.domain ? -1 : 1); }).slice(0, 6);

    var bare = domain.replace(/^www\./, "");
    var negN = me.neg, ownCites = rows.filter(function (r) { return r.sources.some(function (s) { return srcById[s].own; }); }).length;
    var ownHurt = rows.filter(function (r) { return r.sources.some(function (s) { return srcById[s].own && srcById[s].effect === "hurting"; }); }).length;
    var strategic = [
      { heading: brand + " ranks " + ord(me.rank) + " of " + brands.length + " in share of voice.",
        paras: [[{ t: "Across " + rows.length + " prompts and " + competitors.length + " tracked competitors, " }, { t: brand + " was named in " + me.prompts + " answers", tone: "good" }, { t: " — a " + pct(me.prompts, rows.length) + "% mention rate. What matters is what happens once it is named." }],
          [{ t: negN + " of " + me.prompts + " mentions carry negative sentiment.", tone: "bad" }, { t: " When " + (rivals[0] || "a competitor") + " is named it tends to be recommended with specifics; when " + brand + " is named it is described in general terms." }]] },
      { heading: "Pages on " + bare + " that get cited are not all helping",
        paras: [[{ t: "Of the " + ownCites + " prompts where " + bare + " appeared as a source, " }, { t: ownHurt + " pulled content that lacks checkable detail", tone: "bad" }, { t: ". Answer engines reuse the page's own words when they characterize the brand." }],
          [{ t: "The brand's own site is the strongest evidence answer engines have.", tone: "bad" }, { t: " More visibility for thin copy means more fuel for a vague narrative, not less." }]],
        note: "Where the brand's pages are cited, the content pulled shapes how the brand is described. Improving those pages matters more than driving traffic to them. (Simulated narrative.)" },
      { heading: "The content audit that matters most",
        paras: [[{ t: "Copy tends to drift toward mood and occasion over successive refreshes. " }, { t: "Specifics, construction detail and policies get crowded out", tone: "bad" }, { t: " without anyone deciding to do that." }],
          [{ t: "Useful material such as sizing guidance and the returns policy usually still exists. " }, { t: "It is often under-linked and under-promoted.", tone: "bad" }, { t: " The brand can put those assets in front of answer engines quickly." }]],
        note: "This is a pattern, not a decision. The recommended actions reverse it page by page, starting with the hero, product descriptions and the promo banner. (Simulated narrative.)" }
    ];

    var recs = recsRaw.map(function (rc) {
      var r = clone(rc);
      r.why = firstSentence(r.whyText);
      var bf = r.newEntry || !r.target ? null : fieldsOf(ctx, r.target, Object.keys(r.after));
      if (bf && Object.keys(bf).length) r.before = bf; else delete r.before;
      var sc = r.impactedPrompts.map(function (pid) { var x = rows.filter(function (q) { return q.id === pid; })[0]; return x && x.score != null ? x.score : 0; });
      var before = sc.length ? Math.round(sc.reduce(function (a, b) { return a + b; }, 0) / sc.length) : 0;
      var after = Math.max(-100, Math.min(100, before + Math.round(r.lift.positive * 3 + r.lift.cited / 2 + r.lift.appears)));
      r.perception = [before, after]; r.improvement = after - before;
      return r;
    });
    return { simulated: true, label: SIMULATED_LABEL, usingTemplate: !!d.usingTemplate, generatedAt: new Date().toISOString(),
      brand: brand, domain: domain, category: d.category, competitors: competitors, repairs: v.repairs,
      metrics: m, summary: summary, analysis: analysis, topics: topics, coverage: cov, prompts: rows, sources: sources, recommendations: recs,
      runsPerPrompt: RUNS, perception: perception, headline: headline, brandTable: brands, topicList: topicList, sourceGroups: sourceGroups, topDomains: topDomains, strategic: strategic };
  }

  global.HOLO_AEO = {
    SIMULATED_LABEL: SIMULATED_LABEL, SENT: SENT, SENT_LABEL: SENT_LABEL, TYPE_KEYS: TYPE_KEYS,
    validate: validate, buildReport: buildReport, templateData: templateData, templateRecs: templateRecs,
    compute: compute, band: band,
    // Simulated before/after for a page edit: applies `after` over a copy of `before`.
    simulateEdit: function (rec, before) {
      var after = {}; Object.keys(before || {}).forEach(function (k) { after[k] = before[k]; }); Object.keys(rec.after || {}).forEach(function (k) { after[k] = rec.after[k]; });
      return { simulated: true, label: SIMULATED_LABEL, page: rec.page, before: before, after: after, lift: rec.lift };
    }
  };
})(typeof window !== "undefined" ? window : this);
