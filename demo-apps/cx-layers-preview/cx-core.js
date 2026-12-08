// ════════════════════════════════════════════════════════════════
//  CX CORE  (window.CX)  — layer-agnostic shell.
//  Owns: layer presence, the module registry + registration-driven tab chrome,
//  the shared state, the storefront patch engine (data-cx-* hooks, with legacy
//  selector fallbacks), the base actions, and boot (standalone / embedded /
//  report). It knows nothing about Western wear or any one customer: every
//  string comes from layer data or the live storefront.
//  Load order: mock-content, contentful-seed, aeo-core, cx-core, then the UIs.
//  Any layer script may be omitted. See LAYER_CONTRACT.md section 4.
// ════════════════════════════════════════════════════════════════
(function () {
  "use strict";

  var M = window.HOLO_CONTENT_MOCK || null;
  var SEED = window.HOLO_CX_SEED || null;
  var AEO = window.HOLO_AEO || null;
  var store = M ? M.create() : null;
  var DEF = M ? M.DEFAULT_LOCALE : "en-US";

  var state = {
    tab: "storefront", mode: "published", locale: DEF,
    selected: null, highlight: null, sent: {},
    report: null, entries: [], products: [], bannerPrefix: "", brandName: "", cardIds: {},
    ready: false, lastApplied: "", ui: {}, editTarget: "hero"
  };
  var layers = { content: { present: false, data: null }, aeo: { present: false, data: null } };
  var modules = {};
  var opts0 = { mode: "standalone", storefrontSrc: null, frame: null };
  var frameEl = null, seeded = false;
  var appMode = null;   // { app, siblings, syncKey } when booted with mode:"app" (one app per browser tab)
  var sync = null;      // CX_SYNC handle (persistence + cross-tab sync), or null

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }

  // ── storefront location ──
  var holoToken = "";
  try { holoToken = new URLSearchParams(window.location.search).get("holo") || ""; } catch (e) { /* no token */ }
  function storefrontSrc() {
    // App mode: the live-preview pane loads the sibling storefront page in "pane" mode (cx-satellite.js obeys postMessage).
    if (appMode) { var sp = appMode.siblings.storefront; return sp ? sp + (sp.indexOf("?") < 0 ? "?" : "&") + "cxpane=1" : ""; }
    return opts0.storefrontSrc || ("../retail-cab/" + (holoToken ? "?holo=" + encodeURIComponent(holoToken) : ""));
  }
  function win() { try { return frameEl ? frameEl.contentWindow : null; } catch (e) { return null; } }

  // ── toast ──
  var toastT;
  function toast(msg) {
    var el = $("#cx-toast");
    if (!el) { el = document.createElement("div"); el.id = "cx-toast"; el.className = "cx-toast"; el.setAttribute("role", "status"); document.body.appendChild(el); }
    el.textContent = msg; el.classList.add("is-on");
    clearTimeout(toastT); toastT = setTimeout(function () { el.classList.remove("is-on"); }, 2600);
  }
  function fail(e) { toast(e && e.message ? e.message : String(e)); }

  // ═════════ layers + registry + tabs ═════════
  // App mode: a capability can live in a sibling page (another tab) instead of this one.
  function appHas(cap) {
    if (!appMode) return false;
    var layer = cap === "palmata" ? layers.aeo : layers.content;
    return !!(layer.present && appMode.siblings[cap]);
  }
  function has(cap) {
    if (appMode && (cap === "contentful" || cap === "slack" || cap === "palmata") && appMode.app !== cap) return appHas(cap);
    if (cap === "contentful") return !!(layers.content.present && modules.contentful);
    if (cap === "slack") return !!(layers.content.present && modules.slack);
    if (cap === "palmata") return !!(layers.aeo.present && modules.palmata);
    if (cap === "sendRec") return !!(layers.content.present && layers.aeo.present && A.sendRec);
    return false;
  }
  function modPresent(name) { var m = modules[name]; return !!(m && layers[m.layer] && layers[m.layer].present); }
  function tabs() {
    var out = [{ id: "storefront", label: "Storefront", order: 0 }];
    Object.keys(modules).filter(modPresent).forEach(function (n) { out.push({ id: n, label: modules[n].label || n, order: modules[n].order || 50, badge: modules[n].badge }); });
    out.sort(function (a, b) { return a.order - b.order; });
    return out;
  }
  function renderTabs() {
    var nav = $("#cx-tabs"); if (!nav) return;
    var list = tabs();
    if (!list.some(function (t) { return t.id === state.tab; })) state.tab = "storefront";
    nav.innerHTML = list.map(function (t) {
      return '<button class="cx-tab' + (t.id === state.tab ? " is-active" : "") + '" role="tab" data-tab="' + esc(t.id) + '">' + esc(t.label) +
        (t.badge ? ' <span class="cx-badge" data-badge="' + esc(t.id) + '" hidden>0</span>' : "") + "</button>";
    }).join("");
    renderDock(list);
    $$(".cx-pane").forEach(function (p) {
      var id = p.id.replace(/^pane-/, "");
      p.classList.toggle("is-active", id === state.tab);
      p.hidden = !list.some(function (t) { return t.id === id; });
    });
    list.forEach(function (t) {
      if (!t.badge) return;
      var n = 0; try { n = t.badge() || 0; } catch (e) { n = 0; }
      var b = $('[data-badge="' + t.id + '"]'); if (b) { b.hidden = !n; b.textContent = n; }
    });
  }
  function go(tab) {
    if (appMode) {   // one app per tab: another app is another page
      if (tab !== appMode.app) openSibling(tab);
      return;
    }
    if (!tabs().some(function (t) { return t.id === tab; })) tab = "storefront";
    if (tab !== state.tab) state.prevTab = state.tab;
    state.tab = tab;
    $$(".cx-tab, .cx-dock-tab").forEach(function (b) { b.classList.toggle("is-active", b.dataset.tab === tab); });
    $$(".cx-pane").forEach(function (p) { p.classList.toggle("is-active", p.id === "pane-" + tab); });
    syncBack();
  }
  // ═════════ shell chrome: fullscreen, hide header, floating app switcher, back chip ═════════
  var HDR_KEY = "cx-hdr-hidden";
  function fsElement() { return document.fullscreenElement || document.webkitFullscreenElement || null; }
  function renderDock(list) {
    var box = $("#cx-dock-tabs"); if (!box) return;
    box.innerHTML = list.map(function (t) {
      return '<button type="button" class="cx-dock-tab' + (t.id === state.tab ? " is-active" : "") + '" data-tab="' + esc(t.id) + '">' + esc(t.label) + "</button>";
    }).join("");
  }
  // After Edit in Contentful (or any hop away from the storefront) offer an obvious way back.
  function syncBack() {
    var b = $("#cx-back"); if (!b) return;
    b.hidden = !(state.tab !== "storefront" && state.prevTab === "storefront" && !appMode);
  }
  function bindShell() {
    var root = $(".cx-app"); if (!root) return;
    var canFs = !!(root.requestFullscreen || root.webkitRequestFullscreen);
    var fsBtns = $$(".cx-fsbtn");
    function syncFs() {
      var on = fsElement() === root;
      fsBtns.forEach(function (b) {
        b.hidden = !canFs;
        b.textContent = b.classList.contains("cx-dock-fs") ? (on ? "Exit full screen" : "Full screen") : (on ? "✕" : "⛶");
        b.title = on ? "Exit full screen (Esc)" : "Full screen";
        b.setAttribute("aria-label", on ? "Exit full screen" : "Enter full screen");
      });
    }
    function toggleFs() {
      if (fsElement() === root) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
      var r = (root.requestFullscreen || root.webkitRequestFullscreen).call(root);
      if (r && r.catch) r.catch(function () { toast("Full screen was blocked here. Open this page in its own tab."); });
    }
    fsBtns.forEach(function (b) { b.addEventListener("click", toggleFs); });
    document.addEventListener("fullscreenchange", syncFs);
    document.addEventListener("webkitfullscreenchange", syncFs);
    syncFs();

    var dock = $("#cx-dock");
    function setHidden(on, keep) {
      root.classList.toggle("cx-hdr-off", on);
      if (dock) { dock.classList.remove("is-open"); }
      if (!keep) { try { sessionStorage.setItem(HDR_KEY, on ? "1" : "0"); } catch (e) { /* ignore */ } }
    }
    var h1 = $("#cx-hide"); if (h1) h1.addEventListener("click", function () { setHidden(true); });
    var h2 = $("#cx-dock-show"); if (h2) h2.addEventListener("click", function () { setHidden(false); });
    if (dock) {
      var hd = $("#cx-dock-h");
      if (hd) hd.addEventListener("click", function (e) { e.stopPropagation(); dock.classList.toggle("is-open"); });
      dock.addEventListener("click", function (e) {
        var b = e.target.closest(".cx-dock-tab"); if (b) { go(b.dataset.tab); dock.classList.remove("is-open"); }
      });
      document.addEventListener("click", function (e) { if (!e.target.closest("#cx-dock")) dock.classList.remove("is-open"); });
    }
    document.addEventListener("keydown", function (e) {
      if (e.key !== "h" && e.key !== "H") return;
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      var t = e.target, tag = t && t.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (t && t.isContentEditable)) return;
      setHidden(!root.classList.contains("cx-hdr-off"));
    });
    try { if (sessionStorage.getItem(HDR_KEY) === "1") setHidden(true, true); } catch (e) { /* ignore */ }
    var back = $("#cx-back");
    if (back) back.addEventListener("click", function () { go("storefront"); });
  }
  function register(name, mod) {
    modules[name] = mod;
    renderTabs();
    if (state.ready && modPresent(name)) renderModule(name);
  }
  function renderModule(name) {
    var m = modules[name]; if (!m || !modPresent(name)) return;
    try { m.render(); } catch (e) { if (window.console) console.error("[cx] " + name + " render failed", e); }
  }

  function setLayers(l) {
    l = l || {};
    var c = l.content && typeof l.content === "object" ? l.content : null;
    var a = l.aeo && typeof l.aeo === "object" ? l.aeo : null;
    layers.content.data = c; layers.content.present = !!(c && M && SEED && store);
    layers.aeo.data = a; layers.aeo.present = !!(a && AEO && SEED);
    if (!layers.content.present && A) { /* actions stay defined; nothing renders without the layer */ }
    applyContentConfig();
    if (state.ready) { buildReport(); }
    renderTabs();
    if (state.ready) refresh();
  }
  // Locale list + translation dictionary come from the content layer data.
  function applyContentConfig() {
    var d = layers.content.data;
    if (!layers.content.present || !d) return;
    var loc = d.locale && d.locale.id ? d.locale : { id: "es", label: "Español" };
    M.setLocales([{ id: DEF, label: "English (US)" }, loc]);
    var map = {};
    (Array.isArray(d.translations) ? d.translations : []).forEach(function (t) { if (t && t.source && t.target) map[t.source] = t.target; });
    store.registerTranslations(map);
  }
  function buildReport() {
    if (!layers.aeo.present) { state.report = null; return; }
    try { state.report = AEO.buildReport(layers.aeo.data, { entries: state.entries, brandName: state.brandName }); }
    catch (e) { state.report = null; if (window.console) console.error("[cx] report failed", e); }
  }

  // ═════════ chrome ═════════
  function renderChrome() {
    renderTabs();
    var view = $(".cx-view"); if (view) view.hidden = !layers.content.present;
    if (layers.content.present && M) {
      $$("#cx-mode button").forEach(function (b) { b.classList.toggle("is-on", b.dataset.mode === state.mode); });
      var lc = $("#cx-locale");
      if (lc) lc.innerHTML = M.LOCALES.map(function (l) {
        return '<button data-locale="' + esc(l.id) + '" class="' + (l.id === state.locale ? "is-on" : "") + '">' + esc(l.id) + "</button>";
      }).join("");
      var vl = $("#cx-view-label"); if (vl) vl.textContent = (state.mode === "preview" ? "Preview" : "Published") + " · " + state.locale;
    }
    var chip = $("#cx-simchip");
    if (chip) {
      var parts = [];
      if (layers.content.present) parts.push("Mock Contentful", "Simulated Slack");
      if (layers.aeo.present) parts.push("Simulated Palmata");
      chip.hidden = !parts.length; chip.title = "Nothing here connects to a real service. " + parts.join(" · ");
    }
  }
  function bindChrome() {
    bindShell();
    var nav = $("#cx-tabs");
    if (nav) nav.addEventListener("click", function (e) { var b = e.target.closest(".cx-tab"); if (b) go(b.dataset.tab); });
    var mode = $("#cx-mode");
    if (mode) mode.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) { state.mode = b.dataset.mode; refresh(); syncTouch(); } });
    var loc = $("#cx-locale");
    if (loc) loc.addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) { state.locale = b.dataset.locale; refresh(); syncTouch(); } });
    var btn = $("#cx-view-btn"), pop = $("#cx-view-pop");
    function setPop(open) { if (!pop || !btn) return; pop.hidden = !open; btn.setAttribute("aria-expanded", open ? "true" : "false"); }
    if (btn && pop) {
      btn.addEventListener("click", function (e) { e.stopPropagation(); setPop(pop.hidden); });
      document.addEventListener("click", function (e) { if (!e.target.closest(".cx-view")) setPop(false); });
      document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !pop.hidden) { setPop(false); btn.focus(); } });
    }
    var th = $("#cx-theme");
    if (th) th.addEventListener("click", function () {
      var next = document.documentElement.getAttribute("data-theme") === "light" ? "dark" : "light";
      document.documentElement.setAttribute("data-theme", next);
      try { localStorage.setItem("bx-theme", next); } catch (e) { /* ignore */ }
      refresh();
    });
    var rib = $("#sf-ribbon");
    if (rib) {
      rib.addEventListener("change", function (e) { if (e.target.id === "sf-pick") state.editTarget = e.target.value; });
      rib.addEventListener("click", function (e) {
        if (!e.target.closest("#sf-edit")) return;
        if (!state.ready || !store.getEntry(state.editTarget)) { state.pendingEdit = true; renderRibbon(); return toast("Preparing Contentful — it will open as soon as the storefront has loaded"); }
        if (CX.openEditor) CX.openEditor(state.editTarget, "storefront");
      });
    }
  }

  // ═════════ storefront hooks (data-cx-*, legacy selectors as fallback) ═════════
  function q1(d, hook, legacy) { return d.querySelector(hook) || (legacy ? d.querySelector(legacy) : null); }
  function qa(d, hook, legacy) { var l = $$(hook, d); return l.length || !legacy ? l : $$(legacy, d); }
  var H = {
    banner: function (d) { return q1(d, '[data-cx-field="banner.message"]', "#top-banner-msg"); },
    bannerBox: function (d) { var m = H.banner(d); return (m && m.closest(".top-banner-center")) || d.querySelector(".top-banner-center") || m; },
    nav: function (d) { return qa(d, '[data-cx-slot="nav"] a', "#main-nav a"); },
    hero: function (d) { return q1(d, '[data-cx-slot="hero"].hero-ks', ".hero.hero-ks"); },
    heroTitle: function (h) { return q1(h, '[data-cx-field="hero.title"]', ".hero-title"); },
    heroSub: function (h) { return q1(h, '[data-cx-field="hero.subtitle"]', ".hero-subtitle"); },
    heroBtns: function (h) { return qa(h, '[data-cx-slot="hero.actions"] a', ".hero-actions a"); },
    grid: function (d) { return q1(d, '[data-cx-slot="featured-grid"]', "#featured-grid"); },
    root: function (d) { return q1(d, "[data-cx-root]", "#app-root"); }
  };
  function cardKey(c) {
    var sku = c.getAttribute("data-cx-sku");
    if (sku) return sku;
    var nm = c.getAttribute("data-name") || "", p = state.products.filter(function (x) { return x.name === nm; })[0];
    return p && p.sku ? p.sku : "n:" + nm;
  }

  // ── snapshot of the live storefront -> HOLO_CX_SEED snapshot ──
  function snapshot(w) {
    w = w || win();
    var d = w.document, bc = w.BrandConfig || {}, copy = Object.assign({}, bc.copy || {});
    var sf = w.CX_STOREFRONT || {};
    var brandName = (sf.brandName) || (bc.brand && bc.brand.name) || "";
    var bn = H.banner(d), banner = SEED.cleanBanner(bn ? bn.textContent : (bc.brand && bc.brand.promoBanner) || "");
    var links = H.nav(d).slice(0, SEED.MAX_NAV);
    var nav = links.map(function (a) { return { label: a.textContent.trim(), href: a.getAttribute("href") || "" }; });
    var hero = H.hero(d), ht = hero && H.heroTitle(hero), hs = hero && H.heroSub(hero), hb = hero ? H.heroBtns(hero) : [];
    if (!copy.heroTitle && ht) copy.heroTitle = ht.textContent.trim();
    if (!copy.heroSub && hs) copy.heroSub = hs.textContent.trim();
    var heroUrl = "";
    try {
      var cv = w.getComputedStyle(d.documentElement).getPropertyValue("--hero-image") || "", um = cv.match(/url\(\s*(['"]?)(.*?)\1\s*\)/);
      heroUrl = um ? um[2] : "";
    } catch (e) { /* fall through to BrandConfig */ }
    if (!heroUrl) { var cm = String(copy.heroImage || "").match(/url\(\s*(['"]?)(.*?)\1\s*\)/); heroUrl = cm ? cm[2] : String(copy.heroImage || ""); }
    var grid = H.grid(d), skus = [];
    if (grid) $$(".product-card", grid).forEach(function (c) { var k = cardKey(c); if (k && k.indexOf("n:") !== 0 && skus.indexOf(k) < 0) skus.push(k); });
    if (!skus.length) skus = SEED.pickCards(state.products, nav[0] && nav[0].label).map(function (p) { return String(p.sku || p.id); });
    var cfgSnap = SEED.snapshotFromConfig(bc, state.products);
    return {
      brandName: brandName, brandColor: String(bc.brand && bc.brand.colors && bc.brand.colors.primary || ""),
      bannerText: banner.text, bannerPrefix: banner.prefix, copy: copy, nav: nav, heroUrl: heroUrl,
      heroSecondaryCta: hb[1] ? hb[1].textContent.trim() : "", cardSkus: skus.slice(0, 8),
      products: state.products.map(function (p) { return { sku: String(p.sku || p.id || ""), name: String(p.name || ""), description: String(p.description || "") }; }),
      mediaLib: cfgSnap.mediaLib
    };
  }

  // ═════════ live storefront patching ═════════
  var POS = {
    "top-left": ["flex-start", "flex-start"], "top-center": ["flex-start", "center"], "top-right": ["flex-start", "flex-end"],
    "middle-left": ["center", "flex-start"], "center": ["center", "center"], "middle-right": ["center", "flex-end"],
    "bottom-left": ["flex-end", "flex-start"], "bottom-center": ["flex-end", "center"], "bottom-right": ["flex-end", "flex-end"]
  };
  var SIZE = { Small: ["45vh", "320px"], Medium: ["65vh", "440px"], Large: ["85vh", "520px"] };
  function cssUrl(u) { return 'url("' + String(u).replace(/[\\"\n\r]/g, function (c) { return c === "\\" || c === '"' ? "\\" + c : ""; }) + '")'; }
  var HS = "[data-cx-hero]";   // set by applyDom on whichever element is the editable hero

  function heroCss(h) {
    if (!h) return "";
    var pos = POS[h.contentPosition] || POS.center, hAlign = pos[1] === "flex-start" ? "left" : pos[1] === "flex-end" ? "right" : "center";
    var sz = SIZE[h.size] || SIZE.Large, theme = h.theme || "Primary", mp = h.mediaPosition || "Full";
    var light = theme === "Light", dark = theme === "Dark";
    var css = HS + "{height:" + sz[0] + " !important;min-height:" + sz[1] + " !important;align-items:" + pos[0] + " !important;justify-content:" + pos[1] + " !important}" +
      HS + " .hero-content{text-align:" + hAlign + " !important}" +
      HS + " .hero-actions{justify-content:" + pos[1] + " !important}";
    if (pos[1] !== "center" && mp === "Full") css += HS + " .hero-content{max-width:760px;padding:20px 6vw !important}";
    if (pos[0] !== "center") css += HS + " .hero-content{padding-top:40px !important;padding-bottom:40px !important}";
    var ink = "var(--ink,#1a1a1a)";
    var scrim = light ? "rgba(255,255,255,.62)" : dark ? "rgba(0,0,0,.58)" : "";
    var url = h.media && h.media.url ? cssUrl(h.media.url) : "";
    if (mp === "Full") {
      if (scrim) css += HS + " .hero-overlay{background:" + scrim + " !important}";
      if (!url) css += HS + "{background-image:linear-gradient(135deg," + ink + ",var(--primary-dark,#333)) !important}";
      if (url) css += HS + "{background-image:linear-gradient(90deg,rgba(20,20,20,.42) 0%,rgba(20,20,20,.12) 40%,rgba(20,20,20,0) 70%)," + url + ",linear-gradient(135deg," + ink + ",var(--primary-dark,#333)) !important;background-size:cover !important;background-position:center !important;background-repeat:no-repeat !important}";
    } else {
      var left = mp === "Left Half", panel = light ? "#f4f1ec" : dark ? "#0c0c0c" : ink;
      css += HS + "{background-color:" + panel + " !important;background-image:" + (url || "none") + " !important;background-size:50% 100% !important;background-position:" + (left ? "left" : "right") + " center !important;background-repeat:no-repeat !important}" +
        HS + "::before{display:none !important}" + HS + " .hero-overlay{background:transparent !important}" +
        HS + " .hero-content{width:50% !important;box-sizing:border-box;max-width:none !important;max-width:none !important;" + (left ? "margin-left:50%" : "margin-right:50%") + " !important;padding:20px 5vw !important}" +
        HS + "{justify-content:flex-start !important}";
    }
    if (light) css += HS + " .hero-title," + HS + " .hero-subtitle{color:" + ink + " !important;text-shadow:none !important}" +
      HS + " .btn-white{background:" + ink + " !important;color:#fff !important;border-color:" + ink + " !important}" +
      HS + " .btn-white-outline{background:transparent !important;color:" + ink + " !important;border-color:" + ink + " !important}";
    return css;
  }

  // Cards: synthetic clone for a collection ref with no rendered card (sku outside the curated picks, or a draft item).
  function synthCard(grid, it) {
    var tpl = grid.querySelector(".product-card:not([data-cx-synth])");
    if (!tpl) return null;
    var c = tpl.cloneNode(true), prod = it.prod;
    c.removeAttribute("data-cx-hide"); c.setAttribute("data-cx-synth", "");
    c.setAttribute("data-cx-sku", it.sku || "");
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
  // items = [{ refId, key, sku, name, prod }]
  function arrangeGrid(grid, items) {
    var cards = Array.prototype.slice.call(grid.children).filter(function (c) { return c.classList && c.classList.contains("product-card"); });
    if (!cards.some(function (c) { return !c.hasAttribute("data-cx-synth"); })) return;
    var byKey = {}, seen = {};
    cards.forEach(function (c) { var k = cardKey(c); if (!c.hasAttribute("data-cx-synth") || !byKey[k]) byKey[k] = c; });
    var wanted = [];
    items.forEach(function (it) {
      var c = byKey[it.key];
      if (!c || (c.hasAttribute("data-cx-synth") && it.prod && !c.getAttribute("data-image"))) {
        if (c && c.parentNode) c.parentNode.removeChild(c);
        c = synthCard(grid, it);
      }
      if (!c || seen[it.key]) return;
      seen[it.key] = 1; c.setAttribute("data-cx-ref", it.refId); wanted.push(c);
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

  var INSPECT_CSS = '[data-cx-id]{cursor:pointer}[data-cx-id]:hover{outline:2px dashed #0b6bff !important;outline-offset:-2px}' +
    '#cx-inspect-badge{position:fixed;z-index:2147483647;padding:2px 8px;font:600 11px/18px -apple-system,Segoe UI,sans-serif;letter-spacing:0;text-transform:none;color:#fff;background:#0b6bff;border-radius:0 0 6px 0;pointer-events:none;white-space:nowrap;display:none}';
  var LABEL = { hero: "Hero banner", promo: "Promo banner", nav: "Nav item", collection: "Product collection", product: "Product ref" };

  function tagInspect(w, on) {
    var d = w.document;
    $$("[data-cx-id]", d).forEach(function (el) { el.removeAttribute("data-cx-id"); el.removeAttribute("data-cx-label"); });
    if (!on) return;
    function tag(el, id, kind) { if (el) { el.setAttribute("data-cx-id", id); el.setAttribute("data-cx-label", LABEL[kind]); } }
    var lp = w.__cxLive && w.__cxLive.p;
    tag(H.hero(d), (lp && lp.hero && lp.hero.id) || "hero", "hero");
    tag(H.bannerBox(d), "promo", "promo");
    H.nav(d).forEach(function (a, i) { tag(a, "nav-" + i, "nav"); });
    var grid = H.grid(d);
    if (grid) {
      tag(grid, "collection", "collection");
      var sec = grid.closest(".section"), hd = sec && sec.querySelector(".section-heading");
      tag(hd, "collection", "collection");
      $$(".product-card", grid).filter(function (c) { return !c.hasAttribute("data-cx-hide"); }).forEach(function (c) {
        var id = c.getAttribute("data-cx-ref") || state.cardIds[cardKey(c)]; if (id) tag(c, id, "product");
      });
    }
  }
  function inspectTarget(w, el) {
    if (!el || !el.closest) return null;
    var t = el.closest("[data-cx-id]");
    if (t) return t.getAttribute("data-cx-id");
    if (el.closest('[data-cx-field="banner.message"],.top-banner-center,#top-banner-msg')) return "promo";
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
      var hideBadge = function () { if (badge) badge.style.display = "none"; };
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
        try { var pc = w.parent && w.parent.CX; if (pc && typeof pc.inspectHandler === "function") pc.inspectHandler(id); }
        catch (err) {   // cross-origin host (separate file:// pages): tell it by message instead
          try { w.parent.postMessage({ cxMsg: "inspect", id: id }, "*"); } catch (err2) { /* never break the storefront */ }
        }
      }, true);
    }
    tagInspect(w, st.on);
  }

  function applyDom(w) {
    var live = w.__cxLive;
    if (!live) return;
    var p = live.p, d = w.document, h = p.hero;
    try {
      var heroEl = H.hero(d);
      $$("[data-cx-hero]", d).forEach(function (el) { if (el !== heroEl) el.removeAttribute("data-cx-hero"); });
      if (heroEl) heroEl.setAttribute("data-cx-hero", "");
      var st = d.getElementById("cx-live-style");
      if (!st) { st = d.createElement("style"); st.id = "cx-live-style"; d.head.appendChild(st); }
      var css = heroCss(h) + "[data-cx-hide]{display:none !important}" +
        (h ? "" : HS + "{display:none !important}") +
        (live.hideChat ? "#curation-launcher,.curation-section,#curation-zone{display:none !important}" : "");
      if (st.textContent !== css) st.textContent = css;
      var bn = H.banner(d);
      if (bn && p.promo) bn.textContent = state.bannerPrefix + p.promo.message;
      H.nav(d).forEach(function (a, i) {
        var n = p.nav.filter(function (x) { return x.id === "nav-" + i; })[0] || p.nav.filter(function (x) { return x.path === a.getAttribute("href"); })[0];
        if (n && n.label && a.textContent !== n.label) a.textContent = n.label;
      });
      if (heroEl && h) {
        var t = H.heroTitle(heroEl), sub = H.heroSub(heroEl), btns = H.heroBtns(heroEl);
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
      var coll = p.collections[0], grid = H.grid(d);
      if (grid) {
        var sec = grid.closest(".section"), hd = sec && sec.querySelector(".section-heading");
        if (hd && coll && coll.title) hd.textContent = coll.title;
        var items = coll ? (coll.refs || []).map(function (r) {
          var prod = r.sku ? state.products.filter(function (x) { return String(x.sku) === String(r.sku); })[0] : null;
          var nm = r.title || (prod ? prod.name : (r._label || ""));
          if (!nm) return null;
          var sku = r.sku ? String(r.sku) : "";
          return { refId: r.id, sku: sku, key: sku || "n:" + nm, name: nm, prod: prod || null };
        }).filter(Boolean) : [];
        if (live.gridObs) live.gridObs.disconnect();
        arrangeGrid(grid, items);
        if (w.MutationObserver) {
          live.gridObs = new w.MutationObserver(function () {
            live.gridObs.disconnect();
            try { arrangeGrid(grid, items); tagInspect(w, w.__cxInspect && w.__cxInspect.on); } catch (e) { /* ignore */ }
            live.gridObs.observe(grid, { childList: true });
          });
          live.gridObs.observe(grid, { childList: true });
        }
      }
      ensureInspector(w, w.__cxInspect && w.__cxInspect.on);
    } catch (e) { if (window.console) console.error("[cx] applyDom failed", e); }
  }

  // patchWin(w, p, opts): writes a resolved preview into one storefront window. Idempotent
  // (one style tag, one #app-root observer, one grid observer per window).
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
      var root = H.root(w.document);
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
    try { var r = w && w.BrandConfig && w.Router && H.root(w.document); return !!(r && r.children.length); } catch (e) { return false; }
  }
  // ── frames that may be cross-origin (separate file:// pages): same-origin = patch directly, else postMessage ──
  function sameOrigin(el) { try { return !!(el && el.contentWindow && el.contentWindow.document); } catch (e) { return false; } }
  function frameIsReady(el) {
    if (!el) return false;
    if (sameOrigin(el)) return frameReady(el.contentWindow);
    if (el.__cxReady) return true;
    try { el.contentWindow.postMessage({ cxMsg: "ping" }, "*"); } catch (e) { /* not loaded yet */ }
    return false;
  }
  function patchFrame(el, p, popts) {
    if (!el) return false;
    if (sameOrigin(el)) return patchWin(el.contentWindow, p, popts);
    try { el.contentWindow.postMessage({ cxMsg: "patch", p: p, opts: popts || {} }, "*"); return true; } catch (e) { return false; }
  }
  window.addEventListener("message", function (e) {
    var d = e && e.data;
    if (!d || typeof d !== "object" || typeof d.cxMsg !== "string") return;
    if (d.cxMsg === "ready") {
      $$("iframe").forEach(function (f) { try { if (f.contentWindow === e.source) f.__cxReady = true; } catch (x) { /* ignore */ } });
    } else if (d.cxMsg === "inspect" && typeof d.id === "string" && typeof CX.inspectHandler === "function") {
      CX.inspectHandler(d.id);
    }
  });

  // ── app mode: siblings, hash commands, sync ──
  function siblingLinks() {
    var s = (appMode && appMode.siblings) || {}, order = [["storefront", "Storefront"], ["contentful", "Contentful"], ["slack", "Slack"], ["palmata", "Palmata"]];
    return order.filter(function (o) { return s[o[0]]; }).map(function (o) { return { id: o[0], label: o[1], href: s[o[0]], self: !!(appMode && appMode.app === o[0]) }; });
  }
  function hashParams() {
    var out = {};
    String(window.location.hash || "").replace(/^#/, "").split("&").forEach(function (kv) {
      var i = kv.indexOf("="); if (i > 0) { try { out[decodeURIComponent(kv.slice(0, i))] = decodeURIComponent(kv.slice(i + 1)); } catch (e) { /* skip */ } }
    });
    return out;
  }
  // Opens (or re-targets) the sibling page in its own named tab. Works on file://.
  function openSibling(app, params) {
    var href = appMode && appMode.siblings[app];
    if (!href) { toast("The " + app + " page isn't part of this export."); return null; }
    var h = ""; if (params) h = "#" + Object.keys(params).map(function (k) { return encodeURIComponent(k) + "=" + encodeURIComponent(params[k]); }).join("&") + "&t=" + Date.now();
    var w = null;
    try { w = window.open(href + h, "cx-" + app); } catch (e) { w = null; }
    if (w) { try { w.focus(); } catch (e2) { /* ignore */ } } else { window.location.href = href + h; }
    return w;
  }
  // Small dismissible "Open: Storefront · Contentful · Slack · Palmata" strip. Hidden when fewer than two pages exist.
  function renderSiblingStrip() {
    var list = siblingLinks();
    if (list.length < 2 || document.getElementById("cx-sibstrip")) return;
    try { if (window.sessionStorage.getItem("cx-sibstrip-off") === "1") return; } catch (e) { /* storage blocked: show it */ }
    var el = document.createElement("div");
    el.id = "cx-sibstrip";
    el.setAttribute("style", "position:fixed;left:12px;bottom:12px;z-index:2147483000;display:flex;gap:10px;align-items:center;padding:5px 8px 5px 12px;border-radius:999px;background:rgba(20,22,28,.92);color:#fff;font:600 12px/18px -apple-system,Segoe UI,sans-serif;box-shadow:0 2px 12px rgba(0,0,0,.3)");
    el.innerHTML = '<span style="opacity:.7">Open:</span>' + list.map(function (l) {
      return l.self ? '<b style="opacity:.55" title="This page">' + esc(l.label) + "</b>"
        : '<a href="' + esc(l.href) + '" target="cx-' + esc(l.id) + '" style="color:#fff;text-decoration:underline">' + esc(l.label) + "</a>";
    }).join('<span style="opacity:.4">·</span>') + '<button type="button" aria-label="Dismiss" style="border:0;background:transparent;color:#fff;opacity:.7;font-size:14px;line-height:1;padding:0 4px;cursor:pointer">×</button>';
    el.querySelector("button").addEventListener("click", function () {
      try { window.sessionStorage.setItem("cx-sibstrip-off", "1"); } catch (e) { /* ignore */ }
      if (el.parentNode) el.parentNode.removeChild(el);
    });
    document.body.appendChild(el);
  }
  function syncTouch() { if (sync) sync.touch(); }
  function startSync(o) {
    if (sync || !store || !window.CX_SYNC) return;
    var key = o.syncKey || (appMode && appMode.syncKey) || "cx-demo";
    sync = window.CX_SYNC.open(store, {
      key: key,
      getExtra: function () { return { sent: state.sent, mode: state.mode, locale: state.locale }; },
      onRemote: function (snap) {
        var x = snap && snap.extra;
        if (x) {
          if (x.sent && typeof x.sent === "object") state.sent = x.sent;
          if (x.mode === "preview" || x.mode === "published") state.mode = x.mode;
          if (x.locale && M && M.LOCALES.some(function (l) { return l.id === x.locale; })) state.locale = x.locale;
        }
        if (state.ready) { buildReport(); refresh(); }
      }
    });
    window.CX.sync = { active: true, key: key, storageKey: sync.storageKey, tabId: sync.tabId };
  }
  // Re-seeds the store from the baseline entries, clears the persisted snapshot and publishes the clean state to every tab.
  function resetDemo() {
    if (!sync || !store) return false;
    var base = state.entries || [];
    sync.clear();
    sync.quiet(function () {
      store.reset(); store.createModelIfMissing();
      base.forEach(function (e) { store.seedPublished(e); });
    });
    state.sent = {}; state.mode = "published"; state.locale = DEF; state.selected = null;
    sync.commit();
    buildReport(); refresh(); toast("Demo content reset");
    return true;
  }
  function applyHash() {
    var h = hashParams();
    if (appMode && appMode.app === "contentful" && h.entry && state.ready && store && CX.openEditor) {
      if (store.getEntry(h.entry)) CX.openEditor(h.entry, null); else toast("No entry “" + h.entry + "” in this space yet");
    }
  }

  function applyToStorefront() {
    var w = win();
    if (!w || !state.ready || !layers.content.present) return;
    var p = store.getPreview({ mode: state.mode, locale: state.locale });
    var key = JSON.stringify(p);
    if (key === state.lastApplied) return;
    state.lastApplied = key;
    if (!patchWin(w, p)) state.lastApplied = "";
  }

  // ── storefront ribbon ("Edit in Contentful"), content layer only ──
  var EDIT_TARGETS = [["hero", "Hero banner"], ["promo", "Promo banner"], ["collection", "Featured collection"], ["nav-0", "Nav item"], ["home", "Home page"]];
  function renderRibbon() {
    var el = $("#sf-ribbon"); if (!el) return;
    if (!layers.content.present || !state.ready) { el.hidden = !layers.content.present; if (!layers.content.present) el.innerHTML = ""; return; }
    el.hidden = false;
    var p = store.getPreview({ mode: state.mode, locale: state.locale });
    var fb = Object.keys(p.fallbacks).reduce(function (n, k) { return n + p.fallbacks[k].length; }, 0);
    var hero = store.getEntry("hero");
    var targets = EDIT_TARGETS.filter(function (t) { return store.getEntry(t[0]); });
    el.innerHTML =
      (hero ? "<span>Hero: <b>v" + (hero.published ? hero.published.version : 0) + "</b> " + '<span class="cx-pill st-' + hero.status + '">' + esc(M.STATUS_LABEL[hero.status]) + "</span></span>" : "") +
      (fb ? "<span>" + fb + " field" + (fb === 1 ? "" : "s") + " falling back to " + DEF + "</span>" : "") +
      '<span class="cx-sub">Same storefront, unmodified — content patched in live, no reload.</span>' +
      '<span class="sf-spacer"></span>' +
      '<select class="sf-pick" id="sf-pick" aria-label="Entry to edit">' + targets.map(function (t) {
        return '<option value="' + t[0] + '"' + (t[0] === state.editTarget ? " selected" : "") + ">" + esc(t[1]) + "</option>";
      }).join("") + "</select>" +
      '<button type="button" class="sf-edit" id="sf-edit" aria-label="Edit in Contentful"' + (state.pendingEdit ? " disabled" : "") + ">" + (state.pendingEdit ? "Preparing Contentful…" : "✎ Edit in Contentful") + "</button>";
  }

  // ═════════ rec helpers (shared by Palmata, Slack and the bridge) ═════════
  function recById(id) { return state.report && state.report.recommendations.filter(function (x) { return x.id === id; })[0]; }
  function recEntryId(rec) { return rec.newEntry ? "page-" + rec.id : rec.target; }
  function ensureRelease() {
    var open = store.listReleases().filter(function (r) { return r.status !== "published"; })[0];
    if (open) return open;
    return store.createRelease("Content refresh", new Date(store.now() + 7 * 864e5).toISOString());
  }

  // ═════════ base actions (content layer) ═════════
  var A = {};
  if (store) {
    A.createDraftProduct = function (spec, actor) {
      var r = store.createDraftProduct(Object.assign({}, spec, { actor: actor || (spec && spec.actor) }));
      toast("Draft product “" + store.titleOf(r.product) + "” added to " + store.titleOf(r.collection));
      return r;
    };
    A.focusEntry = function (id) {
      if (appMode && appMode.app !== "contentful") return openSibling("contentful", { entry: id });
      state.selected = id; state.highlight = id; go("contentful"); refresh(); state.highlight = null;
    };
    A.save = function (id, fields, actor) { return store.upsertEntry({ id: id, type: store.getEntry(id).type, fields: fields, actor: actor || "You" }); };
    A.review = function (id, actor) { store.requestReview(id, actor); toast("Sent for review"); };
    A.approve = function (id, actor) { store.approve(id, actor); toast("Approved — ready to publish"); };
    A.cancelWorkflow = function (id, actor) { store.cancelWorkflow(id, actor); toast("Workflow cancelled — back to In Progress"); };
    A.addToRelease = function (id, actor, releaseId) {
      var r = releaseId ? store.listReleases().filter(function (x) { return x.id === releaseId; })[0] : ensureRelease();
      if (!r) throw new Error("Unknown release.");
      store.addToRelease(id, r.id, actor); toast("Added to “" + r.name + "”"); return r;
    };
    A.createRelease = function (name, dateISO) { var r = store.createRelease(name, dateISO); toast("Release “" + name + "” created"); return r; };
    A.publishNow = function (id, actor) { store.publish(id, actor); toast("Published"); };
    A.runRelease = function (actor, releaseId) {
      var r = store.listReleases().filter(function (x) { return x.status !== "published" && x.entryIds.length && (!releaseId || x.id === releaseId); })[0];
      if (!r) throw new Error("No scheduled release with entries to run.");
      store.runRelease(r.id, actor); toast("Release ran — storefront updated"); return r;
    };
    A.translate = function (id, locale, actor) {
      toast("Translating…");
      return store.translate(id, locale, actor).then(function (res) {
        if (!res.changed.length) toast("Nothing to translate — " + locale + " is already filled");
        else { state.locale = locale; state.mode = "preview"; refresh(); syncTouch(); toast("Translated (" + res.changed.length + " fields) — draft, shown in Preview"); }
        return res;
      });
    };
    store.on(function () { if (state.ready) refresh(); });
  }

  function refresh() {
    renderChrome(); renderRibbon();
    Object.keys(modules).forEach(renderModule);
    applyToStorefront();
  }

  // ═════════ seeding + boot ═════════
  function seedFromEntries(entries) {
    state.entries = entries;
    state.cardIds = {};
    entries.forEach(function (e) { if (/^product-\d+$/.test(e.id) && e.fields.sku) state.cardIds[String(e.fields.sku)] = e.id; });
    if (layers.content.present && !seeded) {
      seeded = true;
      var restored = sync ? sync.restore() : null;   // a persisted/synced snapshot wins over the layer-data baseline
      if (!restored) {
        var baseline = function () { store.createModelIfMissing(); entries.forEach(function (e) { store.seedPublished(e); }); };
        if (sync && entries.length) { sync.quiet(baseline); sync.commit(); } else if (sync) sync.quiet(baseline); else baseline();
      }
    }
    buildReport();
  }
  function seedFromWindow(w) {
    if (!SEED || !(layers.content.present || layers.aeo.present)) { state.ready = true; return; }
    var snap = snapshot(w);
    state.bannerPrefix = snap.bannerPrefix; state.brandName = snap.brandName || "The brand";
    var tone = layers.content.data && layers.content.data.tone;
    seedFromEntries(SEED.build(snap, { tone: tone }));
    var bl = $("#cx-brandname"); if (bl) bl.textContent = state.brandName + (holoToken ? " (generated storefront)" : "");
    state.ready = true;
  }

  function waitForStorefront() {
    return new Promise(function (resolve, reject) {
      var t0 = Date.now();
      (function poll() {
        var w = win(), ok = false;
        try {
          var base = frameReady(w);
          ok = base && (w.document.querySelector(".product-card") || Date.now() - t0 > 8000);
        } catch (e) { /* not ready */ }
        if (ok) return resolve(w);
        if (Date.now() - t0 > 15000) return reject(new Error("Storefront did not finish loading."));
        setTimeout(poll, 150);
      })();
    });
  }
  // Embedded mode: adopt the host's existing iframe. Never sets src, never detaches or moves it.
  function attachFrame(el) {
    if (typeof el === "string") el = document.getElementById(el);
    frameEl = el || null;
    return frameEl;
  }

  // Single-app boot (one browser tab per app, file://-safe). contentful / slack / palmata run their own UI
  // full-page with no storefront iframe; "storefront" hands over to cx-satellite.js (loaded in the storefront page).
  function bootApp(o, data) {
    var meta = (window.CX_LAYER_DATA && window.CX_LAYER_DATA.meta) || o.meta || {};
    var app = /^(contentful|slack|palmata|storefront)$/.test(o.app) ? o.app : "contentful";
    appMode = { app: app, siblings: o.siblings || meta.siblings || {}, syncKey: o.syncKey || meta.syncKey || "cx-demo" };
    state.tab = app;
    if (app === "storefront") {
      if (window.CX_SATELLITE && window.CX_SATELLITE.start) window.CX_SATELLITE.start({ syncKey: appMode.syncKey, siblings: appMode.siblings, meta: meta });
      else if (window.console) console.warn("[cx] storefront app mode needs cx-satellite.js");
      return Promise.resolve();
    }
    setLayers(data);
    bindChrome();
    state.products = Array.isArray(meta.products) ? meta.products.slice() : [];
    state.brandName = meta.brandName || (data.aeo && data.aeo.brand) || "The brand";
    var bl = $("#cx-brandname"); if (bl) bl.textContent = state.brandName;
    if (o.sync !== false) startSync(o);
    seedFromEntries(Array.isArray(meta.entries) ? meta.entries : []);
    state.ready = true;
    renderTabs(); refresh();
    window.addEventListener("hashchange", applyHash);
    applyHash();
    renderSiblingStrip();
    return Promise.resolve();
  }

  function boot(o) {
    o = o || {};
    opts0.mode = o.mode || "standalone";
    if (o.storefrontSrc) opts0.storefrontSrc = o.storefrontSrc;
    var data = o.layers || window.CX_LAYER_DATA || {};
    if (opts0.mode === "app") return bootApp(o, data);
    if (o.sync) startSync(o);
    setLayers(data);
    bindChrome();
    renderTabs(); renderChrome();

    if (opts0.mode === "report") {      // no storefront: entries travel with the data
      var meta = (window.CX_LAYER_DATA && window.CX_LAYER_DATA.meta) || o.meta || {};
      state.brandName = (data.aeo && data.aeo.brand) || meta.brandName || "";
      seedFromEntries(Array.isArray(meta.entries) ? meta.entries : []);
      state.ready = true; refresh();
      var first = tabs().filter(function (t) { return t.id !== "storefront"; })[0];
      if (first) go(first.id);
      return Promise.resolve();
    }

    attachFrame(o.frame || (opts0.mode === "standalone" ? "sf-frame" : null));
    if (!frameEl) { state.ready = true; refresh(); return Promise.resolve(); }
    if (opts0.mode === "standalone" && !frameEl.getAttribute("src") && !frameEl.hasAttribute("srcdoc")) {
      // The builder hands a (possibly over-quota) storefront config to this page via window.name; pass it on
      // so the nested storefront still receives it (retail-cab reads it only when its parent is same-origin).
      try { if (holoToken && String(window.name).indexOf("holo-preview:") === 0) frameEl.name = window.name; } catch (e) { /* ignore */ }
      frameEl.src = storefrontSrc();
    }
    refresh();
    return Promise.all([
      (holoToken || opts0.mode !== "standalone" || o.exported) ? Promise.resolve([]) : fetch("../retail-cab/js/products.json").then(function (r) { return r.json(); }).catch(function () { return []; }),
      waitForStorefront()
    ]).then(function (res) {
      return Promise.resolve(res[1].__HOLO_BRAND_READY).then(function () {
        var gen = res[1].__HOLO_PREVIEW_PRODUCTS;
        state.products = Array.isArray(gen) && gen.length ? gen.slice() : (res[0] || []);
        return res[1];
      });
    }).then(function (w) {
      seedFromWindow(w); state.ready = true; refresh();
      if (state.pendingEdit) { state.pendingEdit = false; renderRibbon(); if (CX.openEditor) CX.openEditor(state.editTarget, "storefront"); }
    }).catch(function (e) { state.pendingEdit = false; state.ready = true; toast(e.message); refresh(); });
  }

  var CX = window.CX = {
    store: store, state: state, actions: A, toast: toast, fail: fail, go: go, esc: esc, $: $, $$: $$,
    layers: layers, register: register, setLayers: setLayers, has: has, tabs: tabs, refresh: refresh,
    attachFrame: attachFrame, snapshot: snapshot, boot: boot,
    patchWin: patchWin, frameReady: frameReady, storefrontSrc: storefrontSrc,
    patchFrame: patchFrame, frameIsReady: frameIsReady,
    sync: null,            // { active, key, storageKey, tabId } once CX_SYNC is running
    syncTouch: syncTouch, resetDemo: resetDemo,
    siblings: siblingLinks, siblingStrip: renderSiblingStrip, openSibling: openSibling, appMode: function () { return appMode ? appMode.app : null; },
    inspectHandler: null,   // set by contentful-ui.js: function (entryId)
    openEditor: null,       // set by contentful-ui.js: function (entryId, from)
    recById: recById, recEntryId: recEntryId, ensureRelease: ensureRelease,
    report: function () { return layers.aeo.present ? state.report : null; },
    isLight: function () { return document.documentElement.getAttribute("data-theme") === "light"; }
  };
})();
