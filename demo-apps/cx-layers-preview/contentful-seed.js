// ════════════════════════════════════════════════════════════════
//  CONTENT SEED  (window.HOLO_CX_SEED)  — pure, no DOM, no network, no Gemini.
//  Derives the mock Contentful entries from the storefront. The same entry ids
//  come out whether the input is a snapshot of the LIVE storefront
//  (CX.snapshot(win)) or a best-effort mirror of the config
//  (snapshotFromConfig(brandConfig, products)): ids are index based, which is
//  what AEO recommendations (`rec.target`) and exports rely on.
//  See LAYER_CONTRACT.md section 2.1.
// ════════════════════════════════════════════════════════════════
(function (global) {
  "use strict";

  var MAX_CARDS = 8, MAX_MEDIA = 5, MAX_NAV = 6;

  function str(v) { return v == null ? "" : String(v); }
  function arr(v) { return Array.isArray(v) ? v : []; }
  function slugCat(label) { return "/" + str(label).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""); }

  // Splits a leading emoji token off a banner message ("X Free shipping" -> prefix "X ").
  function cleanBanner(t) {
    var m = str(t).match(/^(\S*[^\w\s$]\S*)\s+(.*)$/);
    if (m && !/^[A-Za-z0-9]/.test(m[1])) return { prefix: m[1] + " ", text: m[2] };
    return { prefix: "", text: str(t).trim() };
  }
  function cssUrl(v) { var m = str(v).match(/url\(\s*(['"]?)(.*?)\1\s*\)/); return m ? m[2] : str(v); }

  // First three products of the family the first nav entry names, else the first three.
  function pickCards(products, firstLabel) {
    var ps = arr(products), l = str(firstLabel).toLowerCase();
    var fam = l ? ps.filter(function (p) { return p && (str(p.category).toLowerCase() === l || str(p.family).toLowerCase() === l); }) : [];
    return (fam.length ? fam : ps).slice(0, 3);
  }

  function mediaFromPosts(bc) {
    var seen = {}, out = [], trends = arr(bc && bc.trends);
    arr(bc && bc.styledPosts).forEach(function (sp) {
      var key = sp && (sp.trendId || sp.id);
      if (!sp || !sp.image || !key || seen[key] || out.length >= MAX_MEDIA) return;
      seen[key] = 1;
      var tr = trends.filter(function (t) { return t && t.id === sp.trendId; })[0];
      out.push({ id: "img-style-" + out.length, label: str((tr && tr.label) || sp.handle || "Lifestyle photo"), alt: str(sp.caption), url: str(sp.image) });
    });
    return out;
  }

  // Export / headless mirror of the live snapshot.
  function snapshotFromConfig(brandConfig, products) {
    var bc = brandConfig || {}, brand = bc.brand || {}, copy = bc.copy || {};
    var nav = arr(bc.navCategories).map(str).filter(Boolean).slice(0, MAX_NAV).map(function (l) { return { label: l, href: slugCat(l) }; });
    var banner = cleanBanner(brand.promoBanner || "");
    var ps = arr(products);
    var cards = pickCards(ps, nav[0] && nav[0].label);
    return {
      brandName: str(brand.name), brandColor: str(brand.colors && brand.colors.primary),
      bannerText: banner.text, bannerPrefix: banner.prefix, copy: copy, nav: nav,
      heroUrl: cssUrl(copy.heroImage), heroSecondaryCta: "",
      cardSkus: cards.map(function (p) { return str(p.sku || p.id); }),
      products: ps.map(function (p) { return { sku: str(p.sku || p.id), name: str(p.name), description: str(p.description) }; }),
      mediaLib: mediaFromPosts(bc)
    };
  }

  function entry(id, type, label, fields) { return { id: id, type: type, label: label, fields: fields }; }

  // snapshot -> entries[] (all seed as published, en-US). extras = { tone }.
  function build(snapshot, extras) {
    var s = snapshot || {}, copy = s.copy || {}, nav = arr(s.nav), brand = str(s.brandName) || "The brand";
    var first = nav[0] || { label: "", href: "" };
    var out = [];
    out.push(entry("hero-image", "ImageAsset", "Home hero image", { name: "Home hero image", title: "Home hero image", alt: "Hero background", url: str(s.heroUrl), focalX: "50", focalY: "50" }));
    // Layer-generated images (built at site creation): data.images = { id: url }.
    // Explicit extras.images wins; else read the live layer data (preview iframe).
    var imgs = (extras && extras.images) || (global.CX && global.CX.layers && global.CX.layers.content && global.CX.layers.content.data && global.CX.layers.content.data.images) || {};
    [["banner-anon", "Hero banner (anonymous visitors)"], ["banner-member", "Hero banner (signed-in members)"],
     ["product-1", "New product photo 1"], ["product-2", "New product photo 2"], ["product-3", "New product photo 3"]].forEach(function (g) {
      var u = str(imgs[g[0]]);
      if (u) out.push(entry("img-" + g[0], "ImageAsset", g[1], { name: g[1], title: g[1], alt: g[1], url: u, focalX: "50", focalY: "50" }));
    });
    arr(s.mediaLib).slice(0, MAX_MEDIA).forEach(function (m, i) {
      var id = m.id || "img-style-" + i, label = str(m.label) || "Lifestyle photo";
      out.push(entry(id, "ImageAsset", label, { name: label, title: label, alt: str(m.alt), url: str(m.url), focalX: "50", focalY: "50" }));
    });
    out.push(entry("hero", "HeroBanner", "Home hero banner", {
      name: "Home hero", heading: str(copy.heroTitle) || brand, body: str(copy.heroSub),
      ctaLabel: str(copy.heroCta) || (first.label ? "Shop " + first.label : "Shop now"), ctaUrl: str(first.href),
      secondaryCtaLabel: str(s.heroSecondaryCta), media: "hero-image",
      contentPosition: "center", mediaPosition: "Full", theme: "Primary", size: "Large" }));
    out.push(entry("promo", "PromoBanner", "Site-wide promo banner", { name: "Top banner", message: str(s.bannerText), ctaLabel: "Learn more", ctaUrl: "" }));
    var prods = arr(s.products), bySku = {};
    prods.forEach(function (p) { if (p && p.sku) bySku[p.sku] = p; });
    var skus = arr(s.cardSkus).slice(0, MAX_CARDS), refIds = [];
    skus.forEach(function (sku, i) {
      var p = bySku[sku] || { sku: sku, name: sku, description: "" }, nm = str(p.name) || str(sku);
      refIds.push("product-" + i);
      out.push(entry("product-" + i, "ProductRef", nm.length > 46 ? nm.slice(0, 44) + "…" : nm, { sku: str(sku), marketingCopy: str(p.description).slice(0, 150), badge: "" }));
    });
    out.push(entry("collection", "ProductCollection", "Featured collection", { name: "Featured collection", title: str(copy.heroEyebrow) || "New Arrivals", items: refIds }));
    out.push(entry("home", "LandingPage", brand + " Home", { name: brand + " Home", title: "", slug: "home", hero: "hero", sections: ["collection", "promo"] }));
    nav.forEach(function (n, i) { out.push(entry("nav-" + i, "NavItem", "Nav: " + str(n.label), { label: str(n.label), path: str(n.href), order: String(i) })); });
    out.push(entry("settings", "SiteSettings", "Site settings", { brand: brand, primaryColor: str(s.brandColor), tone: str(extras && extras.tone) || "Warm, helpful, brand-forward" }));
    return out;
  }

  function ids(entries) { return arr(entries).map(function (e) { return e.id; }); }
  function find(entries, id) { return arr(entries).filter(function (e) { return e.id === id; })[0] || null; }
  // Current en-US values of an entry (the AEO "before" panel). keys optional.
  function fieldsOf(entries, id, keys) {
    var e = find(entries, id), out = {};
    if (!e) return out;
    (keys || Object.keys(e.fields)).forEach(function (k) { if (e.fields[k] != null && typeof e.fields[k] !== "object") out[k] = e.fields[k]; });
    return out;
  }
  function translatableStrings(entries) {
    var out = [];
    function add(v) { v = str(v).trim(); if (v && out.indexOf(v) < 0 && out.length < 25) out.push(v); }
    var h = find(entries, "hero"), p = find(entries, "promo"), c = find(entries, "collection");
    if (h) ["heading", "body", "ctaLabel", "secondaryCtaLabel"].forEach(function (k) { add(h.fields[k]); });
    if (p) { add(p.fields.message); add(p.fields.ctaLabel); }
    if (c) add(c.fields.title);
    arr(entries).forEach(function (e) { if (/^nav-\d+$/.test(e.id)) add(e.fields.label); });
    arr(entries).filter(function (e) { return /^product-\d+$/.test(e.id); }).slice(0, 3).forEach(function (e) { add(e.fields.marketingCopy); });
    return out;
  }
  function TYPE_OF_ID(id) {
    id = str(id);
    if (id === "hero") return "HeroBanner";
    if (id === "promo") return "PromoBanner";
    if (id === "collection") return "ProductCollection";
    if (id === "settings") return "SiteSettings";
    if (/^product-\d+$/.test(id)) return "ProductRef";
    if (/^nav-\d+$/.test(id)) return "NavItem";
    return "";
  }

  global.HOLO_CX_SEED = {
    build: build, snapshotFromConfig: snapshotFromConfig, ids: ids, fieldsOf: fieldsOf,
    translatableStrings: translatableStrings, TYPE_OF_ID: TYPE_OF_ID,
    pickCards: pickCards, cleanBanner: cleanBanner, slugCat: slugCat, MAX_NAV: MAX_NAV
  };
})(typeof window !== "undefined" ? window : this);
