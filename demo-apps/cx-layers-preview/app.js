// ════════════════════════════════════════════════════════════════
//  CX LAYERS PREVIEW — shell
//  Owns: shared state, the mock Contentful store, seeding from the REAL
//  default storefront (iframe, same-origin, never modified), pushing published
//  content back into it (BrandConfig + Router.render(), no reload), the shared
//  ACTIONS, and tab / theme / mode / locale chrome.
//  The three product UIs (contentful-ui.js, palmata-ui.js, slack-ui.js) each
//  call CX.register(name, { root, render }) and are re-rendered on every change.
// ════════════════════════════════════════════════════════════════
(function () {
  "use strict";

  var M = window.HOLO_CONTENT_MOCK;
  var F = window.HOLO_AEO_FIXTURE;
  var store = M.create();
  var DEF = M.DEFAULT_LOCALE;

  var state = {
    tab: "storefront", mode: "published", locale: DEF,
    selected: null,          // Contentful: entry open in the editor (null = entry list)
    highlight: null,         // Contentful: entry to flash after a "Send to Contentful"
    sent: {},                // recId -> entryId created from it
    report: null, products: [], bannerPrefix: "", ready: false, lastApplied: "",
    ui: {},                  // per-module UI state (each module owns its own key)
  };
  var modules = {};

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }
  // The storefront the preview mirrors. With ?holo=<token> on this page the iframe loads the
  // generated brand (brand-config.js reads the same token); without it, the baked storefront.
  var holoToken = "";
  try { holoToken = new URLSearchParams(window.location.search).get("holo") || ""; } catch (e) { /* no token */ }
  function storefrontSrc() { return "../retail-cab/" + (holoToken ? "?holo=" + encodeURIComponent(holoToken) : ""); }
  function frame() { return $("#sf-frame"); }
  function win() { try { return frame().contentWindow; } catch (e) { return null; } }

  // Spanish fixtures for "Translate with AI" (mock). Anything outside this
  // dictionary becomes a clearly marked "[machine draft]" string.
  store.registerTranslations({
    "The West, Worn Well": "El Oeste, bien vestido",
    "Discover the new arrivals — boots, hats, and denim built for the long haul.": "Descubre las novedades: botas, sombreros y mezclilla hechos para durar.",
    "Shop Boots": "Ver botas",
    "Boots built and tested for working days": "Botas hechas y probadas para días de trabajo",
    "Full-grain leather, cushioned insoles and resoleable soles — specs you can check, backed by a clear returns policy.": "Cuero de plena flor, plantillas acolchadas y suelas reparables: especificaciones verificables, con una política de devoluciones clara.",
    "See boot specs": "Ver especificaciones",
  });

  // ── toast ──
  var toastT;
  function toast(msg) {
    var el = $("#cx-toast"); el.textContent = msg; el.classList.add("is-on");
    clearTimeout(toastT); toastT = setTimeout(function () { el.classList.remove("is-on"); }, 2600);
  }
  function fail(e) { toast(e && e.message ? e.message : String(e)); }

  // ── chrome ──
  function go(tab) {
    state.tab = tab;
    $$(".cx-tab").forEach(function (b) { b.classList.toggle("is-active", b.dataset.tab === tab); });
    $$(".cx-pane").forEach(function (p) { p.classList.toggle("is-active", p.id === "pane-" + tab); });
  }
  function renderChrome() {
    $$("#cx-mode button").forEach(function (b) { b.classList.toggle("is-on", b.dataset.mode === state.mode); });
    $("#cx-locale").innerHTML = M.LOCALES.map(function (l) {
      return '<button data-locale="' + l.id + '" class="' + (l.id === state.locale ? "is-on" : "") + '">' + esc(l.id) + "</button>";
    }).join("");
    var n = store.pendingCount(), b = $("#cx-pending");
    b.hidden = !n; b.textContent = n;
    $("#cx-view-label").textContent = (state.mode === "preview" ? "Preview" : "Published") + " · " + state.locale;
  }
  $("#cx-tabs").addEventListener("click", function (e) { var b = e.target.closest(".cx-tab"); if (b) go(b.dataset.tab); });
  $("#cx-mode").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) { state.mode = b.dataset.mode; refresh(); } });
  $("#cx-locale").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) { state.locale = b.dataset.locale; refresh(); } });
  // View popover (Storefront shows + Locale): opens from the header, closes on outside click / Escape.
  function setPop(open) {
    $("#cx-view-pop").hidden = !open;
    $("#cx-view-btn").setAttribute("aria-expanded", open ? "true" : "false");
  }
  $("#cx-view-btn").addEventListener("click", function (e) { e.stopPropagation(); setPop($("#cx-view-pop").hidden); });
  document.addEventListener("click", function (e) { if (!e.target.closest(".cx-view")) setPop(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !$("#cx-view-pop").hidden) { setPop(false); $("#cx-view-btn").focus(); } });
  $("#cx-theme").addEventListener("click", function () {
    var next = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
    document.documentElement.setAttribute("data-theme", next);
    try { localStorage.setItem("bx-theme", next); } catch (e) { /* ignore */ }
    refresh();
  });

  // ── seeding from the live storefront ──
  function cleanBanner(t) {
    var m = String(t || "").match(/^(\S*[^\w\s$]\S*)\s+(.*)$/);   // leading emoji token
    if (m && !/^[A-Za-z0-9]/.test(m[1])) return { prefix: m[1] + " ", text: m[2] };
    return { prefix: "", text: String(t || "").trim() };
  }
  function seed(w) {
    var bc = w.BrandConfig || {}, copy = bc.copy || {}, brand = (bc.brand && bc.brand.name) || "The brand";
    var links = $$("#main-nav a", w.document);
    var bannerEl = w.document.getElementById("top-banner-msg");
    var banner = cleanBanner(bannerEl ? bannerEl.textContent : "");
    state.bannerPrefix = banner.prefix;
    var firstHref = links[0] ? links[0].getAttribute("href") : "/boots";
    var firstLabel = links[0] ? links[0].textContent.trim() : "Boots";
    var domHero = function (sel) { var el = w.document.querySelector(".hero " + sel); return el ? el.textContent.trim() : ""; };

    store.createModelIfMissing();
    // Hero background actually painted by the storefront (CSS var wins over BrandConfig).
    var heroUrl = "";
    try {
      var cssVar = w.getComputedStyle(w.document.documentElement).getPropertyValue("--hero-image") || "";
      var um = cssVar.match(/url\(\s*(['"]?)(.*?)\1\s*\)/);
      heroUrl = um ? um[2] : "";
    } catch (e) { /* fall through to BrandConfig */ }
    if (!heroUrl) { var cm = String(copy.heroImage || "").match(/url\(\s*(['"]?)(.*?)\1\s*\)/); heroUrl = cm ? cm[2] : String(copy.heroImage || ""); }
    var heroBtns = $$(".hero .hero-actions a", w.document);
    store.seedPublished({ id: "hero-image", type: "ImageAsset", label: "Home hero image", fields: {
      name: "Home hero image", title: "Home hero image", alt: "Hero background", url: heroUrl, focalX: "50", focalY: "50" } });
    // Existing media library the banner image-picker chooses from (storefront lifestyle photography).
    var mediaLib = [["img-rodeo", "Rodeo style", "Rodeo-ready look with a trophy buckle", "../retail-cab/images/styled/rodeo-chic-1.jpg"],
     ["img-denim", "Denim and boots", "Square-toe boots with dark denim", "../retail-cab/images/styled/denim-and-boots-1.jpg"],
     ["img-ranch", "Ranch ready", "Felt hat and pearl snap at sunrise", "../retail-cab/images/styled/ranch-ready-1.jpg"],
     ["img-festival", "Festival season", "Straw hat and fringe at a festival", "../retail-cab/images/styled/festival-ready-1.jpg"],
     ["img-turquoise", "Turquoise and fringe", "Turquoise concho belt and fringe jacket", "../retail-cab/images/styled/turquoise-and-fringe-1.jpg"]];
    if (holoToken) {   // generated brand: one lifestyle photo per trend from its own styledPosts
      var seen = {}, gen = [];
      (bc.styledPosts || []).forEach(function (sp, i) {
        if (!sp || !sp.image || seen[sp.trendId || sp.id]) return;
        seen[sp.trendId || sp.id] = 1;
        var tr = (bc.trends || []).filter(function (t) { return t.id === sp.trendId; })[0];
        gen.push(["img-style-" + i, (tr && tr.label) || sp.handle || "Lifestyle photo", sp.caption || "", sp.image]);
      });
      mediaLib = gen.slice(0, 5);
    }
    mediaLib.forEach(function (m) {
      store.seedPublished({ id: m[0], type: "ImageAsset", label: m[1], fields: { name: m[1], title: m[1], alt: m[2], url: m[3], focalX: "50", focalY: "50" } });
    });
    store.seedPublished({ id: "hero", type: "HeroBanner", label: "Home hero banner", fields: {
      name: "Home hero",
      heading: copy.heroTitle || domHero(".hero-title") || "The West, Worn Well",
      body: copy.heroSub || domHero(".hero-subtitle") || "Discover the new arrivals — boots, hats, and denim built for the long haul.",
      ctaLabel: copy.heroCta || ("Shop " + firstLabel),
      ctaUrl: firstHref,
      secondaryCtaLabel: heroBtns[1] ? heroBtns[1].textContent.trim() : "",
      media: "hero-image", contentPosition: "center", mediaPosition: "Full", theme: "Primary", size: "Large" } });
    store.seedPublished({ id: "promo", type: "PromoBanner", label: "Site-wide promo banner", fields: { name: "Top banner", message: banner.text, ctaLabel: "Learn more", ctaUrl: "" } });

    // Refs mirror the cards the storefront grid actually renders (matched by name), so
    // reorder/add/remove in the editor maps onto real cards and the inspector maps back.
    var gridEl = w.document.getElementById("featured-grid");
    var cardNames = gridEl ? $$(".product-card", gridEl).map(function (c) { return c.getAttribute("data-name"); }).filter(Boolean) : [];
    var prods = cardNames.map(function (n) { return state.products.filter(function (x) { return x.name === n; })[0]; }).filter(Boolean);
    if (!prods.length) {   // no rendered cards: first products of the family the first nav entry names
      var navFam = firstLabel.toLowerCase();
      prods = state.products.filter(function (p) { return String(p.family || "").toLowerCase() === navFam; }).slice(0, 3);
    }
    if (!prods.length) prods = state.products.slice(0, 3);
    state.cardIds = {};
    prods.forEach(function (p, i) {
      state.cardIds[p.name] = "product-" + i;
      store.seedPublished({ id: "product-" + i, type: "ProductRef", label: p.name.length > 46 ? p.name.slice(0, 44) + "…" : p.name, fields: {
        sku: p.sku, marketingCopy: String(p.description || "").slice(0, 150), badge: "" } });
    });
    store.seedPublished({ id: "collection", type: "ProductCollection", label: "Featured collection", fields: {
      name: "Featured collection", title: copy.heroEyebrow || "New Arrivals", items: prods.map(function (p, i) { return "product-" + i; }) } });
    store.seedPublished({ id: "home", type: "LandingPage", label: brand + " Home", fields: {
      name: brand + " Home", title: "", slug: "home", hero: "hero", sections: ["collection", "promo"] } });
    links.forEach(function (a, i) {
      store.seedPublished({ id: "nav-" + i, type: "NavItem", label: "Nav: " + a.textContent.trim(), fields: { label: a.textContent.trim(), path: a.getAttribute("href"), order: String(i) } });
    });
    store.seedPublished({ id: "settings", type: "SiteSettings", label: "Site settings", fields: {
      brand: brand, primaryColor: "", tone: "Aspirational, lifestyle-led" } });

    // Generated brand: align the fixture's domain / category noun / "before" copy with the loaded
    // storefront. Default brand passes nothing, so its fixture is unchanged.
    var aeoCfg = {};
    if (holoToken) {
      var hostSlug = brand.toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 24);
      if (hostSlug) aeoCfg.domain = "www." + hostSlug + ".example";
      if (firstLabel) { aeoCfg.navLabel = firstLabel; aeoCfg.categoryLabel = links.length ? links.map(function (a) { return a.textContent.trim().toLowerCase(); }).filter(Boolean).slice(0, 3).join(", ") : ""; }
      aeoCfg.hero = { heading: copy.heroTitle || domHero(".hero-title"), body: copy.heroSub || domHero(".hero-subtitle"), ctaLabel: copy.heroCta || ("Shop " + firstLabel) };
      if (!aeoCfg.categoryLabel) delete aeoCfg.categoryLabel;
    }
    state.report = F.build(brand, aeoCfg);
    $("#cx-brandname").textContent = brand + (holoToken ? " (generated storefront)" : " (built-in default storefront)");
  }

  // ── push resolved content into the storefront ──
  function applyToStorefront() {
    var w = win();
    if (!w || !state.ready) return;
    var p = store.getPreview({ mode: state.mode, locale: state.locale });
    var key = JSON.stringify(p);
    if (key === state.lastApplied) return;
    state.lastApplied = key;
    if (!patchWin(w, p)) state.lastApplied = "";   // storefront not ready — next refresh retries
  }
  // ── live storefront patching ──
  // patchWin(w, p, opts) writes a resolved preview into one storefront window:
  // BrandConfig copy + Router.render() for the text, then DOM/CSS patches for
  // everything the router can't express (CTA url, secondary CTA, media,
  // presentation, collection order). Shared by the Storefront tab and the
  // Contentful live-preview pane. Idempotent: one <style id="cx-live-style">,
  // one #app-root observer and one grid observer per window, replaced not
  // stacked. opts.hideChat true hides the storefront chat widget (preview pane).
  // opts.inspect true/false installs / removes the click-to-edit
  // inspector (undefined = leave as is). Returns false if the window isn't ready.
  var POS = {
    "top-left": ["flex-start", "flex-start"], "top-center": ["flex-start", "center"], "top-right": ["flex-start", "flex-end"],
    "middle-left": ["center", "flex-start"], "center": ["center", "center"], "middle-right": ["center", "flex-end"],
    "bottom-left": ["flex-end", "flex-start"], "bottom-center": ["flex-end", "center"], "bottom-right": ["flex-end", "flex-end"],
  };
  var SIZE = { Small: ["45vh", "320px"], Medium: ["65vh", "440px"], Large: ["85vh", "520px"] };
  function cssUrl(u) { return 'url("' + String(u).replace(/[\\"\n\r]/g, function (c) { return c === "\\" || c === '"' ? "\\" + c : ""; }) + '")'; }

  function heroCss(h) {
    if (!h) return "";
    var pos = POS[h.contentPosition] || POS.center, hAlign = pos[1] === "flex-start" ? "left" : pos[1] === "flex-end" ? "right" : "center";
    var sz = SIZE[h.size] || SIZE.Large, theme = h.theme || "Primary", mp = h.mediaPosition || "Full";
    var light = theme === "Light", dark = theme === "Dark";
    var css = ".hero.hero-ks{height:" + sz[0] + " !important;min-height:" + sz[1] + " !important;align-items:" + pos[0] + " !important;justify-content:" + pos[1] + " !important}" +
      ".hero.hero-ks .hero-content{text-align:" + hAlign + " !important}" +
      ".hero.hero-ks .hero-actions{justify-content:" + pos[1] + " !important}";
    if (pos[1] !== "center" && mp === "Full") css += ".hero.hero-ks .hero-content{max-width:760px;padding:20px 6vw !important}";
    if (pos[0] !== "center") css += ".hero.hero-ks .hero-content{padding-top:40px !important;padding-bottom:40px !important}";
    var ink = "var(--ink,#1a1a1a)";
    var scrim = light ? "rgba(255,255,255,.62)" : dark ? "rgba(0,0,0,.58)" : "";
    var url = h.media && h.media.url ? cssUrl(h.media.url) : "";
    if (mp === "Full") {
      if (scrim) css += ".hero.hero-ks .hero-overlay{background:" + scrim + " !important}";
      if (!url) css += ".hero.hero-ks{background-image:linear-gradient(135deg," + ink + ",var(--primary-dark,#333)) !important}";
      if (url) css += ".hero.hero-ks{background-image:linear-gradient(90deg,rgba(20,20,20,.42) 0%,rgba(20,20,20,.12) 40%,rgba(20,20,20,0) 70%)," + url + ",linear-gradient(135deg," + ink + ",var(--primary-dark,#333)) !important;background-size:cover !important;background-position:center !important;background-repeat:no-repeat !important}";
    } else {
      // Half media: image fills one half, the other half is a solid panel holding the text.
      var left = mp === "Left Half", panel = light ? "#f4f1ec" : dark ? "#0c0c0c" : ink;
      css += ".hero.hero-ks{background-color:" + panel + " !important;background-image:" + (url || "none") + " !important;background-size:50% 100% !important;background-position:" + (left ? "left" : "right") + " center !important;background-repeat:no-repeat !important}" +
        ".hero.hero-ks::before{display:none !important}.hero.hero-ks .hero-overlay{background:transparent !important}" +
        ".hero.hero-ks .hero-content{width:50% !important;box-sizing:border-box;max-width:none !important;" + (left ? "margin-left:50%" : "margin-right:50%") + " !important;padding:20px 5vw !important}" +
        ".hero.hero-ks{justify-content:flex-start !important}";
    }
    if (light) css += ".hero.hero-ks .hero-title,.hero.hero-ks .hero-subtitle{color:" + ink + " !important;text-shadow:none !important}" +
      ".hero.hero-ks .btn-white{background:" + ink + " !important;color:#fff !important;border-color:" + ink + " !important}" +
      ".hero.hero-ks .btn-white-outline{background:transparent !important;color:" + ink + " !important;border-color:" + ink + " !important}";
    return css;
  }

  // Reorders / limits #featured-grid cards to the collection's ProductRef order.
  // Cards load async (loadProducts().then) so a childList observer waits for
  // them. items = [{ refId, name, prod }]. A ref whose catalog product has no card
  // yet (bound SKU outside the ~8 curated picks, or a new draft item with no SKU)
  // gets a synthetic card cloned from a real one (data-cx-synth). Cards not in the
  // collection are hidden. If there are no real cards yet, nothing is touched.
  function synthCard(grid, it) {
    var tpl = grid.querySelector(".product-card:not([data-cx-synth])");
    if (!tpl) return null;
    var c = tpl.cloneNode(true), prod = it.prod;
    c.removeAttribute("data-cx-hide"); c.setAttribute("data-cx-synth", "");
    c.setAttribute("data-name", it.name);
    c.setAttribute("data-price", prod ? "$" + Number(prod.price).toFixed(2) : "");
    c.setAttribute("data-image", prod ? prod.image || "" : "");
    var nm = c.querySelector(".product-name"); if (nm) nm.textContent = it.name;
    var pr = c.querySelector(".product-price");
    if (pr) pr.textContent = prod ? "$" + Number(prod.price).toFixed(2) : "Price from commerce";
    var img = c.querySelector("img"), wrap = c.querySelector(".product-image-wrap");
    if (img) {
      if (prod && prod.image) { img.removeAttribute("srcset"); img.src = prod.image; img.alt = it.name; }
      else if (wrap) wrap.innerHTML = '<div class="img-fallback" style="display:flex"><span class="img-fallback-letter">' + esc(it.name.charAt(0).toUpperCase()) + "</span></div>";
    }
    return c;
  }
  function arrangeGrid(grid, items) {
    var cards = Array.prototype.slice.call(grid.children).filter(function (c) { return c.classList && c.classList.contains("product-card"); });
    if (!cards.some(function (c) { return !c.hasAttribute("data-cx-synth"); })) return;
    var byName = {}, seen = {};
    cards.forEach(function (c) { if (!c.hasAttribute("data-cx-synth") || !byName[c.getAttribute("data-name")]) byName[c.getAttribute("data-name")] = c; });
    var wanted = [];
    items.forEach(function (it) {
      var c = byName[it.name];
      if (!c || (c.hasAttribute("data-cx-synth") && it.prod && !c.getAttribute("data-image"))) {
        if (c && c.parentNode) c.parentNode.removeChild(c);
        c = synthCard(grid, it);
      }
      if (!c || seen[it.name]) return;
      seen[it.name] = 1; c.setAttribute("data-cx-ref", it.refId); wanted.push(c);
    });
    cards.forEach(function (c) { if (c.parentNode && wanted.indexOf(c) < 0 && c.hasAttribute("data-cx-synth")) c.parentNode.removeChild(c); });
    if (!wanted.length) { cards.forEach(function (c) { c.removeAttribute("data-cx-hide"); }); return; }
    var rest = Array.prototype.slice.call(grid.children).filter(function (c) { return c.classList && c.classList.contains("product-card") && wanted.indexOf(c) < 0; });
    var order = wanted.concat(rest);
    var same = order.every(function (c, i) { return grid.children[i] === c; });
    if (!same) order.forEach(function (c) { grid.appendChild(c); });
    rest.forEach(function (c) { c.setAttribute("data-cx-hide", ""); });
    wanted.forEach(function (c) { c.removeAttribute("data-cx-hide"); });
  }

  // Outline via CSS; the "Edit <type>" badge is a single fixed element moved on
  // hover (pseudo-elements would collide with the storefront's own ::before/::after).
  var INSPECT_CSS = '[data-cx-id]{cursor:pointer}[data-cx-id]:hover{outline:2px dashed #0b6bff !important;outline-offset:-2px}' +
    '#cx-inspect-badge{position:fixed;z-index:2147483647;padding:2px 8px;font:600 11px/18px -apple-system,Segoe UI,sans-serif;letter-spacing:0;text-transform:none;color:#fff;background:#0b6bff;border-radius:0 0 6px 0;pointer-events:none;white-space:nowrap;display:none}';
  var LABEL = { hero: "Hero banner", promo: "Promo banner", nav: "Nav item", collection: "Product collection", product: "Product ref" };

  function tagInspect(w, on) {
    var d = w.document, tags = [];
    $$("[data-cx-id]", d).forEach(function (el) { el.removeAttribute("data-cx-id"); el.removeAttribute("data-cx-label"); });
    if (!on) return;
    function tag(el, id, kind) { if (el) { el.setAttribute("data-cx-id", id); el.setAttribute("data-cx-label", LABEL[kind]); } }
    var lp = w.__cxLive && w.__cxLive.p;
    tag(d.querySelector(".hero"), (lp && lp.hero && lp.hero.id) || "hero", "hero");
    tag(d.querySelector(".top-banner-center") || d.getElementById("top-banner-msg"), "promo", "promo");
    $$("#main-nav a", d).forEach(function (a, i) { tag(a, "nav-" + i, "nav"); });
    var grid = d.getElementById("featured-grid");
    if (grid) {
      tag(grid, "collection", "collection");
      var sec = grid.closest(".section"), hd = sec && sec.querySelector(".section-heading");
      tag(hd, "collection", "collection");
      $$(".product-card", grid).filter(function (c) { return !c.hasAttribute("data-cx-hide"); }).forEach(function (c) { var id = c.getAttribute("data-cx-ref") || (state.cardIds || {})[c.getAttribute("data-name")]; if (id) tag(c, id, "product"); });
    }
    return tags;
  }
  // Maps a clicked element to an entry id (null = not editable).
  function inspectTarget(w, el) {
    var d = w.document;
    if (!el || !el.closest) return null;
    var t = el.closest("[data-cx-id]");
    if (t) return t.getAttribute("data-cx-id");
    if (el.closest("#top-banner-msg,.top-banner-center")) return "promo";
    return null;
  }
  function ensureInspector(w, on) {
    var d = w.document, st = w.__cxInspect || (w.__cxInspect = { on: false, installed: false });
    st.on = !!on;
    var css = d.getElementById("cx-inspect-style");
    if (on && !css) { css = d.createElement("style"); css.id = "cx-inspect-style"; css.textContent = INSPECT_CSS; d.head.appendChild(css); }
    if (!on && css) css.parentNode.removeChild(css);
    var bd = d.getElementById("cx-inspect-badge"); if (!on && bd) bd.style.display = "none";
    if (!st.installed) {
      st.installed = true;
      var badge = null;
      function hideBadge() { if (badge) badge.style.display = "none"; }
      d.addEventListener("mouseover", function (e) {
        var t = st.on && e.target && e.target.closest ? e.target.closest("[data-cx-id]") : null;
        if (!t) return hideBadge();
        if (!badge || !badge.parentNode) { badge = d.createElement("div"); badge.id = "cx-inspect-badge"; d.body.appendChild(badge); }
        var r = t.getBoundingClientRect();
        badge.textContent = "Edit " + (t.getAttribute("data-cx-label") || "entry");
        badge.style.left = Math.max(0, r.left) + "px"; badge.style.top = Math.max(0, r.top) + "px"; badge.style.display = "block";
      }, true);
      d.addEventListener("mouseout", function (e) { if (!e.relatedTarget) hideBadge(); }, true);
      d.addEventListener("click", function (e) {
        if (!st.on) return;
        var id = inspectTarget(w, e.target);
        if (!id) return;
        e.preventDefault(); e.stopPropagation();
        try { var pc = w.parent && w.parent.CX; if (pc && typeof pc.inspectHandler === "function") pc.inspectHandler(id); } catch (err) { /* cross-frame errors never break the storefront */ }
      }, true);
    }
    tagInspect(w, st.on);
  }

  // Idempotent DOM/CSS patch from the window's latest preview. Re-run whenever
  // #app-root's children are replaced (route change / Router.render).
  function applyDom(w) {
    var live = w.__cxLive;
    if (!live) return;
    var p = live.p, d = w.document, h = p.hero;
    try {
      var st = d.getElementById("cx-live-style");
      if (!st) { st = d.createElement("style"); st.id = "cx-live-style"; d.head.appendChild(st); }
      var css = heroCss(h) + "[data-cx-hide]{display:none !important}" +
        (h ? "" : ".hero.hero-ks{display:none !important}") +
        // The storefront's floating chat widget (Cash) would sit on top of the Contentful preview pane.
        (live.hideChat ? "#curation-launcher,.curation-section,#curation-zone{display:none !important}" : "");
      if (st.textContent !== css) st.textContent = css;
      var bn = d.getElementById("top-banner-msg");
      if (bn && p.promo) bn.textContent = state.bannerPrefix + p.promo.message;
      $$("#main-nav a", d).forEach(function (a, i) {
        var n = p.nav.filter(function (x) { return x.id === "nav-" + i; })[0] || p.nav.filter(function (x) { return x.path === a.getAttribute("href"); })[0];
        if (n && n.label && a.textContent !== n.label) a.textContent = n.label;
      });
      var hero = d.querySelector(".hero.hero-ks");
      if (hero && h) {
        var t = hero.querySelector(".hero-title"), sub = hero.querySelector(".hero-subtitle"), btns = $$(".hero-actions a", hero);
        if (t && h.heading != null) t.textContent = h.heading;
        if (sub && h.body != null) sub.textContent = h.body;
        if (btns[0]) {
          if (h.ctaLabel) btns[0].textContent = h.ctaLabel;
          if (!btns[0].hasAttribute("data-cx-orig")) btns[0].setAttribute("data-cx-orig", btns[0].getAttribute("href") || "");
          var safe = /^(https?:|mailto:|tel:|\/|#)/i.test(h.ctaUrl || "") ? h.ctaUrl : "";
          if (safe) { btns[0].setAttribute("href", safe); btns[0].setAttribute("data-cx-url", safe); }
          else if (btns[0].hasAttribute("data-cx-url")) { btns[0].setAttribute("href", btns[0].getAttribute("data-cx-orig") || "#"); btns[0].removeAttribute("data-cx-url"); }
        }
        if (btns[1]) {
          if (h.secondaryCtaLabel) { btns[1].textContent = h.secondaryCtaLabel; btns[1].removeAttribute("data-cx-hide"); }
          else btns[1].setAttribute("data-cx-hide", "");
        }
      }
      var coll = p.collections[0], grid = d.getElementById("featured-grid");
      if (grid) {
        var sec = grid.closest(".section"), hd = sec && sec.querySelector(".section-heading");
        if (hd && coll && coll.title) hd.textContent = coll.title;
        var names = coll ? (coll.refs || []).map(function (r) {
          var prod = r.sku ? state.products.filter(function (x) { return x.sku === r.sku; })[0] : null;
          var nm = r.title || (prod ? prod.name : (r._label || ""));
          return nm ? { refId: r.id, name: nm, prod: prod || null } : null;
        }).filter(Boolean) : [];
        if (live.gridObs) live.gridObs.disconnect();
        arrangeGrid(grid, names);
        if (w.MutationObserver) {
          live.gridObs = new w.MutationObserver(function () {
            live.gridObs.disconnect();
            try { arrangeGrid(grid, names); tagInspect(w, w.__cxInspect && w.__cxInspect.on); } catch (e) { /* ignore */ }
            live.gridObs.observe(grid, { childList: true });
          });
          live.gridObs.observe(grid, { childList: true });
        }
      }
      ensureInspector(w, w.__cxInspect && w.__cxInspect.on);
    } catch (e) { if (window.console) console.error("[cx] applyDom failed", e); }
  }

  function patchWin(w, p, opts) {
    try {
      var bc = w.BrandConfig;
      var live = w.__cxLive || (w.__cxLive = { key: "", p: null, rootObs: null, gridObs: null });
      var key = JSON.stringify(p);
      live.p = p;
      if (opts && opts.hideChat !== undefined) live.hideChat = !!opts.hideChat;
      if (opts && opts.inspect !== undefined) ensureInspector(w, !!opts.inspect);
      if (key !== live.key) {
        live.key = key;
        var copy = Object.assign({}, bc.copy || {});
        if (p.hero) { copy.heroTitle = p.hero.heading; copy.heroSub = p.hero.body; copy.heroCta = p.hero.ctaLabel; }
        if (p.collections[0]) copy.heroEyebrow = p.collections[0].title;
        bc.copy = copy;
        if (w.Router && w.Router.render) w.Router.render();
      }
      applyDom(w);
      var root = w.document.getElementById("app-root");
      if (root && w.MutationObserver && (!live.rootObs || live.rootEl !== root)) {
        if (live.rootObs) live.rootObs.disconnect();
        var pending = false;
        live.rootEl = root;
        live.rootObs = new w.MutationObserver(function () {
          if (pending) return;
          pending = true;
          w.requestAnimationFrame(function () { pending = false; applyDom(w); });
        });
        live.rootObs.observe(root, { childList: true });
      }
      return true;
    } catch (e) { return false; }
  }
  function frameReady(w) {
    try { return !!(w && w.BrandConfig && w.Router && w.document.getElementById("app-root") && w.document.getElementById("app-root").children.length); } catch (e) { return false; }
  }

  function renderRibbon() {
    var p = store.getPreview({ mode: state.mode, locale: state.locale });
    var fb = Object.keys(p.fallbacks).reduce(function (n, k) { return n + p.fallbacks[k].length; }, 0);
    var hero = store.getEntry("hero");
    $("#sf-ribbon").innerHTML =
      (hero ? "<span>Hero: <b>v" + (hero.published ? hero.published.version : 0) + "</b> " + '<span class="cx-pill st-' + hero.status + '">' + esc(M.STATUS_LABEL[hero.status]) + "</span></span>" : "") +
      (fb ? "<span>" + fb + " field" + (fb === 1 ? "" : "s") + " falling back to " + DEF + "</span>" : "") +
      '<span class="cx-sub">Same storefront, unmodified — content patched in live, no reload.</span>' +
      '<span class="sf-spacer"></span>' +
      '<select class="sf-pick" id="sf-pick" aria-label="Entry to edit">' + EDIT_TARGETS.map(function (t) {
        return '<option value="' + t[0] + '"' + (t[0] === state.editTarget ? " selected" : "") + ">" + esc(t[1]) + "</option>";
      }).join("") + "</select>" +
      '<button type="button" class="sf-edit" id="sf-edit" aria-label="Edit in Contentful"' + (state.pendingEdit ? " disabled" : "") + ">" + (state.pendingEdit ? "Preparing Contentful…" : "✎ Edit in Contentful") + "</button>";
  }
  var EDIT_TARGETS = [["hero", "Hero banner"], ["promo", "Promo banner"], ["collection", "Featured collection"], ["nav-0", "Nav item"], ["home", "Home page"]];
  state.editTarget = "hero";
  // Launcher: opens the Contentful editor with the live storefront pane already
  // showing; closing the pane returns here (state.ui.contentful.from).
  $("#sf-ribbon").addEventListener("change", function (e) { if (e.target.id === "sf-pick") state.editTarget = e.target.value; });
  $("#sf-ribbon").addEventListener("click", function (e) {
    if (!e.target.closest("#sf-edit")) return;
    // Seeding runs once the storefront has loaded; if the click lands before that,
    // remember it and open the editor the moment seeding finishes (see boot()).
    if (!state.ready || !store.getEntry(state.editTarget)) { state.pendingEdit = true; renderRibbon(); return toast("Preparing Contentful — it will open as soon as the storefront has loaded"); }
    if (window.CX.openEditor) window.CX.openEditor(state.editTarget, "storefront");
  });

  // ── shared actions (called by every UI module) ──
  // rec.target maps to an existing entry. A rec with `newEntry` (a "create new
  // content" action) instead creates a net-new entry of rec.type.
  var TARGET_ID = { hero: "hero", product0: "product-0", promo: "promo", collection: "collection", nav0: "nav-0", settings: "settings" };
  function recById(id) { return state.report && state.report.recommendations.filter(function (x) { return x.id === id; })[0]; }
  function recEntryId(rec) { return rec.newEntry ? "page-" + rec.id : TARGET_ID[rec.target]; }

  function ensureRelease() {
    var open = store.listReleases().filter(function (r) { return r.status !== "published"; })[0];
    if (open) return open;
    return store.createRelease("Spring AEO refresh", new Date(store.now() + 7 * 864e5).toISOString());
  }
  var A = {
    sendRec: function (recId, actor) {
      var rec = recById(recId);
      if (!rec) throw new Error("Unknown recommendation " + recId);
      var id = recEntryId(rec);
      if (rec.newEntry) {
        store.upsertEntry({ id: id, type: rec.type, label: rec.newEntry.label, fields: rec.after, actor: actor || "Palmata" });
      } else {
        if (!store.getEntry(id)) throw new Error("No matching entry for this recommendation.");
        store.upsertEntry({ id: id, type: rec.type, fields: rec.after, actor: actor || "Palmata" });
      }
      state.sent[recId] = id;
      toast("Draft created in Contentful: " + store.titleOf(store.getEntry(id)));
      A.focusEntry(id);
      return store.getEntry(id);
    },
    // Slack / MCP: create a net-new product item as an UNPUBLISHED draft and put it
    // in the homepage collection (first by default). spec: { name, marketingCopy?,
    // badge?, sku?, collectionId? = "collection", position? = "start"|"end" }.
    // Returns { product, collection } (entries). Nothing goes live until approved + published.
    createDraftProduct: function (spec, actor) {
      var r = store.createDraftProduct(Object.assign({}, spec, { actor: actor || (spec && spec.actor) }));
      toast("Draft product “" + store.titleOf(r.product) + "” added to " + store.titleOf(r.collection));
      return r;
    },
    focusEntry: function (id) { state.selected = id; state.highlight = id; go("contentful"); refresh(); state.highlight = null; },
    save: function (id, fields, actor) { return store.upsertEntry({ id: id, type: store.getEntry(id).type, fields: fields, actor: actor || "You" }); },
    review: function (id, actor) { store.requestReview(id, actor); toast("Sent for review"); },
    approve: function (id, actor) { store.approve(id, actor); toast("Approved — ready to publish"); },
    cancelWorkflow: function (id, actor) { store.cancelWorkflow(id, actor); toast("Workflow cancelled — back to In Progress"); },
    // releaseId optional: omit to use (or auto-create) the next open release (Slack path).
    addToRelease: function (id, actor, releaseId) {
      var r = releaseId ? store.listReleases().filter(function (x) { return x.id === releaseId; })[0] : ensureRelease();
      if (!r) throw new Error("Unknown release.");
      store.addToRelease(id, r.id, actor); toast("Added to “" + r.name + "”"); return r;
    },
    createRelease: function (name, dateISO) { var r = store.createRelease(name, dateISO); toast("Release “" + name + "” created"); return r; },
    publishNow: function (id, actor) { store.publish(id, actor); toast("Published"); },
    runRelease: function (actor, releaseId) {
      var r = store.listReleases().filter(function (x) { return x.status !== "published" && x.entryIds.length && (!releaseId || x.id === releaseId); })[0];
      if (!r) throw new Error("No scheduled release with entries to run.");
      store.runRelease(r.id, actor); toast("Release ran — storefront updated"); return r;
    },
    translate: function (id, locale, actor) {
      toast("Translating…");
      return store.translate(id, locale, actor).then(function (res) {
        if (!res.changed.length) toast("Nothing to translate — " + locale + " is already filled");
        else { state.locale = locale; state.mode = "preview"; refresh(); toast("Translated (" + res.changed.length + " fields) — draft, shown in Preview"); }
        return res;
      });
    },
  };

  // ── module registry / refresh / boot ──
  function register(name, mod) { modules[name] = mod; if (state.ready) renderModule(name); }
  function renderModule(name) {
    var m = modules[name]; if (!m) return;
    try { m.render(); } catch (e) { if (window.console) console.error("[cx] " + name + " render failed", e); }
  }
  function refresh() {
    renderChrome(); renderRibbon();
    Object.keys(modules).forEach(renderModule);
    applyToStorefront();
  }
  store.on(function () { if (state.ready) refresh(); });

  window.CX = {
    store: store, state: state, actions: A, toast: toast, fail: fail, go: go, esc: esc, $: $, $$: $$,
    patchWin: patchWin, frameReady: frameReady,
    inspectHandler: null,   // set by contentful-ui.js: function (entryId) — called from the pane iframe's inspector
    refresh: refresh, register: register, ensureRelease: ensureRelease, recById: recById, recEntryId: recEntryId,
    report: function () { return state.report; },
    // True when the UI should draw its Light variant of a product skin.
    isLight: function () { return document.documentElement.getAttribute("data-theme") === "light"; },
  };

  function waitForStorefront() {
    return new Promise(function (resolve, reject) {
      var t0 = Date.now();
      (function poll() {
        var w = win(), ok = false;
        try { var base = w && w.BrandConfig && w.Router && w.document.getElementById("app-root") && w.document.getElementById("app-root").children.length; ok = base && (w.document.querySelector("#featured-grid .product-card") || Date.now() - t0 > 8000); } catch (e) { /* not ready */ }
        if (ok) return resolve(w);
        if (Date.now() - t0 > 15000) return reject(new Error("Storefront did not finish loading."));
        setTimeout(poll, 150);
      })();
    });
  }
  // Called once from index.html after every module has registered.
  window.CX.storefrontSrc = storefrontSrc;
  window.CX.boot = function () {
    frame().src = storefrontSrc();
    refresh();
    Promise.all([
      // Baked catalog only seeds the baked storefront; a generated one hands its catalog over below.
      holoToken ? Promise.resolve([]) : fetch("../retail-cab/js/products.json").then(function (r) { return r.json(); }).catch(function () { return []; }),
      waitForStorefront(),
    ]).then(function (res) {
      return Promise.resolve(res[1].__HOLO_BRAND_READY).then(function () {
        var gen = res[1].__HOLO_PREVIEW_PRODUCTS;
        state.products = Array.isArray(gen) && gen.length ? gen.slice() : (res[0] || []);
        return res[1];
      });
    }).then(function (w) {
      seed(w); state.ready = true; refresh();
      if (state.pendingEdit) { state.pendingEdit = false; renderRibbon(); if (window.CX.openEditor) window.CX.openEditor(state.editTarget, "storefront"); }
    }).catch(function (e) { state.pendingEdit = false; toast(e.message); refresh(); });
  };
})();
