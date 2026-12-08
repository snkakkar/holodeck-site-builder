// ════════════════════════════════════════════════════════════════
//  CONTENTFUL WEB APP — UI MOCK  (module "contentful")
//  A look-alike of the Contentful web app: top nav, entries list, entry
//  editor with workflow/status/versions sidebar, live-preview split, the
//  "Add existing entry" modal and a Releases view. Everything is mock —
//  it reads/writes only the in-memory CX.store. Nothing is sent anywhere.
//  Re-renders idempotently on every CX.refresh(); focus, caret and scroll
//  positions are restored and typed text is kept in per-field drafts.
// ════════════════════════════════════════════════════════════════
(function () {
  "use strict";

  var CX = window.CX, M = window.HOLO_CONTENT_MOCK;
  var root = document.getElementById("contentful-root");
  if (!CX || !M || !root) return;
  var store = CX.store, esc = CX.esc, A = CX.actions, DEF = M.DEFAULT_LOCALE, TYPES = store.TYPES;

  // ── icons (inline SVG, 24px grid) ──
  var IC = {
    back: "M19 12H5M12 19l-7-7 7-7",
    search: "M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3",
    help: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM9.1 9a3 3 0 0 1 5.8 1c0 2-3 2.5-3 4M12 17.5h.01",
    gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM12 2v3M12 19v3M2 12h3M19 12h3M4.9 4.9L7 7M17 17l2.1 2.1M4.9 19.1L7 17M17 7l2.1-2.1",
    caret: "M6 9l6 6 6-6",
    external: "M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3",
    copy: "M9 9h11v11H9zM5 15V4h11",
    star: "M12 2l3.1 6.3 6.9 1-5 4.9 1.2 6.8L12 17.8 5.8 21l1.2-6.8-5-4.9 6.9-1z",
    doc: "M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8zM14 2v6h6",
    plus: "M12 5v14M5 12h14",
    close: "M18 6L6 18M6 6l12 12",
    rocket: "M5 15c-1.5 1.3-2 5-2 5s3.7-.5 5-2M12 15l-3-3a22 22 0 0 1 2-4 12 12 0 0 1 11-6c0 3-1 8-6 11a22 22 0 0 1-4 2zM9 12H4s.6-3 2-4c1.6-1 5 0 5 0M12 15v5s3-.6 4-2c1-1.6 0-5 0-5",
    sparkle: "M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8zM19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8z",
    link: "M10 13a5 5 0 0 0 7.1 0l3-3a5 5 0 0 0-7.1-7.1l-1.7 1.7M14 11a5 5 0 0 0-7.1 0l-3 3a5 5 0 0 0 7.1 7.1l1.7-1.7",
    drag: "M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01",
    more: "M5 12h.01M12 12h.01M19 12h.01",
    desktop: "M3 4h18v12H3zM8 20h8M12 16v4",
    mobile: "M7 2h10v20H7zM11 18h2",
    tablet: "M2 5h20v14H2zM19 12h.01",
    refresh: "M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5",
    filter: "M3 5h18M6 12h12M10 19h4",
    sort: "M3 6h13M3 12h9M3 18h5M17 8v12M17 20l-3-3M17 20l3-3",
    check: "M20 6L9 17l-5-5",
    cal: "M3 5h18v16H3zM3 10h18M8 2v4M16 2v4",
    layers: "M12 2l10 5-10 5L2 7zM2 17l10 5 10-5M2 12l10 5 10-5",
    image: "M3 3h18v18H3zM3 16l5-5 5 5 3-3 5 5M9 9h.01",
    bolt: "M13 2L3 14h8l-1 8 10-12h-8z",
    apps: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z",
    graph: "M3 17l6-6 4 4 8-8M15 7h6v6",
    brush: "M3 21c3 0 6-1 6-4l-2-2c-3 0-4 3-4 6zM9 15L20 4l-1-1L8 14z",
    tag: "M20.6 13.4l-7.2 7.2a2 2 0 0 1-2.8 0L2 12V2h10l8.6 8.6a2 2 0 0 1 0 2.8zM7 7h.01",
    flow: "M4 6h6v4H4zM14 14h6v4h-6zM10 8h4a2 2 0 0 1 2 2v4",
    model: "M4 4h16v6H4zM4 14h7v6H4zM15 14h5v6h-5z",
    folder: "M3 6a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z",
    pointer: "M5 3l14 7-6 2-2 6zM13 12l5 5",
    kiosk: "M5 3h14v12H5zM9 21h6M12 15v6",
    globe: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20"
  };
  var TYPE_ICON = { ImageAsset: "image", LandingPage: "doc", HeroBanner: "image", PromoBanner: "sparkle", ProductCollection: "layers", ProductRef: "tag", NavItem: "link", SiteSettings: "gear", ContentPage: "doc" };
  function ico(n, c) {
    return '<svg class="ctf-i' + (c ? " " + c : "") + '" viewBox="0 0 24 24" fill="' + (n === "star" ? "currentColor" : "none") + '" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path d="' + IC[n] + '"/></svg>';
  }
  // Real Contentful mark, inlined (base64) so the single-file export works from file://.
  var LOGO_SRC = "data:image/png;base64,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";
  function logo() {
    return '<img class="ctf-logo-svg" src="' + LOGO_SRC + '" alt="" width="28" height="28">';
  }

  // ── UI state ──
  function UI() {
    var s = CX.state.ui;
    if (!s.contentful) s.contentful = {
      view: "content", stack: [], stackFor: null, tab: "editor", side: "general", split: false, device: "desktop",
      menu: null, modal: null, type: "", status: "", q: "", draft: {}, saveT: 0, flash: null, flashAt: 0, focusModal: false, presOpen: true
    };
    if (s.contentful.presOpen === undefined) s.contentful.presOpen = true;
    if (s.contentful.channel === undefined) s.contentful.channel = "web";
    return s.contentful;
  }
  function curId(u) {
    if (u.stackFor !== CX.state.selected) { u.stack = []; u.stackFor = CX.state.selected; u.tab = "editor"; u.menu = null; u.modal = null; }
    if (!CX.state.selected) return null;
    return u.stack.length ? u.stack[u.stack.length - 1] : CX.state.selected;
  }

  // ── helpers ──
  // First non-default locale of the layer (field-driven; "es" only when the layer says so).
  function tgtLocale() { var l = M.LOCALES.filter(function (x) { return x.id !== DEF; })[0]; return l ? l.id : "es"; }
  function locLabel(id) {
    var l = M.LOCALES.filter(function (x) { return x.id === id; })[0];
    return l ? l.label : id;
  }
  function locName(id) { return id === "en-US" ? "English (United States)" : locLabel(id); }
  function val(e, id, loc) { var m = e.fields[id], v = m ? m[loc] : null; return v == null ? "" : v; }
  function dval(u, e, def, loc) {
    var d = u.draft[e.id + "|" + loc + "|" + def.id];
    return d ? d.v : val(e, def.id, loc);
  }
  function typeLabel(e) { return TYPES[e.type] ? TYPES[e.type].label : e.type; }
  function statusOf(e) {
    switch (e.status) {
      case "inReview": return { c: "review", l: "Needs review" };
      case "approved": return { c: "ready", l: "Ready to publish" };
      case "scheduled": return { c: "scheduled", l: "Scheduled" };
      case "published": return store.isDirty(e) ? { c: "changed", l: "Changed" } : { c: "published", l: "Published" };
      default: return e.published ? { c: "changed", l: "Changed" } : { c: "draft", l: "Draft" };
    }
  }
  function badge(e) { var s = statusOf(e); return '<span class="ctf-badge b-' + s.c + '">' + esc(s.l) + "</span>"; }
  function ago(ts) {
    var d = Math.max(0, store.now() - ts), m = Math.floor(d / 60000);
    if (m < 1) return "just now";
    if (m < 60) return m + (m === 1 ? " minute ago" : " minutes ago");
    var h = Math.floor(m / 60);
    if (h < 24) return h + (h === 1 ? " hour ago" : " hours ago");
    var dd = Math.floor(h / 24);
    return dd + (dd === 1 ? " day ago" : " days ago");
  }
  function fmtDate(ts) {
    var d = new Date(ts), n = new Date(store.now());
    var t = d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
    if (d.toDateString() === n.toDateString()) return "Today at " + t;
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) + " at " + t;
  }
  function titleOf(e) { return store.titleOf(e) || e.id; }
  function summaryOf(e) {
    var def = (TYPES[e.type] ? TYPES[e.type].fields : []).filter(function (f) { return f.kind === "text" || f.kind === "textarea"; });
    for (var i = 0; i < def.length; i++) {
      if (def[i].id === "name" || def[i].id === "slug" || def[i].id === "sku") continue;
      var v = val(e, def[i].id, DEF);
      if (v && typeof v === "string") return v.length > 90 ? v.slice(0, 88) + "…" : v;
    }
    return "";
  }
  function productFor(sku) {
    var ps = CX.state.products || [];
    for (var i = 0; i < ps.length; i++) if (ps[i].sku === sku) return ps[i];
    return null;
  }
  // Number of entries whose ref/refs fields point at `id` (the "links" chip).
  function linkCount(id) {
    var n = 0;
    store.listEntries().forEach(function (o) {
      (TYPES[o.type] ? TYPES[o.type].fields : []).forEach(function (d) {
        if (d.kind !== "ref" && d.kind !== "refs") return;
        var raw = o.fields[d.id] && o.fields[d.id][DEF], list = Array.isArray(raw) ? raw : (raw ? [raw] : []);
        if (list.indexOf(id) >= 0) n++;
      });
    });
    return n;
  }
  function linkChip(id) {
    var n = linkCount(id);
    return '<span class="ctf-linkchip" title="Entries that link to this entry" aria-label="' + n + (n === 1 ? " entry links" : " entries link") + ' here">' + ico("link") + " " + n + "</span>";
  }
  function brandName() {
    var s = store.getEntry("settings");
    return (s && val(s, "brand", DEF)) || "Storefront";
  }
  function flashStyle(u, id) {
    if (u.flash !== id) return "";
    var el = Date.now() - u.flashAt;
    if (el > 2200) return "";
    return ' is-flash" style="animation-delay:-' + el + 'ms';
  }

  // ── drafts / saving ──
  function hasDraft(u) { return Object.keys(u.draft).length > 0; }
  function flushSave() {
    var u = UI(); clearTimeout(u.saveT);
    var keys = Object.keys(u.draft);
    if (!keys.length) return false;
    var by = {};
    keys.forEach(function (k) {
      var d = u.draft[k], e = store.getEntry(d.id);
      if (!e) return;
      if (String(val(e, d.field, d.loc)) === String(d.v)) return;
      var f = by[d.id] || (by[d.id] = {});
      var m = f[d.field] || (f[d.field] = {});
      m[d.loc] = d.v;
    });
    u.draft = {};
    var ids = Object.keys(by);
    ids.forEach(function (id) { try { A.save(id, by[id]); } catch (err) { CX.fail(err); } });
    if (!ids.length) render();
    return ids.length > 0;
  }
  function setSaveState(u) {
    var dirty = hasDraft(u);
    Array.prototype.forEach.call(root.querySelectorAll("[data-savestate]"), function (el) {
      el.textContent = dirty ? "Unsaved changes…" : el.getAttribute("data-saved");
    });
    Array.prototype.forEach.call(root.querySelectorAll("[data-savebtn]"), function (el) { el.hidden = !dirty; });
  }

  // ════════ field editors ════════
  function menuHtml(items) {
    return '<div class="ctf-menu" role="menu">' + items.map(function (i) {
      return '<button type="button" role="menuitem" class="ctf-menu-i' + (i.cls ? " " + i.cls : "") + '" data-act="' + i.act + '" data-arg="' + esc(i.arg || "") + '">' + esc(i.label) + "</button>";
    }).join("") + "</div>";
  }
  function thumbHtml(url) {
    return url ? '<img class="ctf-thumbimg" src="' + esc(url) + '" alt="" loading="lazy">' : "";
  }
  function refCard(u, e, def, id, i, n) {
    var t = store.getEntry(id);
    if (!t) return '<div class="ctf-ref is-missing"><div class="ctf-ref-head"><span class="ctf-ref-type">Missing entry</span></div><div class="ctf-ref-body"><span class="ctf-ref-title">' + esc(id) + "</span></div></div>";
    var isList = def.kind === "refs", isMedia = t.type === "ImageAsset";
    var mkey = "ref:" + def.id + ":" + i, open = u.menu === mkey, items = [{ act: "refop", arg: "edit|" + def.id + "|" + i, label: "Edit" }];
    if (isList && i > 0) items.push({ act: "refop", arg: "up|" + def.id + "|" + i, label: "Move up" });
    if (isList && i < n - 1) items.push({ act: "refop", arg: "down|" + def.id + "|" + i, label: "Move down" });
    items.push({ act: "refop", arg: "remove|" + def.id + "|" + i, label: isList ? "Remove" : "Remove reference", cls: "is-danger" });
    var typeName = isMedia ? "Image with Focal Point" : (t.type === "ProductRef" ? "Product" : typeLabel(t));
    var title = isMedia ? (String(val(t, "title", DEF)) || titleOf(t)) : titleOf(t), sub = "", thumb = "";
    if (isMedia) {
      var alt = String(val(t, "alt", DEF));
      sub = alt ? '<span class="ctf-ref-alt">Alt text: ' + esc(alt) + "</span>" : "";
      thumb = thumbHtml(String(val(t, "url", DEF)));
    } else if (t.type === "ProductRef") {
      var pr = productFor(String(val(t, "sku", DEF)));
      thumb = thumbHtml(pr && pr.image);
    }
    var rmBtn = isList ? "" : '<button type="button" class="ctf-btn is-sm is-danger" data-act="refop" data-arg="remove|' + def.id + "|" + i + '">Remove</button>';
    var moveBtns = rmBtn + (isList ? '<button type="button" class="ctf-iconbtn ctf-mv" aria-label="Move ' + esc(title) + ' up"' + (i > 0 ? ' data-act="refop" data-arg="up|' + def.id + "|" + i + '"' : " disabled") + ">↑</button>" +
      '<button type="button" class="ctf-iconbtn ctf-mv" aria-label="Move ' + esc(title) + ' down"' + (i < n - 1 ? ' data-act="refop" data-arg="down|' + def.id + "|" + i + '"' : " disabled") + ">↓</button>" : "");
    return '<div class="ctf-ref' + (isMedia ? " is-media" : "") + flashStyle(u, id) + '" data-menu-root' + (isList ? ' draggable="true" data-dref="' + def.id + "|" + i + '"' : "") + ">" +
      (isList ? '<span class="ctf-ref-drag" title="Drag to reorder" aria-hidden="true">' + ico("drag") + "</span>" : "") +
      '<div class="ctf-ref-head"><span class="ctf-ref-type">' + ico(TYPE_ICON[t.type] || "doc") + esc(typeName) + "</span>" + badge(t) + moveBtns +
      '<button type="button" class="ctf-iconbtn" aria-label="Actions for ' + esc(title) + '" aria-haspopup="menu" aria-expanded="' + open + '" data-act="menu" data-arg="' + mkey + '">' + ico("more") + "</button></div>" +
      '<div class="ctf-ref-body"><span class="ctf-ref-txt"><button type="button" class="ctf-ref-title" data-act="openref" data-arg="' + esc(id) + '">' + esc(title) + "</button>" + sub + "</span>" +
      (thumb ? '<span class="ctf-ref-thumb">' + thumb + "</span>" : "") + "</div>" +
      (open ? menuHtml(items) : "") + "</div>";
  }
  function refField(u, e, def, labelHtml) {
    var raw = e.fields[def.id] && e.fields[def.id][DEF], list, isList = def.kind === "refs";
    if (def.kind === "ref") list = raw ? [raw] : []; else list = Array.isArray(raw) ? raw : [];
    var cards = list.map(function (id, i) { return refCard(u, e, def, id, i, list.length); }).join("");
    var mkey = "add:" + def.id, open = u.menu === mkey, add = "";
    if (!(def.kind === "ref" && list.length)) {
      var allowed = (def.refTypes || []).filter(function (t) { return TYPES[t]; });
      var mi = [{ act: "modal", arg: def.id, label: "Add existing entry" }];
      if (allowed.length === 1) mi.push({ act: "addnew", arg: def.id + "|" + allowed[0], label: allowed[0] === "HeroBanner" ? "Add new banner" : "Add new entry" });
      else allowed.forEach(function (t) { mi.push({ act: "addnew", arg: def.id + "|" + t, label: "Add new " + TYPES[t].label.toLowerCase() }); });
      add = '<div class="ctf-add is-empty" data-menu-root><button type="button" class="ctf-btn" aria-haspopup="menu" aria-expanded="' + open + '" data-act="menu" data-arg="' + mkey + '">' + ico("plus") + " Add content " + ico("caret") + "</button>" +
        (open ? menuHtml(mi) : "") + "</div>";
    }
    if (def.kind === "ref" && list.length && (def.refTypes || []).indexOf("HeroBanner") >= 0) {
      add = '<div class="ctf-add is-empty"><button type="button" class="ctf-btn is-primary" data-act="addnew" data-arg="' + def.id + '|HeroBanner">' + ico("sparkle") + " Replace hero with a new banner</button></div>";
    }
    var inner = (isList ? '<div class="ctf-group-l">Items</div>' : "") + '<div class="ctf-refs">' + cards + "</div>" + add;
    return '<div class="ctf-field"><div class="ctf-fl">' + labelHtml + "</div>" + (isList ? '<div class="ctf-group">' + inner + "</div>" : inner) + "</div>";
  }
  function posLabel(o) { return o.split("-").map(function (w) { return w.charAt(0).toUpperCase() + w.slice(1); }).join(" "); }
  function fieldHtml(u, e, def, first) {
    var loc = CX.state.locale, nonDef = loc !== DEF;
    var label = '<span class="ctf-flabel">' + esc(def.label) + "</span>" + ((def.required != null ? def.required : (first || def.id === "slug")) ? ' <span class="ctf-req">(required)</span>' : "") +
      (def.localized ? ' <span class="ctf-loc"><span class="ctf-sep">|</span> ' + esc(locName(loc)) + "</span>" : "");
    if (def.kind === "ref" || def.kind === "refs") return refField(u, e, def, label);
    if (def.kind === "binding") return bindingHtml(e, def, label);
    var editLoc = def.localized ? loc : DEF, dis = nonDef && !def.localized;
    var v = dval(u, e, def, editLoc), fid = "ctf-f-" + def.id, key = e.id + "|" + editLoc + "|" + def.id;
    var attrs = ' id="' + fid + '" data-fk="' + fid + '" data-field="' + esc(def.id) + '" data-eid="' + esc(e.id) + '" data-loc="' + esc(editLoc) + '"' + (dis ? " disabled" : "");
    var ctl, meta = "";
    if (def.kind === "grid") {
      var gv = String(v), dattrs = ' data-field="' + esc(def.id) + '" data-eid="' + esc(e.id) + '" data-loc="' + esc(editLoc) + '"' + (dis ? " disabled" : "");
      ctl = '<div class="ctf-grid3" role="radiogroup" aria-labelledby="' + fid + '-l">' + (def.options || []).map(function (o) {
        return '<label class="ctf-gcell' + (o === gv ? " is-on" : "") + '" title="' + esc(posLabel(o)) + '"><input type="radio" class="ctf-gradio" name="' + fid + '" value="' + esc(o) + '" aria-label="' + esc(posLabel(o)) + '" data-fk="' + fid + "-" + esc(o) + '"' + dattrs + (o === gv ? " checked" : "") + '><span class="ctf-gdot" aria-hidden="true"></span></label>';
      }).join("") + "</div>";
      label = label.replace('<span class="ctf-flabel">', '<span class="ctf-flabel" id="' + fid + '-l">');
      return '<div class="ctf-field"><div class="ctf-fl">' + label + "</div>" + ctl + '<div class="ctf-help">' + esc("Determine where within the banner the content (headline, body, CTAs etc.) will display. Note the content position is managed independently from media.") + "</div>" +
        (dis ? '<div class="ctf-help">This field is not localized — edit it in ' + esc(DEF) + ".</div>" : "") + "</div>";
    }
    if (def.kind === "select") {
      ctl = '<select class="ctf-input"' + attrs + ">" + (def.options || []).map(function (o) { return '<option value="' + esc(o) + '"' + (o === v ? " selected" : "") + ">" + esc(o) + "</option>"; }).join("") + "</select>";
    } else if (def.kind === "textarea") {
      ctl = '<textarea class="ctf-input" rows="4"' + attrs + ">" + esc(v) + "</textarea>";
      meta = '<div class="ctf-fmeta"><span data-count="' + esc(key) + '">' + String(v).length + ' characters</span><span>Maximum 5000 characters</span></div>';
    } else {
      var inp = '<input class="ctf-input" type="text"' + attrs + ' value="' + esc(v) + '" autocomplete="off">';
      ctl = def.id === "slug" ? '<div class="ctf-inwrap">' + ico("link") + inp + "</div>" : inp;
      meta = '<div class="ctf-fmeta"><span data-count="' + esc(key) + '">' + String(v).length + ' characters</span><span>Maximum 256 characters</span></div>';
    }
    var extra = "";
    if (def.kind === "select") extra = '<div class="ctf-help">' + esc(def.help || "Choose a " + def.label.toLowerCase() + " for this entry.") + "</div>";
    if (def.id === "slug") extra = '<div class="ctf-help">The URL path for this page, e.g. company/about-us. Do NOT include a leading or trailing /.</div>';
    if (def.localized && nonDef && !String(val(e, def.id, loc)) && !(u.draft[key] && u.draft[key].v)) {
      var fb = String(val(e, def.id, DEF));
      extra += '<div class="ctf-fallback">' + ico("check") + " Falls back to " + DEF + (fb ? ": “" + esc(fb.length > 110 ? fb.slice(0, 108) + "…" : fb) + "”" : "") + "</div>";
    }
    if (dis) extra += '<div class="ctf-help">This field is not localized — edit it in ' + esc(DEF) + ".</div>";
    return '<div class="ctf-field"><label class="ctf-fl" for="' + fid + '">' + label + "</label>" + ctl + meta + extra + "</div>";
  }
  // ── App framework: Salesforce Commerce Cloud connector (simulated) ──
  // The SKU is the only thing Contentful stores. Price and inventory are looked
  // up from the (simulated) external system every render and are read-only.
  var SFCC = "Salesforce Commerce Cloud";
  function stockFor(sku) {
    var h = 0, i;
    for (i = 0; i < sku.length; i++) h = (h * 31 + sku.charCodeAt(i)) % 9973;
    return 6 + (h % 55);
  }
  function bindingHtml(e, def, label) {
    var sku = String(val(e, "sku", DEF)), p = sku ? productFor(sku) : null, src = String(val(e, "commerceSource", DEF)) || SFCC;
    var head = '<div class="ctf-bind-h">' + ico("apps") + "<span>" + esc(src) + '</span><span class="ctf-badge b-published">App connected (simulated)</span></div>';
    var body;
    if (!sku) {
      body = '<p class="ctf-help">No SKU bound. Pick a product from the commerce catalog; price and inventory stay in ' + esc(SFCC) + ".</p>" +
        '<button type="button" class="ctf-btn is-primary" data-act="skubind">' + ico("link") + " Bind SKU</button>";
    } else {
      body = '<dl class="ctf-bind-dl"><div><dt>SKU</dt><dd><code>' + esc(sku) + '</code> <span class="ctf-badge b-changed">Stored in Contentful</span></dd></div>' +
        (p ? '<div><dt>Product</dt><dd>' + esc(p.name) + "</dd></div><div><dt>Price</dt><dd>$" + esc(Number(p.price).toFixed(2)) + ' <span class="ctf-badge b-draft">External, read-only</span></dd></div>' +
          "<div><dt>Inventory</dt><dd>" + stockFor(sku) + ' in stock <span class="ctf-badge b-draft">External, read-only</span></dd></div>'
          : '<div><dt>Product</dt><dd>Not found in ' + esc(SFCC) + "</dd></div>") + "</dl>" +
        '<p class="ctf-help">Price and inventory are read from ' + esc(SFCC) + " at render time and are never stored in Contentful.</p>" +
        '<div class="ctf-bind-btns"><button type="button" class="ctf-btn" data-act="skubind">Change SKU</button><button type="button" class="ctf-btn" data-act="skuunbind">Unbind</button></div>';
    }
    return '<div class="ctf-field"><div class="ctf-fl">' + label + '</div><div class="ctf-bind">' + head + body + "</div></div>";
  }
  function presentationHtml(u, e, defs) {
    var open = u.presOpen !== false;
    return '<section class="ctf-pres' + (open ? " is-open" : "") + '"><button type="button" class="ctf-pres-h" data-act="pres" aria-expanded="' + open + '" aria-controls="ctf-pres-body">' +
      ico("folder") + "<span>Presentation</span>" + ico("caret", "ctf-pres-chev") + '</button><div class="ctf-pres-body" id="ctf-pres-body"' + (open ? "" : " hidden") + ">" +
      defs.map(function (d) { return fieldHtml(u, e, d, false); }).join("") + "</div></section>";
  }
  // Fields with group === "presentation" render together in ONE collapsible card, at the position of the first one.
  function fieldsHtml(u, e) {
    var defs = TYPES[e.type].fields, out = "", pres = defs.filter(function (d) { return d.group === "presentation"; }), done = false;
    defs.forEach(function (def, i) {
      if (def.group === "presentation") { if (!done) { done = true; out += presentationHtml(u, e, pres); } return; }
      if (def.kind === "hidden") return;
      out += fieldHtml(u, e, def, i === 0);
    });
    return out;
  }

  // ════════ live storefront pane ════════
  // A real second instance of the default storefront (same-origin iframe). It
  // lives OUTSIDE root (render() rewrites root.innerHTML, and moving an iframe
  // reloads it) and is positioned over the .ctf-slot placeholder each render.
  // Unsaved field edits are overlaid onto the resolved preview, so typing in a
  // field updates the storefront before anything is saved.
  var pane = document.getElementById("pane-contentful"), pv = null, pvReady = false;
  function ensurePane() {
    if (pv) return pv;
    pane.style.position = "relative";
    pv = document.createElement("iframe");
    pv.className = "ctf-pvframe"; pv.title = "Live storefront preview"; pv.hidden = true;
    pv.src = CX.storefrontSrc();   // app mode: a sibling storefront page (cross-origin on file://; driven by postMessage)
    pane.appendChild(pv);
    var t0 = Date.now();
    (function poll() {
      if (CX.frameIsReady(pv) && CX.state.ready) { pvReady = true; pushLive(); return; }
      if (Date.now() - t0 < 20000) setTimeout(poll, 200);
    })();
    if (window.ResizeObserver) new ResizeObserver(syncPane).observe(pane);
    window.addEventListener("resize", syncPane);
    return pv;
  }
  function livePreview(u) {
    var loc = CX.state.locale, p = store.getPreview({ mode: "preview", locale: loc }), by = {};
    // Every resolved entry, by id, so an unsaved draft can overlay ANY of them
    // (hero + its media, promo, nav items, collections and their products).
    function add(x) { if (x && x.id) (by[x.id] = by[x.id] || []).push(x); }
    add(p.hero); if (p.hero) add(p.hero.media); add(p.promo); add(p.settings);
    (p.nav || []).forEach(add);
    (p.collections || []).forEach(function (c) { add(c); (c.refs || []).forEach(add); });
    Object.keys(u.draft).forEach(function (k) {
      var d = u.draft[k], list = by[d.id], ent = store.getEntry(d.id);
      if (!list || !ent) return;
      var def = (TYPES[ent.type] ? TYPES[ent.type].fields : []).filter(function (f) { return f.id === d.field; })[0];
      var fb = (p.fallbacks[d.id] || []).indexOf(d.field) >= 0;
      if (d.loc === loc || (d.loc === DEF && (fb || !(def && def.localized)))) list.forEach(function (t) { t[d.field] = d.v; });
    });
    return p;
  }
  // The web channel needs a storefront page to load; without one (single-app export with no storefront) fall back to the App channel render.
  function webOn(u) { return u.channel === "web" && !!CX.storefrontSrc(); }
  function pushLive() {
    var u = UI();
    if (u.split && !webOn(u)) {
      var st = root.querySelector(".ctf-stage");
      if (st) st.innerHTML = stageInner(u);
      return;
    }
    if (!pv || !pvReady || pv.hidden) return;
    CX.patchFrame(pv, livePreview(u), { inspect: true, hideChat: true });
  }
  function syncPane() {
    var slot = root.querySelector(".ctf-slot");
    if (!pv) return;
    var r = slot && !(UI().modal) ? slot.getBoundingClientRect() : null, pr = pane.getBoundingClientRect();
    if (!r || !r.width || !pr.width) { pv.hidden = true; return; }
    pv.style.left = (r.left - pr.left) + "px"; pv.style.top = (r.top - pr.top) + "px";
    pv.style.width = r.width + "px"; pv.style.height = r.height + "px";
    var was = pv.hidden; pv.hidden = false;
    if (was) pushLive();
  }

  // ════════ App / Kiosk channel previews ════════
  // Same resolved content as the Web iframe (drafts + unsaved edits overlaid), laid
  // out as simple fluid mock UIs. No extra iframes.
  function chImg(url, alt, cls) { return url ? '<img class="' + cls + '" src="' + esc(url) + '" alt="' + esc(alt || "") + '" loading="lazy">' : ""; }
  function chHero(h) {
    if (!h) return '<div class="ctf-ch-nohero">No hero banner linked to the landing page</div>';
    var mp = h.mediaPosition || "Full", theme = h.theme || "Primary";
    var m = h.media && h.media.url ? chImg(h.media.url, h.media.alt, "ctf-ch-img") : "";
    return '<section class="ctf-ch-hero" data-mp="' + esc(mp) + '" data-theme="' + esc(theme) + '" data-size="' + esc(h.size || "Large") + '" aria-label="Hero banner">' +
      '<div class="ctf-ch-media">' + m + '</div><div class="ctf-ch-copy" data-pos="' + esc(h.contentPosition || "center") + '"><div class="ctf-ch-copyin">' +
      "<h3>" + esc(h.heading || "") + "</h3>" + (h.body ? "<p>" + esc(h.body) + "</p>" : "") +
      '<span class="ctf-ch-btns">' + (h.ctaLabel ? '<span class="ctf-ch-cta">' + esc(h.ctaLabel) + "</span>" : "") + (h.secondaryCtaLabel ? '<span class="ctf-ch-cta is-alt">' + esc(h.secondaryCtaLabel) + "</span>" : "") + "</span></div></div></section>";
  }
  function chTiles(coll, kiosk) {
    var refs = coll ? (coll.refs || []) : [];
    if (!refs.length) return '<p class="ctf-sub">No products in this collection.</p>';
    return '<div class="ctf-ch-grid' + (kiosk ? " is-kiosk" : "") + '">' + refs.map(function (r) {
      var p = r.sku ? productFor(r.sku) : null, name = r.title || (p && p.name) || r._label || "Product";
      var price = p ? "$" + Number(p.price).toFixed(2) : "Price from commerce";
      return '<article class="ctf-ch-tile"><div class="ctf-ch-tileimg">' + (p && p.image ? chImg(p.image, name, "ctf-ch-img") : "<span>" + esc(name.charAt(0).toUpperCase()) + "</span>") + "</div>" +
        (r.badge ? '<span class="ctf-ch-badge">' + esc(r.badge) + "</span>" : "") + '<h4>' + esc(name) + "</h4><p>" + esc(price) + "</p></article>";
    }).join("") + "</div>";
  }
  function stageInner(u) {
    var p = livePreview(u), brand = brandName(), nav = p.nav || [], coll = (p.collections || [])[0];
    var promo = p.promo && p.promo.message ? '<div class="ctf-ch-promo">' + esc(p.promo.message) + "</div>" : "";
    var navs = nav.map(function (n) { return "<span>" + esc(n.label || "") + "</span>"; }).join("");
    var colHtml = coll ? '<h4 class="ctf-ch-h">' + esc(coll.title || "") + "</h4>" : "";
    if (u.channel === "kiosk") {
      return '<div class="ctf-ch ctf-kiosk" role="img" aria-label="In-store kiosk preview"><div class="ctf-kiosk-top"><b>' + esc(brand) + "</b><span>Touch to start</span></div>" + promo +
        '<div class="ctf-ch-scroll">' + chHero(p.hero) + colHtml + chTiles(coll, true) + '</div><nav class="ctf-kiosk-nav">' + navs + "</nav></div>";
    }
    return '<div class="ctf-ch ctf-phone" role="img" aria-label="Mobile app preview"><div class="ctf-phone-bar"><span>9:41</span><b>' + esc(brand) + "</b><span>●●●</span></div>" + promo +
      '<div class="ctf-ch-scroll">' + chHero(p.hero) + colHtml + chTiles(coll, false) + '</div><nav class="ctf-phone-nav">' + navs + "</nav></div>";
  }

  function navHtml(u) {
    var mk = function (label, icon, act, arg, active, extra) {
      return '<button type="button" class="ctf-navbtn' + (active ? " is-active" : "") + '" data-act="' + act + '" data-arg="' + esc(arg) + '"' + (active ? ' aria-current="page"' : "") + ">" + ico(icon) + "<span>" + esc(label) + "</span>" + (extra || "") + "</button>";
    };
    var editing = !!CX.state.selected, onContent = u.view === "content" || editing;
    return '<header class="ctf-nav"><button type="button" class="ctf-logo" data-act="nav" data-arg="content" aria-label="Contentful home">' + logo() + "</button>" +
      '<nav class="ctf-navlinks" aria-label="Main">' +
      mk("Content model", "model", "stub", "Content model", false) +
      mk("Content", "doc", "nav", "content", onContent && !(u.view === "releases" && !editing)) +
      mk("Releases", "rocket", "nav", "releases", u.view === "releases" && !editing) +
      mk("Experiences", "brush", "stub", "Experiences", false) +
      mk("Optimization", "graph", "stub", "Optimization", false) +
      mk("Media", "image", "stub", "Media", false) +
      mk("AI & Automations", "bolt", "nav", "agents", u.view === "agents" && !editing) +
      mk("Apps", "apps", "stub", "Apps", false, ico("caret", "ctf-dim")) + "</nav>" +
      '<div class="ctf-navright">' +
      (CX.sync && CX.sync.active ? '<button type="button" class="ctf-btn is-sm" data-act="resetdemo" title="Discard saved edits and restore the original demo content in every open tab">' + ico("refresh") + " Reset demo content</button>" : "") +
      '<button type="button" class="ctf-btn is-sm' + (u.guide ? " is-primary" : "") + '" data-act="guide" aria-pressed="' + !!u.guide + '">' + ico("pointer") + " Demo script</button>" +
      (pendingIds().length ? '<button type="button" class="ctf-btn is-sm is-primary" data-act="publishall">' + ico("rocket") + " Publish all (" + pendingIds().length + ")</button>" : "") +
      '<span class="ctf-env" title="Mock environment">' + esc(brandName()) + ' <span class="ctf-env-sep">&gt;</span> main ' + ico("rocket") + "</span>" +
      '<button type="button" class="ctf-iconbtn" aria-label="Search" data-act="stub" data-arg="Search">' + ico("search") + "</button>" +
      '<button type="button" class="ctf-iconbtn" aria-label="Help" data-act="stub" data-arg="Help">' + ico("help") + "</button>" +
      '<button type="button" class="ctf-iconbtn" aria-label="Settings" data-act="stub" data-arg="Settings">' + ico("gear") + "</button>" +
      '<span class="ctf-avatar" role="img" aria-label="Demo user">DM</span>' +
      '<div class="ctf-add is-right" data-menu-root><button type="button" class="ctf-agents" aria-haspopup="menu" aria-expanded="' + (u.menu === "agents") + '" data-act="menu" data-arg="agents">' + ico("sparkle") + " Agents " + ico("caret", "ctf-dim") + "</button>" +
      (u.menu === "agents" ? agentsMenuHtml() : "") + "</div></div></header>";
  }

  // ════════ agents (mock) ════════
  // Agents act with their own actor name, so every draft they make is
  // attributed in the activity log. Nothing here calls a model: content and
  // images were created at site-creation time; agents only draft from them.
  function layerData() { return (CX.layers && CX.layers.content && CX.layers.content.data) || {}; }
  function nextRec() {
    var r = CX.report && CX.report();
    var recs = (r && r.recommendations) || [];
    for (var i = 0; i < recs.length; i++) {
      var id = CX.recEntryId ? CX.recEntryId(recs[i]) : "";
      if (!CX.state.sent[recs[i].id] && (recs[i].newEntry || store.getEntry(id))) return recs[i];
    }
    return null;
  }
  function agentList() {
    var d = layerData(), bot = (d.slack && d.slack.botName) || "ContentfulBot", ni = d.newItem || {}, list = [];
    list.push({ id: "content", actor: bot, name: bot, desc: "Drafts a new product and adds it to the homepage collection.", cta: "Draft new item",
      run: function () { CX.actions.createDraftProduct({ name: ni.name || "New arrival", marketingCopy: ni.marketingCopy || "Just in: a new addition to the range.", badge: ni.badge || "New", collectionId: "collection", position: "start" }, bot); } });
    if (CX.has && CX.has("sendRec")) {
      var rec = nextRec();
      list.push({ id: "palmata", actor: "Palmata", name: "Palmata AEO agent", desc: "Turns AEO recommendations into draft content updates.",
        cta: rec ? "Draft: " + rec.title : "No recommendations left", off: !rec,
        run: function () { var r = nextRec(); if (r) CX.actions.sendRec(r.id, "Palmata"); } });
    }
    list.push({ id: "translate", actor: "Translate agent", name: "Translate agent", desc: "Fills missing " + tgtLocale().toUpperCase() + " values on the open entry (or the hero).", cta: "Translate → " + tgtLocale().toUpperCase(),
      run: function () { var id = CX.state.selected || "hero"; return Promise.resolve(CX.actions.translate(id, tgtLocale(), "Translate agent")).catch(CX.fail); } });
    return list;
  }
  function agentEvents(a, n) {
    return store.timeline().filter(function (ev) { return ev.actor === a.actor; }).slice(0, n);
  }
  function agentsMenuHtml() {
    return '<div class="ctf-menu ctf-agentmenu" role="menu">' + agentList().map(function (a) {
      return '<button type="button" role="menuitem" class="ctf-menu-i" data-act="agentrun" data-arg="' + esc(a.id) + '"' + (a.off ? " disabled" : "") + '><b>' + esc(a.name) + '</b><span class="ctf-sub">' + esc(a.cta) + "</span></button>";
    }).join("") + '<button type="button" role="menuitem" class="ctf-menu-i" data-act="nav" data-arg="agents">View all agents &amp; activity</button></div>';
  }
  function agentsHtml() {
    var cards = agentList().map(function (a) {
      var ev = agentEvents(a, 3);
      return '<article class="ctf-agent"><header><span class="ctf-avatar" aria-hidden="true">' + esc(a.name.charAt(0)) + "</span><div><h3>" + esc(a.name) + '</h3><p class="ctf-sub">' + esc(a.desc) + "</p></div></header>" +
        (ev.length ? '<ul class="ctf-log">' + ev.map(function (x) { return "<li><div>" + esc(x.text) + "</div></li>"; }).join("") + "</ul>" : '<p class="ctf-sub">No activity yet.</p>') +
        '<footer><button type="button" class="ctf-btn is-primary is-sm" data-act="agentrun" data-arg="' + esc(a.id) + '"' + (a.off ? " disabled" : "") + ">" + ico("sparkle") + " " + esc(a.cta) + "</button></footer></article>";
    }).join("");
    return '<div class="ctf-rels" data-scroll="agents"><div class="ctf-rels-in"><div class="ctf-lhead"><div><h1>AI &amp; Automations</h1><p class="ctf-sub">Agents work with your permissions. Everything they create is a draft, attributed to the agent. Simulated: no model is called.</p></div></div><div class="ctf-agents-grid">' + cards + "</div></div></div>";
  }

  // ════════ entries list ════════
  var STATUS_OPTS = [["", "All statuses"], ["draft", "Draft"], ["changed", "Changed"], ["published", "Published"], ["review", "Needs review"], ["ready", "Ready to publish"], ["scheduled", "Scheduled"]];
  function listHtml(u) {
    var all = store.listEntries(), counts = {};
    all.forEach(function (e) { counts[e.type] = (counts[e.type] || 0) + 1; });
    var q = u.q.toLowerCase();
    var rows = all.filter(function (e) {
      if (u.type && e.type !== u.type) return false;
      if (u.status && statusOf(e).c !== u.status) return false;
      if (q && (titleOf(e) + " " + typeLabel(e) + " " + e.id).toLowerCase().indexOf(q) < 0) return false;
      return true;
    }).sort(function (a, b) { return b.updatedAt - a.updatedAt; });
    var side = '<aside class="ctf-lside" aria-label="Content types"><h2>Content</h2><button type="button" class="ctf-lt' + (u.type ? "" : " is-on") + '" data-act="type" data-arg="">All entries <span>' + all.length + "</span></button>" +
      '<h3>Content types</h3>' + Object.keys(TYPES).map(function (t) {
        return '<button type="button" class="ctf-lt' + (u.type === t ? " is-on" : "") + '" data-act="type" data-arg="' + t + '">' + ico(TYPE_ICON[t] || "doc") + esc(TYPES[t].label) + " <span>" + (counts[t] || 0) + "</span></button>";
      }).join("") + "</aside>";
    var addOpen = u.menu === "addentry";
    var head = '<div class="ctf-lhead"><div><h1>' + (u.type ? esc(TYPES[u.type].label) + " entries" : "All entries") + '</h1><p class="ctf-sub">' + rows.length + " of " + all.length + " entries</p></div>" +
      '<div class="ctf-add" data-menu-root><button type="button" class="ctf-btn is-primary" aria-haspopup="menu" aria-expanded="' + addOpen + '" data-act="menu" data-arg="addentry">' + ico("plus") + " Add entry " + ico("caret") + "</button>" +
      (addOpen ? menuHtml(Object.keys(TYPES).map(function (t) { return { act: "addentry", arg: t, label: TYPES[t].label }; })) : "") + "</div></div>";
    var tool = '<div class="ctf-tool"><div class="ctf-search">' + ico("search") + '<input type="search" data-fk="list-q" aria-label="Search entries" placeholder="Search for entries" value="' + esc(u.q) + '"></div>' +
      '<select class="ctf-select" data-sel="lstatus" data-fk="list-status" aria-label="Filter by status">' + STATUS_OPTS.map(function (o) { return '<option value="' + o[0] + '"' + (u.status === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select>" +
      '<select class="ctf-select" data-sel="ltype" data-fk="list-type" aria-label="Filter by content type"><option value="">All content types</option>' + Object.keys(TYPES).map(function (t) { return '<option value="' + t + '"' + (u.type === t ? " selected" : "") + ">" + esc(TYPES[t].label) + "</option>"; }).join("") + "</select></div>";
    var body = rows.length ? '<table class="ctf-table"><thead><tr><th scope="col">Name</th><th scope="col">Content type</th><th scope="col">Updated</th><th scope="col">Status</th></tr></thead><tbody>' +
      rows.map(function (e) {
        return '<tr class="ctf-row' + flashStyle(u, e.id) + '" data-act="open" data-arg="' + esc(e.id) + '"><td><button type="button" class="ctf-rowlink" data-act="open" data-arg="' + esc(e.id) + '">' + esc(titleOf(e)) + "</button></td>" +
          "<td>" + ico(TYPE_ICON[e.type] || "doc") + esc(typeLabel(e)) + "</td><td>" + esc(ago(e.updatedAt)) + "</td><td>" + badge(e) + "</td></tr>";
      }).join("") + "</tbody></table>" : '<div class="ctf-empty">No entries match these filters.</div>';
    return '<div class="ctf-list">' + side + '<section class="ctf-lmain" data-scroll="list">' + head + tool + body + "</section></div>";
  }

  // ════════ releases ════════
  function shortDate(ts) { return new Date(ts).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }); }
  function dateInput(ts) {
    var d = new Date(ts), z = function (n) { return (n < 10 ? "0" : "") + n; };
    return d.getFullYear() + "-" + z(d.getMonth() + 1) + "-" + z(d.getDate());
  }
  function releasesHtml(u) {
    var rels = store.listReleases(), tl = store.timeline().slice(0, 40), nowTs = store.now();
    var runnable = rels.filter(function (r) { return r.status !== "published" && r.entryIds.length; })[0];
    var nodes = rels.map(function (r) { return { r: r, at: new Date(r.date).getTime() }; });
    nodes.push({ now: true, at: nowTs });
    nodes.sort(function (a, b) { return a.at - b.at; });
    var items = nodes.map(function (n) {
      if (n.now) return '<li class="ctf-tl-i is-now"><span class="ctf-tl-dot" aria-hidden="true"></span><div class="ctf-tl-date">' + esc(shortDate(n.at)) + '</div><div class="ctf-tl-card is-now"><b>Demo clock: now</b><span class="ctf-sub">' + esc(fmtDate(n.at)) + "</span></div></li>";
      var r = n.r, done = r.status === "published";
      var ents = r.entryIds.length ? '<ul class="ctf-rel-ents">' + r.entryIds.map(function (id) {
        var e = store.getEntry(id);
        return e ? '<li><button type="button" class="ctf-link" data-act="open" data-arg="' + esc(id) + '">' + esc(titleOf(e)) + "</button><span>" + esc(typeLabel(e)) + "</span>" + badge(e) + "</li>" : "";
      }).join("") + "</ul>" : '<p class="ctf-sub">No entries yet. Add approved entries below.</p>';
      var btn = done ? '<span class="ctf-sub">Ran ' + esc(fmtDate(r.ranAt)) + "</span>" :
        (runnable && runnable.id === r.id ? '<button type="button" class="ctf-btn is-primary is-sm" data-act="runrel" data-arg="' + esc(r.id) + '">' + ico("rocket") + " Run now (demo clock)</button>" : '<span class="ctf-sub">' + (r.entryIds.length ? "Queued behind another release" : "Waiting for entries") + "</span>");
      return '<li class="ctf-tl-i' + (done ? " is-done" : "") + '"><span class="ctf-tl-dot" aria-hidden="true"></span><div class="ctf-tl-date">' + esc(shortDate(n.at)) + '</div><article class="ctf-tl-card"><header><h3>' + ico("rocket") + esc(r.name) + '</h3><span class="ctf-badge ' + (done ? "b-published" : "b-scheduled") + '">' + (done ? "Published" : "Scheduled") + "</span></header>" +
        '<p class="ctf-sub">' + r.entryIds.length + " entr" + (r.entryIds.length === 1 ? "y" : "ies") + "</p>" + ents + "<footer>" + btn + "</footer></article></li>";
    }).join("");
    var pool = store.listEntries().filter(function (e) { return e.status === "approved"; });
    var ready = pool.length ? '<ul class="ctf-rel-ents">' + pool.map(function (e) {
      return '<li><button type="button" class="ctf-link" data-act="open" data-arg="' + esc(e.id) + '">' + esc(titleOf(e)) + "</button><span>" + esc(typeLabel(e)) + '</span><span class="ctf-badge b-none">Not in release</span><button type="button" class="ctf-btn is-sm" data-act="addrel" data-arg="' + esc(e.id) + '">Add to release</button></li>';
    }).join("") + "</ul>" : '<p class="ctf-sub">No approved entries are waiting. Move an entry to <b>Ready to publish</b> first.</p>';
    var log = tl.length ? '<ul class="ctf-log">' + tl.map(function (ev) {
      return '<li><span class="ctf-avatar is-sm" aria-hidden="true">' + esc(String(ev.actor || "?").charAt(0).toUpperCase()) + '</span><div><div>' + esc(ev.text) + '</div><div class="ctf-sub">' + esc(ev.actor || "You") + " · " + esc(ago(ev.at)) + "</div></div></li>";
    }).join("") + "</ul>" : '<div class="ctf-empty">No activity yet.</div>';
    return '<div class="ctf-rels" data-scroll="releases"><div class="ctf-rels-in"><div class="ctf-lhead"><div><h1>Releases</h1><p class="ctf-sub">Timeline on the demo clock. Running a release fast-forwards the clock to its date and publishes its entries.</p></div>' +
      '<button type="button" class="ctf-btn is-primary" data-act="newrel">' + ico("plus") + " Create release</button></div>" +
      '<section class="ctf-tl-wrap" aria-label="Release timeline"><ol class="ctf-tl">' + items + "</ol></section>" +
      '<div class="ctf-rels-cols"><section class="ctf-activity" aria-label="Ready to schedule"><h2>Ready to schedule</h2>' + ready + '</section><section class="ctf-activity" aria-label="Activity log"><h2>Activity log</h2>' + log + "</section></div></div></div>";
  }

  // ════════ entry editor ════════
  function publishBtn(e, compact) {
    var lbl = !e.published ? "Publish" : (store.isDirty(e) ? "Publish changes" : "Published");
    var mk = compact ? "publish-c" : "publish", open = UI().menu === mk;
    return '<div class="ctf-pub' + (compact ? " is-compact" : "") + '" data-menu-root><button type="button" class="ctf-pubmain" data-act="publish"' + (lbl === "Published" ? " disabled" : "") + ">" + esc(compact ? "Publish" : lbl) + "</button>" +
      '<button type="button" class="ctf-pubcaret" aria-label="More publish options" aria-haspopup="menu" aria-expanded="' + open + '" data-act="menu" data-arg="' + mk + '">' + ico("caret") + "</button>" +
      (open ? menuHtml([{ act: "publish", label: lbl === "Published" ? "Publish changes" : lbl }, { act: "addrel", label: "Add to release" }]) : "") + "</div>";
  }
  // Sub-header shown when drilled into a referenced entry: back arrow, title, link-count chip.
  function subHead(u, e) {
    if (!u.stack.length) return "";
    return '<div class="ctf-subhead"><button type="button" class="ctf-iconbtn" aria-label="Back to previous entry" data-act="back">' + ico("back") + '</button><span class="ctf-subtitle">' + esc(titleOf(e)) + "</span>" + linkChip(e.id) + "</div>";
  }
  function entryMenu(u, e) {
    var open = u.menu === "entry";
    return '<div class="ctf-add is-right" data-menu-root><button type="button" class="ctf-iconbtn" aria-label="Entry menu" aria-haspopup="menu" aria-expanded="' + open + '" data-act="menu" data-arg="entry">' + ico("more") + "</button>" +
      (open ? menuHtml([{ act: "tab", arg: "refs", label: "View references" }, { act: "tab", arg: "json", label: "View JSON" }, { act: "stub", arg: "Duplicate", label: "Duplicate" }]) : "") + "</div>";
  }

  function sideHtml(u, e) {
    var tabs = [["general", "General"], ["comments", "0 comments"], ["ai", "AI"], ["info", "Info"]];
    var head = '<div class="ctf-stabs" role="tablist">' + tabs.map(function (t) {
      return '<button type="button" role="tab" aria-selected="' + (u.side === t[0]) + '" class="ctf-stab' + (u.side === t[0] ? " is-on" : "") + '" data-act="side" data-arg="' + t[0] + '">' + t[1] + "</button>";
    }).join("") + "</div>";
    var tgt = CX.state.locale !== DEF ? CX.state.locale : tgtLocale(), body = "";
    if (u.side === "comments") body = '<div class="ctf-sec"><p class="ctf-sub">No comments yet. Comments are not part of this mock.</p></div>';
    else if (u.side === "ai") body = '<div class="ctf-sec"><h4 class="ctf-sh">AI actions</h4><button type="button" class="ctf-btn is-block" data-act="translate">' + ico("sparkle") + " Translate with AI → " + esc(tgt) + '</button><p class="ctf-sub">Mock AI action: fills only the missing ' + esc(tgt) + " values of localized fields from a fixture dictionary. The result lands as a draft.</p></div>";
    else if (u.side === "info") body = '<div class="ctf-sec"><h4 class="ctf-sh">Entry information</h4><dl class="ctf-info"><dt>Entry ID</dt><dd>' + esc(e.id) + "</dd><dt>Content type</dt><dd>" + esc(typeLabel(e)) + "</dd><dt>Status</dt><dd>" + esc(statusOf(e).l) + "</dd><dt>Version</dt><dd>" + (e.published ? "v" + e.published.version : "Not published") + "</dd><dt>Updated</dt><dd>" + esc(fmtDate(e.updatedAt)) + "</dd><dt>Release</dt><dd>" + (e.releaseId ? esc((store.listReleases().filter(function (r) { return r.id === e.releaseId; })[0] || { name: e.releaseId }).name) : "None") + "</dd></dl></div>";
    else {
      var wi = { draft: 0, inReview: 1, approved: 2, scheduled: 2 }[e.status], steps = ["In Progress", "Needs Review", "Ready to Publish"];
      var wf = '<div class="ctf-sec"><h4 class="ctf-sh">Workflows</h4><div class="ctf-wfname">' + ico("flow") + " Content Approval</div>" +
        '<ol class="ctf-steps" aria-label="Workflow steps">' + steps.map(function (s, i) {
          return '<li class="s' + i + (wi === i ? " is-active" : "") + (wi != null && wi > i ? " is-done" : "") + '"' + (wi === i ? ' aria-current="step"' : "") + '><span class="ctf-dot"></span>' + s + "</li>";
        }).join("") + "</ol>" +
        '<div class="ctf-wfbtns"><button type="button" class="ctf-btn is-blue" data-act="wf" data-arg="next">Next step</button><button type="button" class="ctf-btn" data-act="wf" data-arg="complete">Complete</button><button type="button" class="ctf-btn" data-act="wf" data-arg="cancel">Cancel</button></div></div>';
      var st = '<div class="ctf-sec"><h4 class="ctf-sh">Status</h4><div class="ctf-strow"><span>Current</span>' + badge(e) + "</div>" + publishBtn(e, false) +
        '<p class="ctf-sub ctf-saved"><span data-savestate data-saved="Last saved ' + esc(ago(e.updatedAt)) + '">' + (hasDraft(u) ? "Unsaved changes…" : "Last saved " + esc(ago(e.updatedAt))) + '</span> <button type="button" class="ctf-link" data-savebtn data-act="savenow"' + (hasDraft(u) ? "" : " hidden") + ">Save now</button></p></div>";
      var rel = e.releaseId ? store.listReleases().filter(function (r) { return r.id === e.releaseId; })[0] : null;
      var rs = '<div class="ctf-sec"><h4 class="ctf-sh">Release</h4><div class="ctf-strow">' + (rel ? '<span class="ctf-badge b-scheduled">' + esc(rel.name) + "</span><span class=\"ctf-sub\">" + esc(shortDate(new Date(rel.date).getTime())) + "</span>" : '<span class="ctf-badge b-none">Not in release</span>') + "</div>" +
        (rel ? '<button type="button" class="ctf-btn is-block" data-act="nav" data-arg="releases">View on timeline</button>' : '<button type="button" class="ctf-btn is-block" data-act="addrel">' + ico("rocket") + " Add to release</button>") + "</div>";
      var pv = '<div class="ctf-sec"><h4 class="ctf-sh">Preview</h4><div class="ctf-pvrow"><button type="button" class="ctf-btn ctf-pvmain" data-act="split">' + (u.split ? "Close Live Preview" : "Open Live Preview") + '</button><button type="button" class="ctf-iconbtn is-box" aria-label="Open storefront" title="Open storefront" data-act="storefront">' + ico("external") + '</button><button type="button" class="ctf-iconbtn is-box" aria-label="Copy preview link" data-act="stub" data-arg="Copy link">' + ico("copy") + '</button></div><p class="ctf-sub">Platform: Web Preview - Local <button type="button" class="ctf-link" data-act="stub" data-arg="Platform">Change</button></p></div>';
      var locs = M.LOCALES.map(function (l) {
        var defs = TYPES[e.type].fields.filter(function (f) { return f.localized; }), done = defs.filter(function (f) { return String(val(e, f.id, l.id)) !== ""; }).length;
        return '<div class="ctf-locrow"><span>' + esc(locName(l.id)) + ' <span class="ctf-dim">(' + esc(l.id) + ")</span>" + (l.id === DEF ? ' <span class="ctf-dim">Default</span>' : "") + "</span>" + (l.id !== DEF && defs.length ? '<span class="ctf-sub">' + done + "/" + defs.length + " translated</span>" : "") + "</div>";
      }).join("");
      var lc = '<div class="ctf-sec"><h4 class="ctf-sh">Active locales</h4>' + locs + '<button type="button" class="ctf-btn is-block" data-act="stub" data-arg="Locales">Edit locales list</button><button type="button" class="ctf-btn is-block" data-act="translate">' + ico("sparkle") + " Translate with AI</button></div>";
      var dirty = store.isDirty(e);
      var vs = '<div class="ctf-sec"><h4 class="ctf-sh">Versions</h4><ul class="ctf-vers">' +
        (dirty ? '<li><span class="ctf-radio is-on" aria-hidden="true"></span><span>Current draft</span>' + badge(e) + "</li>" : "") +
        (e.published ? '<li><span class="ctf-radio' + (dirty ? "" : " is-on") + '" aria-hidden="true"></span><span>' + esc(fmtDate(e.published.at)) + ' <span class="ctf-dim">v' + e.published.version + '</span></span><span class="ctf-badge b-published">Published</span></li>' : "") +
        (!dirty && !e.published ? '<li class="ctf-sub">No versions yet.</li>' : "") + '</ul><button type="button" class="ctf-btn is-block" data-act="compare"' + (dirty && e.published ? "" : " disabled") + ">Compare with current version</button></div>";
      body = wf + st + rs + pv + lc + vs;
    }
    return '<aside class="ctf-side" data-scroll="side" aria-label="Entry sidebar">' + head + body + "</aside>";
  }

  function refsTab(e) {
    var out = [], inb = [];
    TYPES[e.type].fields.forEach(function (d) {
      if (d.kind !== "ref" && d.kind !== "refs") return;
      var raw = e.fields[d.id] && e.fields[d.id][DEF], list = Array.isArray(raw) ? raw : (raw ? [raw] : []);
      list.forEach(function (id) { var t = store.getEntry(id); if (t) out.push({ f: d.label, e: t }); });
    });
    store.listEntries().forEach(function (o) {
      TYPES[o.type].fields.forEach(function (d) {
        if (d.kind !== "ref" && d.kind !== "refs") return;
        var raw = o.fields[d.id] && o.fields[d.id][DEF], list = Array.isArray(raw) ? raw : (raw ? [raw] : []);
        if (list.indexOf(e.id) >= 0) inb.push({ f: d.label, e: o });
      });
    });
    var tbl = function (arr, empty) {
      return arr.length ? '<table class="ctf-table"><thead><tr><th scope="col">Name</th><th scope="col">Content type</th><th scope="col">Field</th><th scope="col">Status</th></tr></thead><tbody>' +
        arr.map(function (r) { return '<tr data-act="openref" data-arg="' + esc(r.e.id) + '"><td><button type="button" class="ctf-rowlink" data-act="openref" data-arg="' + esc(r.e.id) + '">' + esc(titleOf(r.e)) + "</button></td><td>" + esc(typeLabel(r.e)) + "</td><td>" + esc(r.f) + "</td><td>" + badge(r.e) + "</td></tr>"; }).join("") + "</tbody></table>" : '<p class="ctf-sub">' + empty + "</p>";
    };
    return '<div class="ctf-reftab"><h3>This entry links to</h3>' + tbl(out, "No linked entries.") + "<h3>Linked from</h3>" + tbl(inb, "No other entry links here.") + "</div>";
  }

  function tabContent(u, e) {
    if (u.tab === "refs") return refsTab(e);
    if (u.tab === "json") {
      var obj = { sys: { id: e.id, contentType: e.type, version: e.version, status: e.status, publishedVersion: e.published ? e.published.version : null }, fields: e.fields };
      return '<pre class="ctf-json" tabindex="0">' + esc(JSON.stringify(obj, null, 2)) + "</pre>";
    }
    if (u.tab === "tax") return '<div class="ctf-empty">No taxonomy concepts are assigned to this entry. Taxonomy is not part of this mock.</div>';
    var loc = CX.state.locale, tgt = loc !== DEF ? loc : tgtLocale();
    var bar = '<div class="ctf-locbar"><span class="ctf-sub">Editing locale</span><select class="ctf-select" data-sel="locale" data-fk="locale-sel" aria-label="Editing locale">' + M.LOCALES.map(function (l) { return '<option value="' + l.id + '"' + (l.id === loc ? " selected" : "") + ">" + esc(locName(l.id)) + " (" + l.id + ")</option>"; }).join("") + "</select>" +
      '<button type="button" class="ctf-btn is-sm" data-act="translate">' + ico("sparkle") + " Translate with AI → " + esc(tgt) + "</button></div>";
    var prod = "";
    if (e.type === "HeroBanner" && store.getEntry("home")) {
      bar += '<div class="ctf-replbar"><span class="ctf-sub">This banner is the homepage hero.</span><button type="button" class="ctf-btn is-primary is-sm" data-act="replacehero">' + ico("sparkle") + " Replace hero</button></div>";
    }
    return bar + '<div class="ctf-card' + flashStyle(u, e.id) + '">' + fieldsHtml(u, e) + "</div>" + prod;
  }

  function editorHtml(u, id) {
    var e = store.getEntry(id), tabs = [["editor", "Editor"], ["refs", "References"], ["json", "JSON Viewer"], ["tax", "Taxonomy"]];
    var star = e.id === "home" ? '<span class="ctf-starico">' + ico("star") + "</span>" : "";
    var crumbs = "";
    if (u.stack.length) {
      var rootE = store.getEntry(CX.state.selected), chain = [CX.state.selected].concat(u.stack.slice(0, -1));
      crumbs = chain.map(function (cid, i) { var ce = store.getEntry(cid); return ce ? '<button type="button" class="ctf-crumb" data-act="crumb" data-arg="' + i + '">' + esc(titleOf(ce)) + "</button><span class=\"ctf-crumb-sep\">&gt;</span>" : ""; }).join("");
      void rootE;
    }
    var dualBadge = badge(e);
    var head = '<div class="ctf-ehead"><button type="button" class="ctf-iconbtn is-lg" aria-label="' + (u.stack.length ? "Back to previous entry" : "Back to entries") + '" data-act="back">' + ico("back") + "</button>" +
      '<div class="ctf-bc"><span class="ctf-bc-type">' + ico(TYPE_ICON[e.type] || "doc") + esc(typeLabel(e)) + '</span><span class="ctf-crumb-sep">&gt;</span>' + crumbs + star + '<h1 class="ctf-etitle">' + esc(titleOf(e)) + "</h1>" + dualBadge + "</div>" +
      '<div class="ctf-ehr"><select class="ctf-select" data-sel="locale" data-fk="locale-sel-h" aria-label="Locale">' + M.LOCALES.map(function (l) { return '<option value="' + l.id + '"' + (l.id === CX.state.locale ? " selected" : "") + ">" + esc(l.id) + "</option>"; }).join("") + "</select>" +
      '<button type="button" class="ctf-chip" data-act="nav" data-arg="releases" aria-label="Releases">' + ico("cal") + " " + (e.releaseId ? 1 : 0) + " Current " + ico("caret") + "</button>" +
      '<span class="ctf-avatar" role="img" aria-label="Demo user">DM</span><button type="button" class="ctf-iconbtn is-box" aria-label="AI actions" data-act="aitab">' + ico("sparkle") + '</button>' + entryMenu(u, e) + publishBtn(e, true) + "</div></div>";
    var tabbar = '<div class="ctf-tabs" role="tablist">' + tabs.map(function (t) { return '<button type="button" role="tab" aria-selected="' + (u.tab === t[0]) + '" class="ctf-tab' + (u.tab === t[0] ? " is-on" : "") + '" data-act="tab" data-arg="' + t[0] + '">' + t[1] + "</button>"; }).join("") + "</div>";
    return '<div class="ctf-editor">' + head + subHead(u, e) + '<div class="ctf-ebody"><div class="ctf-ecol" data-scroll="editor:' + esc(id) + '"><div class="ctf-ecol-in">' + tabbar + tabContent(u, e) + "</div></div>" + sideHtml(u, e) + "</div></div>";
  }

  function splitHtml(u, id) {
    var e = store.getEntry(id);
    var left = '<section class="ctf-split-l"><div class="ctf-shead">' + (e.id === "home" ? '<span class="ctf-starico">' + ico("star") + "</span>" : "") + '<h1 class="ctf-etitle">' + esc(titleOf(e)) + '</h1><span class="ctf-dim ctf-sp"></span><span class="ctf-sub"><span data-savestate data-saved="' + esc(statusOf(e).l) + '">' + (hasDraft(u) ? "Unsaved changes…" : esc(statusOf(e).l)) + "</span></span>" + entryMenu(u, e) + publishBtn(e, true) + "</div>" + subHead(u, e) +
      '<div class="ctf-ecol" data-scroll="split:' + esc(id) + '"><div class="ctf-ecol-in is-narrow">' + tabContent(u, e).replace(/<div class="ctf-locbar">[\s\S]*?<\/div>/, "") + "</div></div></section>";
    var dev = function (d, ic, lab) { return '<button type="button" class="ctf-iconbtn is-box' + (u.device === d ? " is-on" : "") + '" aria-label="' + lab + '" aria-pressed="' + (u.device === d) + '" data-act="device" data-arg="' + d + '">' + ico(ic) + "</button>"; };
    var chan = function (c, ic, lab) { return '<button type="button" class="ctf-segbtn' + (u.channel === c ? " is-on" : "") + '" aria-pressed="' + (u.channel === c) + '" data-act="channel" data-arg="' + c + '">' + ico(ic) + '<span class="ctf-lbl">' + lab + "</span></button>"; };
    var web = webOn(u), tgt = CX.state.locale !== DEF ? CX.state.locale : tgtLocale();
    var right = '<section class="ctf-split-r"><div class="ctf-ptool"><div class="ctf-seg" role="group" aria-label="Preview channel">' + chan("web", "globe", "Web") + chan("app", "mobile", "App") + chan("kiosk", "kiosk", "Kiosk") + "</div>" +
      (web ? dev("desktop", "desktop", "Desktop view") + dev("mobile", "mobile", "Mobile view") + dev("tablet", "tablet", "Tablet view") : "") +
      '<button type="button" class="ctf-iconbtn is-box" aria-label="Refresh preview" data-act="refreshpv">' + ico("refresh") + '</button><span class="ctf-hint">' + ico("pointer") + '<span class="ctf-lbl"> Click any section to edit it</span></span><span class="ctf-sp"></span>' +
      '<span class="ctf-chip">' + ico("cal") + " " + (e.releaseId ? 1 : 0) + ' Current</span>' +
      '<select class="ctf-select" data-sel="locale" data-fk="locale-sel-p" aria-label="Preview locale">' + M.LOCALES.map(function (l) { return '<option value="' + l.id + '"' + (l.id === CX.state.locale ? " selected" : "") + ">" + esc(locName(l.id)) + " (" + esc(l.id) + ")</option>"; }).join("") + "</select>" +
      '<button type="button" class="ctf-btn is-sm" data-act="translate" title="Translate with AI">' + ico("sparkle") + '<span class="ctf-lbl"> Translate with AI → ' + esc(tgt) + "</span></button>" +
      '<button type="button" class="ctf-btn is-sm" data-act="storefront" title="Open storefront">' + ico("external") + '<span class="ctf-lbl"> Open storefront</span></button>' +
      '<button type="button" class="ctf-iconbtn is-box" aria-label="Close live preview" data-act="split">' + ico("close") + '</button></div><div class="ctf-stage">' + (web ? '<div class="ctf-slot ctf-slot--' + u.device + '"></div>' : stageInner(u)) + "</div></section>";
    return '<div class="ctf-splitwrap">' + left + right + "</div>";
  }

  function shell(title, id, body, foot) {
    return '<div class="ctf-overlay" data-act="overlay"><div class="ctf-modal" role="dialog" aria-modal="true" aria-labelledby="' + id + '"><header><h2 id="' + id + '">' + esc(title) + '</h2><button type="button" class="ctf-iconbtn" aria-label="Close" data-act="modalclose">' + ico("close") + "</button></header>" +
      '<div class="ctf-mbody" data-scroll="modal">' + body + "</div>" + (foot ? "<footer class=\"ctf-mfoot\">" + foot + "</footer>" : "") + "</div></div>";
  }
  function mval(m, k) { return (m.v && m.v[k]) || ""; }
  // Default image for a new banner: the generated anonymous-visitor banner when present.
  function defaultImgId() { var a = store.getEntry("img-banner-anon"), im = imageAssets(); return a ? a.id : (im[0] ? im[0].id : ""); }
  function imageAssets() { return store.listEntries().filter(function (e) { return e.type === "ImageAsset"; }); }
  function bannerModalHtml(u) {
    var m = u.modal, imgs = imageAssets();
    var pick = imgs.map(function (a) {
      var on = m.v.media === a.id, url = String(val(a, "url", DEF));
      return '<button type="button" class="ctf-imgpick' + (on ? " is-on" : "") + '" aria-pressed="' + on + '" data-act="bannerimg" data-arg="' + esc(a.id) + '"><span class="ctf-imgpick-t">' + thumbHtml(url) + "</span><span>" + esc(titleOf(a)) + "</span></button>";
    }).join("");
    var f = function (id, label, ph, area) {
      return '<div class="ctf-field"><label class="ctf-fl" for="ctf-b-' + id + '"><span class="ctf-flabel">' + esc(label) + "</span></label>" +
        (area ? '<textarea class="ctf-input" rows="3" id="ctf-b-' + id + '" data-mf="' + id + '" placeholder="' + esc(ph) + '">' + esc(mval(m, id)) + "</textarea>" :
          '<input class="ctf-input" type="text" id="ctf-b-' + id + '" data-mf="' + id + '" data-fk="b-' + id + '" placeholder="' + esc(ph) + '" value="' + esc(mval(m, id)) + '" autocomplete="off">') + "</div>";
    };
    var sel = function (id, label) {
      var d = TYPES.HeroBanner.fields.filter(function (x) { return x.id === id; })[0];
      return '<label class="ctf-bsel"><span class="ctf-flabel">' + esc(label) + '</span><select class="ctf-select" data-mf="' + id + '">' + d.options.map(function (o) { return "<option" + ((mval(m, id) || d.options[0]) === o ? " selected" : "") + ">" + esc(o) + "</option>"; }).join("") + "</select></label>";
    };
    var body = f("name", "Name (internal)", "e.g. Seasonal banner") + f("heading", "Heading", "Short, on-brand headline") + f("body", "Body", "One or two sentences", true) + f("ctaLabel", "CTA label", "Order Now") +
      '<div class="ctf-field"><div class="ctf-fl"><span class="ctf-flabel">Image</span> <span class="ctf-loc"><span class="ctf-sep">|</span> from existing Image with Focal Point entries</span></div><div class="ctf-imgpicks">' + (pick || '<p class="ctf-sub">No image entries yet.</p>') + "</div></div>" +
      '<div class="ctf-bsels">' + sel("mediaPosition", "Media position") + sel("theme", "Theme") + sel("size", "Size") + "</div>";
    return shell("Create new banner", "ctf-mt", body, '<button type="button" class="ctf-btn" data-act="modalclose">Cancel</button><button type="button" class="ctf-btn" data-act="bannercreate" data-arg="draft">Create as draft</button><button type="button" class="ctf-btn is-primary" data-act="bannercreate" data-arg="live">Create and go live</button>');
  }
  function skuModalHtml(u) {
    var m = u.modal, q = (m.q || "").toLowerCase(), cur = store.getEntry(m.entryId), curSku = cur ? String(val(cur, "sku", DEF)) : "";
    var ps = (CX.state.products || []).filter(function (p) { return p.price && (!q || (p.name + " " + p.sku).toLowerCase().indexOf(q) >= 0); }).slice(0, 24);
    var list = ps.length ? ps.map(function (p) {
      return '<button type="button" class="ctf-result" data-act="skupick" data-arg="' + esc(p.sku) + '"><span class="ctf-result-h"><span class="ctf-ref-type">' + ico("tag") + "SKU " + esc(p.sku) + "</span>" + (p.sku === curSku ? '<span class="ctf-badge b-published">Bound</span>' : "") + '</span><span class="ctf-result-b"><span><b>' + esc(p.name) + "</b><small>$" + esc(Number(p.price).toFixed(2)) + " · " + stockFor(p.sku) + ' in stock · from ' + esc(SFCC) + '</small></span><span class="ctf-thumb">' + thumbHtml(p.image) + "</span></span></button>";
    }).join("") : '<div class="ctf-empty">No catalog products match.</div>';
    var body = '<div class="ctf-bind-h">' + ico("apps") + "<span>" + esc(SFCC) + '</span><span class="ctf-badge b-published">App connected (simulated)</span></div>' +
      '<p class="ctf-help">Choose the external SKU for this product. Only the SKU is saved in Contentful; price and inventory remain in ' + esc(SFCC) + ".</p>" +
      '<div class="ctf-msearch"><span class="ctf-mtype">Search SKUs</span><input id="ctf-mq" type="search" data-fk="modal-q" placeholder="Search by name or SKU" value="' + esc(m.q || "") + '" autocomplete="off"></div><div class="ctf-results">' + list + "</div>";
    return shell("Bind commerce SKU", "ctf-mt", body, "");
  }
  function releaseModalHtml(u) {
    var m = u.modal, e = m.entryId ? store.getEntry(m.entryId) : null;
    var open = store.listReleases().filter(function (r) { return r.status !== "published"; });
    var isNew = m.sel === "new" || !open.length;
    var blocked = e && e.status !== "approved";
    var body = "";
    if (e) body += '<p class="ctf-sub">Entry</p><p><b>' + esc(titleOf(e)) + "</b> " + badge(e) + "</p>" +
      (blocked ? '<p class="ctf-help">Only entries that are <b>Ready to publish</b> can join a release. Finish the approval workflow first.</p>' : "");
    if (e && open.length) body += '<div class="ctf-field"><label class="ctf-fl" for="ctf-rsel"><span class="ctf-flabel">Release</span></label><select id="ctf-rsel" class="ctf-input" data-sel="relsel" data-fk="rel-sel">' +
      open.map(function (r) { return '<option value="' + esc(r.id) + '"' + (m.sel === r.id ? " selected" : "") + ">" + esc(r.name) + " · " + esc(shortDate(new Date(r.date).getTime())) + "</option>"; }).join("") +
      '<option value="new"' + (isNew ? " selected" : "") + ">Create new release…</option></select></div>";
    if (isNew) body += '<div class="ctf-field"><label class="ctf-fl" for="ctf-rn"><span class="ctf-flabel">Release name</span></label><input class="ctf-input" id="ctf-rn" type="text" data-mf="name" data-fk="rel-name" value="' + esc(mval(m, "name")) + '" placeholder="e.g. Spring launch" autocomplete="off"></div>' +
      '<div class="ctf-field"><label class="ctf-fl" for="ctf-rd"><span class="ctf-flabel">Release date</span></label><input class="ctf-input" id="ctf-rd" type="date" data-mf="date" data-fk="rel-date" min="' + esc(dateInput(store.now())) + '" value="' + esc(mval(m, "date")) + '"><div class="ctf-help">Future dates only. On the demo clock you can fast-forward to it from the timeline.</div></div>';
    var label = e ? (isNew ? "Create release and add entry" : "Add to release") : "Create release";
    return shell(e ? "Add to release" : "Create release", "ctf-mt", body, '<button type="button" class="ctf-btn" data-act="modalclose">Cancel</button><button type="button" class="ctf-btn is-primary" data-act="relsubmit"' + (blocked ? " disabled" : "") + ">" + esc(label) + "</button>");
  }
  function modalHtml(u) {
    var k = u.modal.kind;
    if (k === "banner") return bannerModalHtml(u);
    if (k === "sku") return skuModalHtml(u);
    if (k === "release") return releaseModalHtml(u);
    return entryModalHtml(u);
  }

  // ════════ add-existing-entry modal ════════
  function entryModalHtml(u) {
    var m = u.modal, host = store.getEntry(m.entryId);
    if (!host) return "";
    var def = TYPES[host.type].fields.filter(function (f) { return f.id === m.fieldId; })[0];
    if (!def) return "";
    var raw = host.fields[def.id] && host.fields[def.id][DEF], have = Array.isArray(raw) ? raw : (raw ? [raw] : []);
    var allowed = def.refTypes || Object.keys(TYPES), q = m.q.toLowerCase();
    var res = store.listEntries().filter(function (e) {
      if (e.id === host.id || have.indexOf(e.id) >= 0 || allowed.indexOf(e.type) < 0) return false;
      if (m.type && e.type !== m.type) return false;
      return !q || (titleOf(e) + " " + typeLabel(e)).toLowerCase().indexOf(q) >= 0;
    });
    res.sort(m.sort === "name" ? function (a, b) { return titleOf(a).localeCompare(titleOf(b)); } : function (a, b) { return b.updatedAt - a.updatedAt; });
    // Suggested searches: the field's accepted content types first, then the most
    // recently updated eligible entries (shown by name), minus whatever is already typed.
    var pool = store.listEntries().filter(function (e) { return e.id !== host.id && have.indexOf(e.id) < 0 && allowed.indexOf(e.type) >= 0; })
      .sort(function (a, b) { return b.updatedAt - a.updatedAt; });
    // Catalog products that are not Contentful entries yet (a ProductRef field can import them).
    var canCat = allowed.indexOf("ProductRef") >= 0 && (!m.type || m.type === "ProductRef");
    var haveSku = {};
    store.listEntries().forEach(function (e) { if (e.type === "ProductRef") { var sk = String(val(e, "sku", DEF) || ""); if (sk) haveSku[sk] = 1; } });
    var cat = !canCat ? [] : (CX.state.products || []).filter(function (p) {
      return p.sku && !haveSku[p.sku] && (!q || (p.name + " " + p.sku + " " + (p.family || "") + " " + (p.category || "")).toLowerCase().indexOf(q) >= 0);
    }).slice(0, q ? 12 : 8);
    var sugg = [], seen = {};
    allowed.forEach(function (t) { if (TYPES[t] && !seen[TYPES[t].label.toLowerCase()]) { seen[TYPES[t].label.toLowerCase()] = 1; sugg.push(TYPES[t].label); } });
    pool.forEach(function (e) { var nm = titleOf(e), k = nm.toLowerCase(); if (nm && sugg.length < 8 && !seen[k]) { seen[k] = 1; sugg.push(nm); } });
    if (canCat) {
      var famCount = {};
      (CX.state.products || []).forEach(function (p) { [p.family, p.category].forEach(function (v) { if (v) famCount[v] = (famCount[v] || 0) + 1; }); });
      Object.keys(famCount).sort(function (a, b) { return famCount[b] - famCount[a]; }).slice(0, 6).forEach(function (v) { var k = v.toLowerCase(); if (!seen[k]) { seen[k] = 1; sugg.push(v); } });
    }
    // Only offer searches that would actually find something.
    function hits(x) {
      var k = x.toLowerCase();
      if (pool.some(function (e) { return (titleOf(e) + " " + typeLabel(e)).toLowerCase().indexOf(k) >= 0; })) return true;
      return canCat && (CX.state.products || []).some(function (p) { return p.sku && !haveSku[p.sku] && (p.name + " " + (p.family || "") + " " + (p.category || "")).toLowerCase().indexOf(k) >= 0; });
    }
    sugg = sugg.filter(function (x) { return x.toLowerCase() !== q && hits(x); }).slice(0, 10);
    var suggHtml = sugg.length ? '<div class="ctf-sugg" role="group" aria-label="Suggested searches"><span class="ctf-sugg-l">Suggested:</span>' + sugg.map(function (x) {
      return '<button type="button" class="ctf-sugg-chip" data-act="msugg" data-arg="' + esc(x) + '">' + esc(x) + "</button>";
    }).join("") + "</div>" : "";
    var list = res.length ? res.map(function (e) {
      var s = summaryOf(e);
      return '<button type="button" class="ctf-result" data-act="pick" data-arg="' + esc(e.id) + '"><span class="ctf-result-h"><span class="ctf-ref-type">' + ico(TYPE_ICON[e.type] || "doc") + esc(typeLabel(e)) + "</span>" + badge(e) + '</span><span class="ctf-result-b"><span><b>' + esc(titleOf(e)) + "</b>" + (s ? "<small>" + esc(s) + "</small>" : "") + '</span><span class="ctf-thumb" aria-hidden="true">' + ico(TYPE_ICON[e.type] || "image") + "</span></span></button>";
    }).join("") : (cat.length ? "" : '<div class="ctf-empty">No matching entries. This field accepts: ' + esc(allowed.map(function (t) { return TYPES[t].label; }).join(", ")) + ".</div>");
    var catHtml = cat.length ? '<div class="ctf-group-l">From the storefront catalog - adds a draft product entry</div>' + cat.map(function (pr) {
      return '<button type="button" class="ctf-result" data-act="pickcat" data-arg="' + esc(pr.sku) + '"><span class="ctf-result-h"><span class="ctf-ref-type">' + ico("tag") + "SKU " + esc(pr.sku) + '</span><span class="ctf-badge b-draft">Not in Contentful yet</span></span><span class="ctf-result-b"><span><b>' + esc(pr.name) + "</b><small>" + esc([pr.family, pr.category].filter(Boolean).join(" · ")) + '</small></span><span class="ctf-thumb">' + thumbHtml(pr.image) + "</span></span></button>";
    }).join("") : "";
    return '<div class="ctf-overlay" data-act="overlay"><div class="ctf-modal" role="dialog" aria-modal="true" aria-labelledby="ctf-mt"><header><h2 id="ctf-mt">Add existing entry</h2><button type="button" class="ctf-iconbtn" aria-label="Close" data-act="modalclose">' + ico("close") + "</button></header>" +
      '<div class="ctf-mbody" data-scroll="modal"><label class="ctf-sub" for="ctf-mq">Search for an entry:</label><div class="ctf-msearch"><span class="ctf-mtype">Content type</span>' +
      '<select data-sel="mtype" data-fk="m-type" class="ctf-mtypesel" aria-label="Content type"><option value="">Any</option>' + allowed.map(function (t) { return '<option value="' + t + '"' + (m.type === t ? " selected" : "") + ">" + esc(TYPES[t].label) + "</option>"; }).join("") + "</select>" +
      '<input id="ctf-mq" type="search" data-fk="modal-q" placeholder="Type to search for entries" value="' + esc(m.q) + '" autocomplete="off"><span class="ctf-mfilter">' + ico("filter") + " Filter</span></div>" + suggHtml +
      '<div class="ctf-sortrow">' + ico("sort") + '<select class="ctf-select" data-sel="msort" data-fk="m-sort" aria-label="Sort by"><option value="updated"' + (m.sort === "updated" ? " selected" : "") + '>Sort by: Last updated</option><option value="name"' + (m.sort === "name" ? " selected" : "") + ">Sort by: Name</option></select></div>" +
      '<div class="ctf-results">' + list + catHtml + "</div></div></div></div>";
  }

  // ════════ render ════════
  function focusKey(el) {
    if (!el || !el.getAttribute) return null;
    if (el.hasAttribute("data-fk")) return "fk:" + el.getAttribute("data-fk");
    if (el.hasAttribute("data-act")) return "act:" + el.getAttribute("data-act") + "|" + (el.getAttribute("data-arg") || "");
    return null;
  }
  // Approve + publish entries in order (referenced entries first), skipping any
  // that are already published or can't move. Used by "go live" / "Publish all".
  function goLive(ids) {
    ids.forEach(function (id) {
      var x = store.getEntry(id);
      if (!x) return;
      if (x.status === "draft") A.review(id, "You");
      x = store.getEntry(id);
      if (x.status === "inReview") A.approve(id, "You");
      x = store.getEntry(id);
      if (x.status === "approved" || x.status === "scheduled") A.publishNow(id, "You");
    });
  }
  var PUB_ORDER = ["ImageAsset", "HeroBanner", "PromoBanner", "ProductRef", "NavItem", "SiteSettings", "ContentPage", "ProductCollection", "LandingPage"];
  function pendingIds() {
    return store.listEntries().filter(function (x) { return x.status !== "published" || store.isDirty(x); })
      .sort(function (a, b) { return PUB_ORDER.indexOf(a.type) - PUB_ORDER.indexOf(b.type); }).map(function (x) { return x.id; });
  }
  var BEATS = [
    ["Create once, publish everywhere", "Opens the hero with live preview. Flip Web / App / Kiosk: same content on all three."],
    ["Agent drafts, human edits", "ContentfulBot adds a draft product to the homepage collection. Open it from the activity log."],
    ["Replace the hero banner", "Opens the banner form. Pick Create and go live: web, app and kiosk update."],
    ["Presentation control", "Opens the hero. Change Content / Media position, theme, size in Presentation."],
    ["Reorder the collection", "Opens Featured collection. Use ↑ ↓ or drag to put the new item first."],
    ["Bind a SKU to commerce", "Opens a product. Use Bind SKU: price and stock stay external."],
    ["Localize to Spanish", "Switches preview to Spanish and runs the Translate agent. New items stay English until translated."],
    ["Review and release", "Opens Releases. Create a future-dated release, add entries, Run now."]
  ];
  function guideHtml() {
    return '<aside class="ctf-guide" aria-label="Demo script"><header><h2>Demo script</h2><button type="button" class="ctf-iconbtn" aria-label="Close demo script" data-act="guide">' + ico("close") + "</button></header><ol>" +
      BEATS.map(function (b, i) { return '<li><div><b>' + esc(b[0]) + '</b><p class="ctf-sub">' + esc(b[1]) + '</p></div><button type="button" class="ctf-btn is-sm" data-act="beat" data-arg="' + i + '">Go</button></li>'; }).join("") + "</ol>" + (pendingIds().length ? '<button type="button" class="ctf-btn is-primary is-block" data-act="publishall">' + ico("rocket") + " Publish all (" + pendingIds().length + ")</button>" : "") + "</aside>";
  }
  function runBeat(n) {
    var u = UI(); flushSave(); u.menu = null; u.modal = null;
    var open = function (id, split) { u.view = "content"; CX.state.selected = id; u.stack = []; u.tab = "editor"; u.split = !!split; CX.refresh(); };
    if (n === 0) { CX.state.locale = DEF; u.channel = "web"; open("hero", true); }
    else if (n === 1) { u.view = "content"; CX.state.selected = null; u.split = false; var ag = agentList().filter(function (x) { return x.id === "content"; })[0]; try { Promise.resolve(ag.run()).catch(CX.fail); } catch (err) { CX.fail(err); } render(); }
    else if (n === 2) { u.view = "content"; CX.state.selected = "home"; u.stackFor = "home"; u.stack = []; u.tab = "editor"; u.split = false; var im = imageAssets(); u.modal = { kind: "banner", entryId: "home", fieldId: "hero", v: { ctaLabel: "Order Now", media: defaultImgId() } }; u.focusModal = true; CX.refresh(); }
    else if (n === 3) { u.presOpen = true; open("hero", true); }
    else if (n === 4) open("collection", true);
    else if (n === 5) { var c = store.getEntry("collection"), items = c && refValue(c, TYPES[c.type].fields.filter(function (f) { return f.id === "items"; })[0] || { id: "items" }); open((items && items[0]) || "collection", true); }
    else if (n === 6) { Promise.resolve(A.translate("hero", tgtLocale(), "Translate agent")).catch(CX.fail); open("hero", true); }
    else if (n === 7) { u.view = "releases"; CX.state.selected = null; u.split = false; CX.refresh(); }
  }
  function render() {
    var u = UI(), id = curId(u), e = id ? store.getEntry(id) : null;
    if (CX.state.highlight && CX.state.highlight !== u.flash) { u.flash = CX.state.highlight; u.flashAt = Date.now(); }
    // capture focus + scroll
    var ae = document.activeElement, fk = ae && root.contains(ae) ? focusKey(ae) : null, sel = null;
    if (fk && ae.selectionStart != null && /^(INPUT|TEXTAREA)$/.test(ae.tagName)) { try { sel = [ae.selectionStart, ae.selectionEnd, ae.scrollTop]; } catch (x) { sel = null; } }
    var scr = {};
    Array.prototype.forEach.call(root.querySelectorAll("[data-scroll]"), function (el) { scr[el.getAttribute("data-scroll")] = el.scrollTop; });

    var main;
    if (e && u.split) main = splitHtml(u, id);
    else if (e) main = editorHtml(u, id);
    else if (u.view === "releases") main = releasesHtml(u);
    else if (u.view === "agents") main = agentsHtml();
    else main = listHtml(u);
    var navbar = e && u.split ? "" : navHtml(u);
    root.innerHTML = '<div class="ctf-app' + (e && u.split ? " is-split" : "") + '">' + navbar + '<div class="ctf-main">' + main + "</div>" +
      '<footer class="ctf-foot">Mock Contentful - nothing is sent to a real space. Simulated, illustrative data.</footer>' + (u.modal ? modalHtml(u) : "") + (u.guide ? guideHtml() : "") + "</div>";

    Array.prototype.forEach.call(root.querySelectorAll("[data-scroll]"), function (el) { var k = el.getAttribute("data-scroll"); if (scr[k] != null) el.scrollTop = scr[k]; });
    var target = null;
    if (u.focusModal && u.modal) { target = root.querySelector('[data-fk="modal-q"],[data-fk="b-name"],[data-fk="rel-name"]'); u.focusModal = false; }
    else if (fk) {
      Array.prototype.forEach.call(root.querySelectorAll("[data-fk],[data-act]"), function (el) { if (!target && focusKey(el) === fk) target = el; });
    }
    if (e && u.split) ensurePane();
    syncPane(); pushLive();
    if (target) {
      try {
        target.focus({ preventScroll: true });
        if (target.setSelectionRange && /^(INPUT|TEXTAREA)$/.test(target.tagName)) {
          if (sel) { target.setSelectionRange(sel[0], sel[1]); target.scrollTop = sel[2]; }
          else if (target.type === "search" || target.type === "text") { var endAt = target.value.length; target.setSelectionRange(endAt, endAt); }
        }
      } catch (x2) { /* ignore */ }
    }
  }

  // ════════ events ════════
  function leave(u) { flushSave(); u.menu = null; u.modal = null; }
  function setRefs(u, id, fieldId, def, list) {
    var v = def.kind === "ref" ? (list[0] || "") : list;
    var o = {}; o[fieldId] = v;
    A.save(id, o);
  }
  function refValue(e, def) {
    var raw = e.fields[def.id] && e.fields[def.id][DEF];
    return Array.isArray(raw) ? raw.slice() : (raw ? [raw] : []);
  }

  root.addEventListener("click", function (ev) {
    var u = UI(), el = ev.target.closest ? ev.target.closest("[data-act]") : null;
    if (!el || !root.contains(el)) {
      if (u.menu && !(ev.target.closest && ev.target.closest("[data-menu-root]"))) { u.menu = null; render(); }
      return;
    }
    var act = el.getAttribute("data-act"), arg = el.getAttribute("data-arg") || "", id = curId(u), e = id ? store.getEntry(id) : null;
    if (u.menu && act !== "menu" && !el.closest("[data-menu-root]")) u.menu = null;
    try {
      switch (act) {
        case "overlay": if (ev.target === el) { u.modal = null; render(); } break;
        case "stub": CX.toast(arg + " isn't part of this mock"); break;
        case "replacehero": flushSave(); u.menu = null; CX.state.selected = "home"; u.stackFor = "home"; u.stack = []; u.tab = "editor"; u.view = "content"; u.split = false; (function () { var imgs1 = imageAssets(); u.modal = { kind: "banner", entryId: "home", fieldId: "hero", v: { ctaLabel: "Order Now", media: defaultImgId() } }; })(); u.focusModal = true; CX.refresh(); break;
        case "publishall": { var pids = pendingIds(); u.menu = null; if (!pids.length) { CX.toast("Nothing to publish"); break; } try { goLive(pids); CX.toast("Published " + pids.length + " entr" + (pids.length === 1 ? "y" : "ies")); } catch (err) { CX.fail(err); } render(); break; }
        case "resetdemo": u.menu = null; if (!window.confirm || window.confirm("Reset demo content? Unpublished and published edits made here are discarded in every open tab.")) { u.view = "content"; u.stack = []; u.split = false; CX.resetDemo(); } break;
        case "guide": u.guide = !u.guide; u.menu = null; render(); break;
        case "beat": u.guide = true; runBeat(parseInt(arg, 10)); break;
        case "agentrun": {
          var ag = agentList().filter(function (x) { return x.id === arg; })[0];
          u.menu = null;
          if (ag && !ag.off) { try { Promise.resolve(ag.run()).catch(CX.fail); } catch (err) { CX.fail(err); } }
          render(); break;
        }
        case "nav":
          leave(u); u.view = arg; u.stack = []; u.type = arg === "content" ? "" : u.type; CX.state.selected = null; CX.refresh(); break;
        case "type": u.type = arg; u.menu = null; render(); break;
        case "open": leave(u); CX.state.selected = arg; u.stack = []; CX.refresh(); break;
        case "back":
          leave(u);
          if (u.stack.length) { u.stack.pop(); render(); } else { u.split = false; CX.state.selected = null; CX.refresh(); }
          break;
        case "openref": flushSave(); u.menu = null; u.stack.push(arg); u.tab = "editor"; render(); break;
        case "crumb": flushSave(); u.stack = u.stack.slice(0, parseInt(arg, 10)); render(); break;
        case "tab": flushSave(); u.tab = arg; render(); break;
        case "side": u.side = arg; render(); break;
        case "aitab": u.side = "ai"; render(); break;
        case "split":
          flushSave(); u.split = !u.split; u.menu = null;
          if (!u.split && u.from) {
            u.from = null; CX.state.selected = null; u.stack = [];
            if (store.pendingCount() > 0) { CX.state.mode = "preview"; CX.toast("Showing your drafts on the storefront (Preview). Publish to make it live."); }
            CX.go("storefront"); CX.refresh(); break;
          }
          render(); break;
        case "device": u.device = arg; render(); break;
        case "channel": u.channel = arg; render(); break;
        case "refreshpv": render(); CX.toast("Preview refreshed"); break;
        case "storefront": flushSave(); u.from = null; CX.go("storefront"); break;
        case "menu": u.menu = u.menu === arg ? null : arg; render(); break;
        case "savenow": if (!flushSave()) CX.toast("Nothing to save"); break;
        case "compare": CX.toast("Version diff isn't part of this mock"); break;
        case "addentry": {
          var t = arg, first = TYPES[t].fields[0].id, o = {};
          o[first] = "Untitled " + TYPES[t].label.toLowerCase();
          var made = store.upsertEntry({ type: t, fields: o, actor: "You" });
          u.menu = null; A.focusEntry(made.id); break;
        }
        case "publish":
          flushSave(); u.menu = null; e = store.getEntry(id);
          if (e.status === "approved" || e.status === "scheduled") A.publishNow(id);
          else if (e.status === "published" && !store.isDirty(e)) CX.toast("Nothing to publish - this entry is already published");
          else { CX.toast("Approval required: move the entry to Ready to Publish first"); render(); }
          break;
        case "addrel": {
          flushSave(); u.menu = null;
          var rid = arg || id, open0 = store.listReleases().filter(function (r) { return r.status !== "published"; });
          u.modal = { kind: "release", entryId: rid, sel: open0.length ? open0[0].id : "new", v: { name: "", date: dateInput(store.now() + 7 * 864e5) } };
          u.focusModal = !open0.length; render(); break;
        }
        case "newrel": u.modal = { kind: "release", entryId: null, sel: "new", v: { name: "", date: dateInput(store.now() + 7 * 864e5) } }; u.focusModal = true; render(); break;
        case "relsubmit": {
          var rm = u.modal, relId = rm.sel, openR = store.listReleases().filter(function (r) { return r.status !== "published"; });
          if (rm.sel === "new" || !openR.length) {
            var rname = (rm.v.name || "").trim(), rdate = rm.v.date;
            if (!rname) { CX.toast("Name the release first"); break; }
            var rts = rdate ? new Date(rdate + "T09:00:00").getTime() : NaN;
            if (isNaN(rts) || rts <= store.now()) { CX.toast("Pick a release date in the future"); break; }
            relId = A.createRelease(rname, new Date(rts).toISOString()).id;
          }
          u.modal = null;
          if (rm.entryId) A.addToRelease(rm.entryId, "You", relId); else render();
          break;
        }
        case "bannerimg": u.modal.v.media = arg; render(); break;
        case "bannercreate": {
          var bm = u.modal, bv = bm.v, bhost = store.getEntry(bm.entryId), bdef = bhost && TYPES[bhost.type].fields.filter(function (f) { return f.id === bm.fieldId; })[0];
          if (!bdef) break;
          if (!String(bv.heading || "").trim()) { CX.toast("Add a heading for the banner"); break; }
          var nav0 = store.getEntry("nav-0"), bf = {
            name: String(bv.name || "").trim() || String(bv.heading).trim(), heading: String(bv.heading).trim(), body: bv.body || "",
            ctaLabel: String(bv.ctaLabel || "").trim() || "Order Now", ctaUrl: nav0 ? String(val(nav0, "path", DEF)) : "",
            media: bv.media || "", contentPosition: "center", mediaPosition: bv.mediaPosition || "Full", theme: bv.theme || "Primary", size: bv.size || "Large" };
          var nb = store.upsertEntry({ type: "HeroBanner", fields: bf, actor: "You" });
          u.modal = null;
          setRefs(u, bhost.id, bdef.id, bdef, bdef.kind === "ref" ? [nb.id] : refValue(bhost, bdef).concat([nb.id]));
          if (arg === "live") { try { goLive([nb.id, bhost.id]); CX.toast("“" + titleOf(nb) + "” is live on web, app and kiosk"); } catch (err) { CX.fail(err); } }
          else CX.toast("Created “" + titleOf(nb) + "” and linked it as a draft. Use Publish all to take it live.");
          break;
        }
        case "skubind": flushSave(); u.menu = null; u.modal = { kind: "sku", entryId: id, q: "" }; u.focusModal = true; render(); break;
        case "skupick": {
          var sk = u.modal.entryId; u.modal = null;
          A.save(sk, { sku: arg, commerceSource: SFCC });
          CX.toast("Bound to SKU " + arg + ". Price and inventory stay in " + SFCC + ".");
          break;
        }
        case "skuunbind": flushSave(); A.save(id, { sku: "", commerceSource: "" }); CX.toast("SKU unbound"); break;
        case "wf":
          flushSave(); e = store.getEntry(id);
          if (arg === "cancel") { A.cancelWorkflow(id); break; }
          if (arg === "next") {
            if (e.status === "draft") A.review(id);
            else if (e.status === "inReview") A.approve(id);
            else if (e.status === "published") CX.toast("Edit the entry to start a new approval workflow");
            else CX.toast("Already at the last step - publish when ready");
          } else {
            if (e.status === "draft") { A.review(id); A.approve(id); }
            else if (e.status === "inReview") A.approve(id);
            else CX.toast(e.status === "published" ? "Edit the entry to start a new approval workflow" : "Workflow is already complete");
          }
          break;
        case "translate":
          flushSave();
          Promise.resolve(A.translate(id, CX.state.locale !== DEF ? CX.state.locale : tgtLocale())).catch(CX.fail);
          break;
        case "modal": flushSave(); u.menu = null; u.modal = { entryId: id, fieldId: arg, type: "", q: "", sort: "updated" }; u.focusModal = true; render(); break;
        case "pres": u.presOpen = u.presOpen === false; render(); break;
        case "addnew": {
          flushSave(); u.menu = null;
          var ap = arg.split("|"), host2 = store.getEntry(id), nd = TYPES[host2.type].fields.filter(function (f) { return f.id === ap[0]; })[0], nt = TYPES[ap[1]];
          if (!nd || !nt) break;
          if (ap[1] === "HeroBanner") {
            var imgs0 = imageAssets();
            u.modal = { kind: "banner", entryId: host2.id, fieldId: nd.id, v: { ctaLabel: "Order Now", media: defaultImgId() } };
            u.focusModal = true; render(); break;
          }
          var no = {}; no[nt.fields[0].id] = "Untitled " + nt.label.toLowerCase();
          var nm = store.upsertEntry({ type: ap[1], fields: no, actor: "You" }), nl = refValue(host2, nd);
          if (nd.kind === "ref") nl = [nm.id]; else nl.push(nm.id);
          setRefs(u, host2.id, nd.id, nd, nl);
          u.stack.push(nm.id); u.tab = "editor"; render();
          CX.toast("Created “" + titleOf(nm) + "” - fill it in, then publish");
          break;
        }
        case "modalclose": u.modal = null; render(); break;
        case "pickcat": {
          var mc = u.modal, hostc = store.getEntry(mc.entryId), defc = TYPES[hostc.type].fields.filter(function (f) { return f.id === mc.fieldId; })[0];
          var prc = productFor(arg);
          if (!prc || !defc) break;
          var np = store.upsertEntry({ type: "ProductRef", fields: { title: prc.name, sku: prc.sku, badge: "" }, actor: "You" });
          var lc = refValue(hostc, defc);
          if (defc.kind === "ref") lc = [np.id]; else lc.push(np.id);
          u.modal = null;
          setRefs(u, hostc.id, defc.id, defc, lc);
          CX.toast("Added “" + prc.name + "” as a draft product entry");
          break;
        }
        case "msugg": if (u.modal) { u.modal.q = arg; u.focusModal = true; render(); } break;
        case "pick": {
          var m = u.modal, host = store.getEntry(m.entryId), def = TYPES[host.type].fields.filter(function (f) { return f.id === m.fieldId; })[0];
          var list = refValue(host, def);
          if (def.kind === "ref") list = [arg]; else list.push(arg);
          u.modal = null;
          setRefs(u, host.id, def.id, def, list);
          CX.toast("Added “" + titleOf(store.getEntry(arg)) + "”");
          break;
        }
        case "refop": {
          var p = arg.split("|"), op = p[0], fid = p[1], idx = parseInt(p[2], 10);
          var d2 = TYPES[e.type].fields.filter(function (f) { return f.id === fid; })[0], arr = refValue(e, d2);
          u.menu = null;
          if (op === "edit") { u.stack.push(arr[idx]); u.tab = "editor"; render(); break; }
          if (op === "up" && idx > 0) { var a = arr[idx]; arr[idx] = arr[idx - 1]; arr[idx - 1] = a; }
          if (op === "down" && idx < arr.length - 1) { var b = arr[idx]; arr[idx] = arr[idx + 1]; arr[idx + 1] = b; }
          if (op === "remove") arr.splice(idx, 1);
          setRefs(u, e.id, fid, d2, arr);
          break;
        }
        case "runrel": A.runRelease("You", arg || undefined); break;
        default: break;
      }
    } catch (err) { CX.fail(err); render(); }
  });

  // Drag-and-drop reordering for reference lists (cards carry data-dref="fieldId|index").
  var dragRef = null;
  function dref(ev) { return ev.target.closest ? ev.target.closest("[data-dref]") : null; }
  function clearOver() { Array.prototype.forEach.call(root.querySelectorAll(".ctf-ref.is-over,.ctf-ref.is-dragging"), function (n) { n.classList.remove("is-over", "is-dragging"); }); }
  root.addEventListener("dragstart", function (ev) {
    var c = dref(ev); if (!c) return;
    var p = c.getAttribute("data-dref").split("|");
    dragRef = { fid: p[0], i: parseInt(p[1], 10) };
    c.classList.add("is-dragging");
    try { ev.dataTransfer.effectAllowed = "move"; ev.dataTransfer.setData("text/plain", c.getAttribute("data-dref")); } catch (x) { /* ignore */ }
  });
  root.addEventListener("dragover", function (ev) {
    var c = dref(ev); if (!c || !dragRef) return;
    if (c.getAttribute("data-dref").split("|")[0] !== dragRef.fid) return;
    ev.preventDefault();
    try { ev.dataTransfer.dropEffect = "move"; } catch (x) { /* ignore */ }
    Array.prototype.forEach.call(root.querySelectorAll(".ctf-ref.is-over"), function (n) { if (n !== c) n.classList.remove("is-over"); });
    c.classList.add("is-over");
  });
  root.addEventListener("dragend", function () { dragRef = null; clearOver(); });
  root.addEventListener("drop", function (ev) {
    var c = dref(ev); if (!c || !dragRef) return;
    var p = c.getAttribute("data-dref").split("|"), to = parseInt(p[1], 10), from = dragRef.i, fid = dragRef.fid;
    ev.preventDefault(); dragRef = null; clearOver();
    if (p[0] !== fid || from === to) return;
    var u = UI(), id = curId(u), e = id ? store.getEntry(id) : null;
    if (!e) return;
    var d3 = TYPES[e.type].fields.filter(function (f) { return f.id === fid; })[0];
    if (!d3) return;
    var arr = refValue(e, d3), moved = arr.splice(from, 1)[0];
    arr.splice(to, 0, moved);
    try { setRefs(u, e.id, fid, d3, arr); } catch (err) { CX.fail(err); render(); }
  });

  root.addEventListener("input", function (ev) {
    var u = UI(), el = ev.target, fk = el.getAttribute && el.getAttribute("data-fk");
    if (el.hasAttribute && el.hasAttribute("data-mf") && u.modal && u.modal.v) { u.modal.v[el.getAttribute("data-mf")] = el.value; return; }
    if (el.hasAttribute && el.hasAttribute("data-field") && el.tagName !== "SELECT" && el.type !== "radio") {
      var key = el.getAttribute("data-eid") + "|" + el.getAttribute("data-loc") + "|" + el.getAttribute("data-field");
      u.draft[key] = { id: el.getAttribute("data-eid"), loc: el.getAttribute("data-loc"), field: el.getAttribute("data-field"), v: el.value };
      Array.prototype.forEach.call(root.querySelectorAll("[data-count]"), function (c) { if (c.getAttribute("data-count") === key) c.textContent = el.value.length + " characters"; });
      setSaveState(u); pushLive();
      clearTimeout(u.saveT); u.saveT = setTimeout(flushSave, 1200);
    } else if (fk === "list-q") { u.q = el.value; render(); }
    else if (fk === "modal-q" && u.modal) { u.modal.q = el.value; render(); }
  });

  root.addEventListener("change", function (ev) {
    var u = UI(), el = ev.target, sel = el.getAttribute && el.getAttribute("data-sel");
    try {
      if (el.hasAttribute && el.hasAttribute("data-field") && (el.tagName === "SELECT" || el.type === "radio")) {
        var key = el.getAttribute("data-eid") + "|" + el.getAttribute("data-loc") + "|" + el.getAttribute("data-field");
        u.draft[key] = { id: el.getAttribute("data-eid"), loc: el.getAttribute("data-loc"), field: el.getAttribute("data-field"), v: el.value };
        pushLive(); flushSave();
      } else if (sel === "locale") { flushSave(); CX.state.locale = el.value; CX.refresh(); }
      else if (sel === "lstatus") { u.status = el.value; render(); }
      else if (sel === "ltype") { u.type = el.value; render(); }
      else if (sel === "relsel" && u.modal) { u.modal.sel = el.value; render(); }
      else if (el.hasAttribute && el.hasAttribute("data-mf") && u.modal && u.modal.v) { u.modal.v[el.getAttribute("data-mf")] = el.value; }
      else if (sel === "mtype" && u.modal) { u.modal.type = el.value; render(); }
      else if (sel === "msort" && u.modal) { u.modal.sort = el.value; render(); }
    } catch (err) { CX.fail(err); }
  });

  root.addEventListener("keydown", function (ev) {
    var u = UI();
    if (ev.key === "Escape") {
      if (u.modal) { u.modal = null; render(); ev.stopPropagation(); }
      else if (u.menu) { u.menu = null; render(); }
    } else if ((ev.key === "Enter" || ev.key === " ") && ev.target.tagName === "TR" && ev.target.getAttribute("data-act") === "open") {
      ev.preventDefault(); leave(u); CX.state.selected = ev.target.getAttribute("data-arg"); u.stack = []; CX.refresh();
    }
  });

  // Called by the click-to-edit inspector inside the live storefront pane (see CX.patchWin opts.inspect).
  CX.inspectHandler = function (entryId) {
    var u = UI(), t = store.getEntry(entryId);
    flushSave();
    if (!t) { CX.toast("No entry for that section yet"); return; }
    u.view = "content"; u.stack = []; u.tab = "editor"; u.menu = null; u.modal = null; u.split = true;
    CX.state.selected = entryId; CX.state.highlight = entryId;
    CX.refresh(); CX.state.highlight = null;
    Array.prototype.forEach.call(root.querySelectorAll(".ctf-ecol"), function (c) { c.scrollTop = 0; });
    CX.toast("Editing " + titleOf(t));
  };
  // Called by the Storefront ribbon: open entry `id` in the editor with live preview on.
  CX.openEditor = function (id, from) {
    var u = UI();
    flushSave(); u.view = "content"; u.stack = []; u.tab = "editor"; u.split = true; u.menu = null; u.modal = null; u.from = from || null;
    CX.state.selected = id; CX.go("contentful"); CX.refresh();
  };
  CX.register("contentful", { label: "Contentful", order: 10, rootId: "contentful-root", layer: "content", render: render, badge: function () { return CX.store ? CX.store.pendingCount() : 0; } });
})();
