// ════════════════════════════════════════════════════════════════
//  CX SATELLITE  (window.CX_SATELLITE) — the storefront as its own browser tab.
//  Loaded INSIDE the storefront page (same window) after mock-content.js,
//  contentful-seed.js and cx-core.js, then started with
//      CX.boot({ mode: "app", app: "storefront" })
//  Two roles, picked by the URL:
//   * page (default): listens for store changes from the Contentful / Slack /
//     Palmata tabs (CX_SYNC: BroadcastChannel + 'storage' events + the
//     persisted snapshot) and applies the SAME live patch cx-core uses
//     (CX.patchWin on this window; published vs preview and locale follow the
//     Contentful tab's view). Adds a small floating "Edit in Contentful"
//     control that window.open()s the sibling page with the entry id in the hash.
//   * pane (?cxpane=1): this page is the live-preview iframe inside the
//     Contentful page. Passive: it only obeys postMessage {cxMsg:"patch"|"ping"}
//     from its parent and reports {cxMsg:"ready"} / {cxMsg:"inspect"}.
//  Everything works on file:// (no fetch, no server).
// ════════════════════════════════════════════════════════════════
(function () {
  "use strict";
  var CX = window.CX;
  if (!CX) return;

  var started = false;
  var inspectOn = false;

  function isPane() { try { return /(^|[?&])cxpane=1(&|$)/.test(window.location.search); } catch (e) { return false; } }
  function products() {
    var p = window.__HOLO_PREVIEW_PRODUCTS;
    return Array.isArray(p) && p.length ? p : [];
  }
  // Prime the bits of cx-core state the patch engine reads (banner prefix, product list, product ids).
  function prime(meta) {
    var SEED = window.HOLO_CX_SEED, st = CX.state, d = document;
    st.products = products().length ? products().slice() : (Array.isArray(meta.products) ? meta.products.slice() : []);
    var bn = d.querySelector('[data-cx-field="banner.message"]') || d.getElementById("top-banner-msg");
    var bc = window.BrandConfig || {};
    var raw = (bn && bn.textContent) || (bc.brand && bc.brand.promoBanner) || "";
    st.bannerPrefix = SEED && SEED.cleanBanner ? SEED.cleanBanner(raw).prefix : "";
    st.cardIds = {};
    (Array.isArray(meta.entries) ? meta.entries : []).forEach(function (e) {
      if (/^product-\d+$/.test(e.id) && e.fields && e.fields.sku) st.cardIds[String(e.fields.sku)] = e.id;
    });
  }
  function whenReady(cb) {
    var t0 = Date.now();
    (function poll() {
      var ok = false;
      try { ok = CX.frameReady(window) && (document.querySelector(".product-card") || Date.now() - t0 > 8000); } catch (e) { ok = false; }
      if (ok) return cb();
      if (Date.now() - t0 < 30000) setTimeout(poll, 150);
    })();
  }

  // ── pane role ──
  function startPane(meta) {
    function post(m) { try { if (window.parent && window.parent !== window) window.parent.postMessage(m, "*"); } catch (e) { /* ignore */ } }
    window.addEventListener("message", function (e) {
      var d = e && e.data;
      if (!d || typeof d.cxMsg !== "string" || e.source !== window.parent) return;
      if (d.cxMsg === "ping") { try { if (CX.frameReady(window)) post({ cxMsg: "ready" }); } catch (x) { /* not yet */ } }
      else if (d.cxMsg === "patch" && d.p && typeof d.p === "object") { CX.patchWin(window, d.p, d.opts || {}); }
    });
    whenReady(function () { prime(meta); post({ cxMsg: "ready" }); });
  }

  // ── page role ──
  function currentPreview(extra) {
    var mode = extra && extra.mode === "preview" ? "preview" : "published";
    var loc = extra && extra.locale ? extra.locale : "en-US";
    return CX.store.getPreview({ mode: mode, locale: loc });
  }
  function startPage(opts, meta) {
    var applied = "", extra = null;
    function apply() {
      if (!CX.store || !CX.store.listEntries().length) return;   // nothing synced yet: leave the storefront as built
      var p = currentPreview(extra), key = JSON.stringify(p) + "|" + inspectOn;
      if (key === applied) return;
      applied = key;
      if (!CX.patchWin(window, p, { inspect: inspectOn })) applied = "";
    }
    var sync = window.CX_SYNC.open(CX.store, {
      key: opts.syncKey, readOnly: true,
      onRemote: function (snap) { extra = snap && snap.extra || extra; apply(); }
    });
    CX.sync = { active: true, key: opts.syncKey, storageKey: sync.storageKey, tabId: sync.tabId };
    mountEditControl(meta);   // does not need the page rendered: show it right away
    whenReady(function () {
      prime(meta);
      var snap = sync.restore();
      if (snap) extra = snap.extra || null;
      apply();
    });
    CX.inspectHandler = function (id) { CX.openSibling("contentful", { entry: id }); };
  }

  var TARGETS = [["hero", "Hero banner"], ["promo", "Promo banner"], ["collection", "Featured collection"], ["nav-0", "Nav item"], ["home", "Home page"]];
  function mountEditControl(meta) {
    var sib = (CX.siblings && CX.siblings()) || [];
    if (!sib.some(function (l) { return l.id === "contentful"; }) || document.getElementById("cx-edit-ctl")) { if (CX.siblingStrip) CX.siblingStrip(); return; }
    var esc = CX.esc, ids = {};
    (Array.isArray(meta.entries) ? meta.entries : []).forEach(function (e) { ids[e.id] = 1; });
    var targets = TARGETS.filter(function (t) { return ids[t[0]] || !Object.keys(ids).length; });
    var el = document.createElement("div");
    el.id = "cx-edit-ctl";
    el.setAttribute("style", "position:fixed;right:14px;bottom:14px;z-index:2147483000;display:flex;gap:6px;align-items:center;padding:6px;border-radius:12px;background:rgba(20,22,28,.94);color:#fff;font:600 12px/18px -apple-system,Segoe UI,sans-serif;box-shadow:0 4px 18px rgba(0,0,0,.35)");
    el.innerHTML =
      '<select aria-label="Entry to edit" style="font:inherit;color:#fff;background:#2b2f3a;border:1px solid #444a58;border-radius:8px;padding:3px 6px">' +
      targets.map(function (t) { return '<option value="' + esc(t[0]) + '">' + esc(t[1]) + "</option>"; }).join("") + "</select>" +
      '<button type="button" data-a="edit" style="font:inherit;color:#fff;background:#0b6bff;border:0;border-radius:8px;padding:4px 10px;cursor:pointer">✎ Edit in Contentful</button>' +
      '<button type="button" data-a="click" aria-pressed="false" title="Click a section of the page to edit it" style="font:inherit;color:#fff;background:#2b2f3a;border:1px solid #444a58;border-radius:8px;padding:4px 8px;cursor:pointer">Click to edit</button>';
    el.addEventListener("click", function (e) {
      var b = e.target.closest && e.target.closest("button"); if (!b) return;
      if (b.getAttribute("data-a") === "edit") CX.openSibling("contentful", { entry: el.querySelector("select").value });
      else {
        inspectOn = !inspectOn; b.setAttribute("aria-pressed", String(inspectOn)); b.style.background = inspectOn ? "#0b6bff" : "#2b2f3a";
        CX.store && CX.store.listEntries().length ? startApplyAgain() : CX.patchWin(window, emptyPreview(), { inspect: inspectOn });
      }
    });
    document.body.appendChild(el);
    if (CX.siblingStrip) CX.siblingStrip();
  }
  // Re-applies the current preview with the new inspect flag (cx-core's patchWin is idempotent).
  function startApplyAgain() { try { CX.patchWin(window, window.__cxLive && window.__cxLive.p ? window.__cxLive.p : emptyPreview(), { inspect: inspectOn }); } catch (e) { /* ignore */ } }
  function emptyPreview() { return CX.store ? CX.store.getPreview({ mode: "published", locale: "en-US" }) : { hero: null, collections: [], nav: [] }; }

  function start(o) {
    if (started) return; started = true;
    o = o || {};
    var meta = o.meta || (window.CX_LAYER_DATA && window.CX_LAYER_DATA.meta) || {};
    var data = window.CX_LAYER_DATA || {};
    CX.setLayers({ content: data.content, aeo: data.aeo });
    if (CX.siblings && !CX.siblings().length) { /* siblings come from CX.boot appMode */ }
    if (isPane()) return startPane(meta);
    if (!CX.layers.content.present || !window.CX_SYNC) return;   // no content layer: plain storefront
    startPage({ syncKey: o.syncKey || meta.syncKey || "cx-demo" }, meta);
  }
  window.CX_SATELLITE = { start: start, isPane: isPane };
})();
