// ════════════════════════════════════════════════════════════════
//  MOCK CONTENT PROVIDER  (window.HOLO_CONTENT_MOCK)
//  In-memory stand-in for Contentful with the SAME interface Stage 2
//  promotes into builder/content-provider.js:
//    createModelIfMissing, upsertEntry (always a draft), requestReview,
//    approve, publish, addToRelease, schedule, runRelease, translate,
//    getPreview, listEntries, listReleases, timeline.
//  States: draft → inReview → approved → scheduled → published.
//  Commerce data (price / inventory) is NEVER stored — upsertEntry strips it
//  and the storefront joins it back in by SKU at render time.
//  Nothing here talks to a network; no credentials are involved.
// ════════════════════════════════════════════════════════════════
(function (global) {
  "use strict";

  var DEFAULT_LOCALE = "en-US";
  var LOCALES = [
    { id: "en-US", label: "English (US)" },
    { id: "es", label: "Español" },
  ];
  var STATUS_LABEL = {
    draft: "Draft",
    inReview: "Needs review",
    approved: "Ready to publish",
    scheduled: "Scheduled",
    published: "Published",
  };
  var BLOCKED = /^(price|originalprice|saleprice|compareatprice|inventory|stock|stocklevel|quantity|currency)$/i;

  function fld(id, label, localized, kind) {
    return { id: id, label: label, localized: !!localized, kind: kind || "text" };
  }
  var TYPES = {
    // Media asset referenced by a hero (Contentful "Image with Focal Point").
    ImageAsset: {
      label: "Image with focal point",
      fields: [fld("name", "Name"), fld("title", "Title"), fld("alt", "Alt text", true), fld("url", "URL"), fld("focalX", "Focal X"), fld("focalY", "Focal Y")],
    },
    HeroBanner: {
      label: "Hero banner",
      fields: [
        fld("name", "Name"),
        fld("heading", "Heading", true),
        fld("body", "Body", true, "textarea"),
        fld("ctaLabel", "CTA label", true),
        fld("ctaUrl", "CTA URL"),
        fld("secondaryCtaLabel", "Secondary CTA label", true),
        { id: "media", label: "Media", localized: false, kind: "ref", refTypes: ["ImageAsset"] },
        { id: "contentPosition", label: "Content Position", localized: false, kind: "grid", group: "presentation", required: true,
          options: ["top-left", "top-center", "top-right", "middle-left", "center", "middle-right", "bottom-left", "bottom-center", "bottom-right"],
          help: "Where the heading, body and buttons sit over the media." },
        { id: "mediaPosition", label: "Media Position", localized: false, kind: "select", group: "presentation", required: true, options: ["Full", "Left Half", "Right Half"],
          help: "Full spans the whole hero; a half leaves the other side as a solid text panel." },
        { id: "theme", label: "Theme", localized: false, kind: "select", group: "presentation", required: true, options: ["Primary", "Dark", "Light"] },
        { id: "size", label: "Size", localized: false, kind: "select", group: "presentation", required: true, options: ["Small", "Medium", "Large"] },
      ],
    },
    PromoBanner: {
      label: "Promo banner",
      fields: [fld("name", "Name"), fld("message", "Message", true), fld("ctaLabel", "CTA label", true), fld("ctaUrl", "CTA URL")],
    },
    ProductCollection: {
      label: "Product collection",
      fields: [fld("name", "Name"), fld("title", "Title", true), fld("items", "Items (ordered ProductRefs)", false, "refs")],
    },
    ProductRef: {
      label: "Product ref",
      // title = display name for items that have no catalog product yet. sku is
      // bound to an EXTERNAL commerce system through the App framework connector
      // (commerceSource records which one). Price and inventory are never stored
      // here; they are read from that system by SKU.
      fields: [fld("title", "Display name", true), fld("sku", "SKU (external)", false, "binding"), fld("marketingCopy", "Marketing copy", true, "textarea"),
        fld("badge", "Badge", true), fld("commerceSource", "Commerce source", false, "hidden")],
    },
    NavItem: {
      label: "Nav item",
      fields: [fld("label", "Label", true), fld("path", "Path"), fld("order", "Order")],
    },
    SiteSettings: {
      label: "Site settings",
      fields: [fld("brand", "Brand"), fld("primaryColor", "Primary color"), fld("logo", "Logo"), fld("tone", "Tone", true)],
    },
    // Page-level entry that links the hero + sections (what Contentful shows as
    // the "Home" landing page). `ref` = one linked entry, `refs` = ordered list.
    LandingPage: {
      label: "Landing page",
      fields: [
        fld("name", "Internal name"),
        fld("title", "Title", true),
        fld("slug", "Slug"),
        { id: "hero", label: "Hero", localized: false, kind: "ref", refTypes: ["HeroBanner"] },
        { id: "sections", label: "Sections", localized: false, kind: "refs", refTypes: ["ProductCollection", "PromoBanner", "ContentPage"] },
      ],
    },
    // Net-new page created from a "Create new content" AEO action. The default
    // storefront has no template for it, so it is stored but not rendered.
    ContentPage: {
      label: "Content page",
      fields: [fld("name", "Internal name"), fld("title", "Title", true), fld("slug", "Slug"), fld("summary", "Summary", true, "textarea"), fld("body", "Body", true, "textarea")],
    },
  };
  TYPES.ProductCollection.fields[2].refTypes = ["ProductRef"];

  function clone(v) { return v == null ? v : JSON.parse(JSON.stringify(v)); }
  function fieldDef(type, id) {
    var t = TYPES[type];
    return t && t.fields.filter(function (f) { return f.id === id; })[0];
  }

  function create() {
    var s = {
      modelReady: false,
      entries: [],
      releases: [],
      events: [],
      listeners: [],
      translations: {},
      clockOffset: 0,
      callHook: null,
      seq: 0,
    };

    function now() { return Date.now() + s.clockOffset; }
    function emit(kind) { s.listeners.forEach(function (fn) { try { fn(kind); } catch (e) { /* listener errors never break the store */ } }); }
    function log(actor, type, entry, text) {
      s.events.unshift({ id: "ev" + (++s.seq), at: now(), actor: actor || "You", type: type, entryId: entry ? entry.id : null, text: text });
    }
    function call(name, args, result) {
      if (s.callHook) { try { s.callHook("contentful." + name, args, result); } catch (e) { /* ignore */ } }
      return result;
    }
    function get(id) { return s.entries.filter(function (e) { return e.id === id; })[0] || null; }
    function release(id) { return s.releases.filter(function (r) { return r.id === id; })[0] || null; }
    function titleOf(e) {
      if (!e) return "";
      if (e.label) return e.label;
      var f = e.fields || {};
      var v = f.name || f.label || f.title || f.sku;
      return (v && (v[DEFAULT_LOCALE] || v["*"])) || e.id;
    }
    function isDirty(e) {
      return !e.published || JSON.stringify(e.fields) !== JSON.stringify(e.published.fields);
    }
    function dropFromRelease(e) {
      if (!e.releaseId) return;
      var r = release(e.releaseId);
      if (r) r.entryIds = r.entryIds.filter(function (x) { return x !== e.id; });
      e.releaseId = null;
    }

    var api = {
      DEFAULT_LOCALE: DEFAULT_LOCALE,
      LOCALES: LOCALES,
      STATUS_LABEL: STATUS_LABEL,
      TYPES: TYPES,
      fieldDef: fieldDef,
      titleOf: titleOf,
      isDirty: isDirty,

      on: function (fn) { s.listeners.push(fn); },
      setCallHook: function (fn) { s.callHook = fn || null; },
      registerTranslations: function (map) { Object.assign(s.translations, map || {}); },
      reset: function () {
        s.entries = []; s.releases = []; s.events = []; s.clockOffset = 0; s.seq = 0; s.modelReady = false;
        emit("reset");
      },

      // Whole-store snapshot (plain JSON) and its inverse. Used by CX_SYNC for
      // persistence + cross-tab sync; listeners, the call hook and the
      // translation dictionary are NOT part of it (they come from layer data).
      serialize: function () {
        return clone({ v: 1, modelReady: s.modelReady, entries: s.entries, releases: s.releases, events: s.events,
          clockOffset: s.clockOffset, seq: s.seq, locales: LOCALES });
      },
      hydrate: function (st) {
        if (!st || typeof st !== "object" || !Array.isArray(st.entries)) return false;
        st = clone(st);
        s.modelReady = !!st.modelReady;
        s.entries = st.entries;
        s.releases = Array.isArray(st.releases) ? st.releases : [];
        s.events = Array.isArray(st.events) ? st.events : [];
        s.clockOffset = +st.clockOffset || 0;
        s.seq = +st.seq || 0;
        if (Array.isArray(st.locales) && st.locales.length) setLocales(st.locales);
        emit("hydrate");
        return true;
      },

      // Idempotent: a second call is a no-op and reports created:false.
      createModelIfMissing: function () {
        var created = !s.modelReady;
        s.modelReady = true;
        if (created) log("System", "model", null, "Content model created: " + Object.keys(TYPES).join(", "));
        return call("createModelIfMissing", {}, { created: created, types: Object.keys(TYPES) });
      },

      // Baseline import: creates an entry already published at v1 and writes no
      // event, so seeding the store from the storefront doesn't flood the log.
      seedPublished: function (spec) {
        if (!TYPES[spec.type]) throw new Error("Unknown content type: " + spec.type);
        var e = { id: spec.id, type: spec.type, label: spec.label || "", fields: {}, published: null, status: "published", version: 1, releaseId: null, updatedAt: now() };
        Object.keys(spec.fields || {}).forEach(function (k) {
          if (BLOCKED.test(k) || !fieldDef(spec.type, k)) return;
          var v = spec.fields[k];
          e.fields[k] = {};
          e.fields[k][DEFAULT_LOCALE] = clone(v);
        });
        e.published = { fields: clone(e.fields), version: 1, at: now() };
        s.entries.push(e);
        emit("entry");
        return e;
      },
      note: function (actor, text) { log(actor, "note", null, text); emit("entry"); },

      // Always lands as a draft. Values may be a plain string (default locale)
      // or a { locale: value } map. Commerce fields are stripped.
      upsertEntry: function (spec) {
        spec = spec || {};
        if (!TYPES[spec.type]) throw new Error("Unknown content type: " + spec.type);
        var e = spec.id ? get(spec.id) : null;
        var stripped = [];
        if (!e) {
          e = { id: spec.id || (spec.type.toLowerCase() + "-" + (++s.seq)), type: spec.type, label: spec.label || "", fields: {}, published: null, status: "draft", version: 0, releaseId: null, updatedAt: now() };
          s.entries.push(e);
        }
        if (spec.label) e.label = spec.label;
        Object.keys(spec.fields || {}).forEach(function (k) {
          if (BLOCKED.test(k)) { stripped.push(k); return; }
          var def = fieldDef(spec.type, k);
          if (!def) return;
          var v = spec.fields[k];
          var cur = e.fields[k] || (e.fields[k] = {});
          if (v !== null && typeof v === "object" && !Array.isArray(v)) {
            Object.keys(v).forEach(function (loc) { cur[loc] = clone(v[loc]); });
          } else {
            cur[DEFAULT_LOCALE] = clone(v);
          }
        });
        dropFromRelease(e);
        e.status = "draft";
        e.updatedAt = now();
        log(spec.actor, "draft", e, (spec.actor || "You") + " saved draft of “" + titleOf(e) + "”" +
          (stripped.length ? " (stripped commerce fields: " + stripped.join(", ") + ")" : ""));
        emit("entry");
        return call("upsertEntry", { id: e.id, type: e.type, fields: Object.keys(spec.fields || {}) }, e);
      },

      requestReview: function (id, actor) {
        var e = get(id);
        if (!e || e.status !== "draft") throw new Error("Only a draft can be sent for review.");
        e.status = "inReview"; e.updatedAt = now();
        log(actor, "review", e, "Review requested for “" + titleOf(e) + "”");
        emit("entry");
        return call("requestReview", { id: id }, e);
      },

      approve: function (id, actor) {
        var e = get(id);
        if (!e || e.status !== "inReview") throw new Error("Only an entry in review can be approved.");
        e.status = "approved"; e.updatedAt = now();
        log(actor, "approve", e, "“" + titleOf(e) + "” approved — ready to publish");
        emit("entry");
        return call("approve", { id: id }, e);
      },

      // Cancels the approval workflow: an entry in review / approved goes back
      // to "In Progress" (draft). Scheduled and published entries are untouched.
      cancelWorkflow: function (id, actor) {
        var e = get(id);
        if (!e || (e.status !== "inReview" && e.status !== "approved")) throw new Error("There is no active workflow to cancel.");
        e.status = "draft"; e.updatedAt = now();
        log(actor, "draft", e, "Workflow cancelled for “" + titleOf(e) + "” — back to In Progress");
        emit("entry");
        return call("cancelWorkflow", { id: id }, e);
      },

      publish: function (id, actor) {
        var e = get(id);
        if (!e || (e.status !== "approved" && e.status !== "scheduled")) throw new Error("Approve the entry before publishing.");
        e.version += 1;
        e.published = { fields: clone(e.fields), version: e.version, at: now() };
        dropFromRelease(e);
        e.status = "published"; e.updatedAt = now();
        log(actor, "publish", e, "“" + titleOf(e) + "” published (v" + e.version + ")");
        emit("entry");
        return call("publish", { id: id }, e);
      },

      // Slack / MCP entry point: create a net-new product item as an UNPUBLISHED
      // draft and place it in a collection (default: the homepage "collection",
      // at the start). spec: { name (required), marketingCopy, badge, sku,
      // collectionId, position: "start"|"end", actor }. Both the new ProductRef
      // and the collection land as drafts; nothing goes live until approved and
      // published. Returns { product, collection }.
      createDraftProduct: function (spec) {
        spec = spec || {};
        var name = String(spec.name || "").trim();
        if (!name) throw new Error("A product name is required.");
        var coll = get(spec.collectionId || "collection");
        if (!coll || coll.type !== "ProductCollection") throw new Error("Unknown product collection.");
        var f = { title: name, marketingCopy: spec.marketingCopy || "", badge: spec.badge || "New" };
        if (spec.sku) f.sku = spec.sku;
        var prod = api.upsertEntry({ type: "ProductRef", fields: f, actor: spec.actor });
        var cur = ((coll.fields.items && coll.fields.items[DEFAULT_LOCALE]) || []).filter(function (x) { return x !== prod.id; });
        if (spec.position === "end") cur.push(prod.id); else cur.unshift(prod.id);
        api.upsertEntry({ id: coll.id, type: coll.type, fields: { items: cur }, actor: spec.actor });
        return call("createDraftProduct", { name: name, collectionId: coll.id }, { product: prod, collection: coll });
      },

      listReleases: function () { return s.releases.slice(); },
      createRelease: function (name, dateISO) {
        var r = { id: "rel-" + (++s.seq), name: name, date: dateISO, status: "scheduled", entryIds: [], ranAt: null };
        s.releases.push(r);
        log("You", "release", null, "Release “" + name + "” created for " + new Date(dateISO).toDateString());
        emit("release");
        return call("createRelease", { name: name, date: dateISO }, r);
      },
      addToRelease: function (entryId, releaseId, actor) {
        var e = get(entryId), r = release(releaseId);
        if (!e || !r) throw new Error("Unknown entry or release.");
        if (e.status !== "approved") throw new Error("Only approved entries can join a release.");
        if (r.status === "published") throw new Error("That release already ran.");
        r.entryIds.push(e.id); e.releaseId = r.id; e.status = "scheduled"; e.updatedAt = now();
        log(actor, "schedule", e, "“" + titleOf(e) + "” added to release “" + r.name + "”");
        emit("entry");
        return call("addToRelease", { entryId: entryId, releaseId: releaseId }, r);
      },
      schedule: function (releaseId, dateISO, actor) {
        var r = release(releaseId);
        if (!r) throw new Error("Unknown release.");
        r.date = dateISO;
        log(actor, "release", null, "Release “" + r.name + "” scheduled for " + new Date(dateISO).toDateString());
        emit("release");
        return call("schedule", { releaseId: releaseId, date: dateISO }, r);
      },
      // Demo clock: jumps "now" forward to the release date, then publishes
      // every scheduled entry in it — so the money moment can happen live.
      runRelease: function (releaseId, actor) {
        var r = release(releaseId);
        if (!r) throw new Error("Unknown release.");
        if (r.status === "published") throw new Error("That release already ran.");
        var ids = r.entryIds.slice();
        if (!ids.length) throw new Error("The release has no entries yet.");
        var due = new Date(r.date).getTime();
        if (due > now()) s.clockOffset += due - now();
        ids.forEach(function (id) {
          var e = get(id);
          if (!e) return;
          e.version += 1;
          e.published = { fields: clone(e.fields), version: e.version, at: now() };
          e.releaseId = null; e.status = "published"; e.updatedAt = now();
          log(actor, "publish", e, "“" + titleOf(e) + "” published by release “" + r.name + "” (v" + e.version + ")");
        });
        r.status = "published"; r.ranAt = now(); r.entryIds = ids;
        log(actor, "release", null, "Release “" + r.name + "” ran (demo clock fast-forwarded) — " + ids.length + " entr" + (ids.length === 1 ? "y" : "ies") + " published");
        emit("release");
        return call("runRelease", { releaseId: releaseId }, r);
      },

      // Mock "Translate with AI": fills ONLY missing target-locale values of
      // localized fields, from the registered fixture dictionary. Anything
      // outside the dictionary gets a clearly-marked machine draft.
      translate: function (entryId, locale, actor) {
        var e = get(entryId);
        if (!e) return Promise.reject(new Error("Unknown entry."));
        return new Promise(function (resolve) {
          setTimeout(function () {
            var changed = [];
            TYPES[e.type].fields.forEach(function (def) {
              if (!def.localized) return;
              var m = e.fields[def.id];
              var src = m && m[DEFAULT_LOCALE];
              if (!src || (m[locale] != null && m[locale] !== "")) return;
              m[locale] = s.translations[src] || ("[machine draft] " + src);
              changed.push(def.id);
            });
            if (changed.length) {
              dropFromRelease(e);
              e.status = "draft"; e.updatedAt = now();
              log(actor, "translate", e, (actor || "You") + " translated “" + titleOf(e) + "” → " + locale + " (" + changed.join(", ") + ")");
              emit("entry");
            }
            resolve(call("translate", { entryId: entryId, locale: locale }, { entry: e, changed: changed }));
          }, 900);
        });
      },

      getEntry: get,
      listEntries: function () { return s.entries.slice(); },
      pendingCount: function () { return s.entries.filter(function (e) { return e.published && isDirty(e); }).length; },
      timeline: function () { return s.events.slice(); },
      now: now,

      // Resolve a field for a mode + locale. Published mode reads the
      // published snapshot only; preview reads the working draft. A localized
      // field with no value in the locale falls back to the default locale,
      // exactly as Contentful's delivery API does.
      resolve: function (entry, fieldId, mode, locale) {
        var src = mode === "published" ? (entry.published && entry.published.fields) : entry.fields;
        if (!src) return null;
        var m = src[fieldId];
        if (!m) return null;
        var def = fieldDef(entry.type, fieldId);
        if (def && def.localized && locale !== DEFAULT_LOCALE && m[locale] != null && m[locale] !== "") {
          return { value: clone(m[locale]), fellBack: false, locale: locale };
        }
        return { value: clone(m[DEFAULT_LOCALE]), fellBack: !!(def && def.localized && locale !== DEFAULT_LOCALE), locale: DEFAULT_LOCALE };
      },

      getPreview: function (opts) {
        opts = opts || {};
        var mode = opts.mode === "preview" ? "preview" : "published";
        var locale = opts.locale || DEFAULT_LOCALE;
        var fallbacks = {};
        function pick(e) {
          var out = {};
          TYPES[e.type].fields.forEach(function (def) {
            var r = api.resolve(e, def.id, mode, locale);
            if (!r) return;
            out[def.id] = r.value;
            if (r.fellBack) (fallbacks[e.id] = fallbacks[e.id] || []).push(def.id);
          });
          out.id = e.id;
          out._label = e.label || "";
          return out;
        }
        function visible(e) { return mode === "preview" ? true : !!e.published; }
        var all = s.entries.filter(visible);
        function ofType(t) { return all.filter(function (e) { return e.type === t; }).map(pick); }
        var navs = ofType("NavItem").sort(function (a, b) { return (+a.order || 0) - (+b.order || 0); });
        var refs = {};
        all.filter(function (e) { return e.type === "ProductRef"; }).forEach(function (e) { var p = pick(e); refs[e.id] = p; });
        var colls = ofType("ProductCollection").map(function (c) {
          c.refs = (c.items || []).map(function (id) { return refs[id]; }).filter(Boolean);
          return c;
        });
        // Hero: resolve its media reference to { id, url, alt } (null if unset / not visible).
        // The landing page's hero link decides which banner shows (so removing the
        // reference removes the hero, and a newly linked banner takes its place).
        var lp = ofType("LandingPage")[0] || null;
        var heroes = ofType("HeroBanner");
        var hero = lp ? (heroes.filter(function (h) { return h.id === lp.hero; })[0] || null) : (heroes[0] || null);
        if (hero) {
          var mEntry = hero.media ? all.filter(function (e) { return e.id === hero.media && e.type === "ImageAsset"; })[0] : null;
          if (mEntry) {
            var mp = pick(mEntry);
            hero.media = { id: mEntry.id, url: mp.url || "", alt: mp.alt || "" };
          } else hero.media = null;
        }
        return {
          mode: mode, locale: locale,
          hero: hero,
          promo: ofType("PromoBanner")[0] || null,
          nav: navs,
          collections: colls,
          settings: ofType("SiteSettings")[0] || null,
          fallbacks: fallbacks,
        };
      },
    };
    return api;
  }

  // Replaces the locale list in place (so every holder of M.LOCALES sees it). en-US stays first/default.
  function setLocales(list) {
    var out = [{ id: DEFAULT_LOCALE, label: "English (US)" }];
    (Array.isArray(list) ? list : []).forEach(function (l) {
      if (l && l.id && String(l.id) !== DEFAULT_LOCALE && !out.some(function (x) { return x.id === String(l.id); })) out.push({ id: String(l.id), label: String(l.label || l.id) });
    });
    if (out.length < 2) out.push({ id: "es", label: "Español" });
    LOCALES.length = 0; out.forEach(function (l) { LOCALES.push(l); });
    return LOCALES;
  }
  // ── CX_SYNC: opt-in persistence + cross-tab sync for one store ──
  // Snapshot envelope: { v, t, src, store, extra }. Every local change bumps v and writes the
  // whole envelope to localStorage["cxsync:"+key] and posts it on BroadcastChannel("cxsync:"+key);
  // other tabs also see it through the 'storage' event. Newest (v, then t, then src) wins; a remote
  // snapshot is applied with `applying` set so it never echoes back. Works on file:// (separate
  // tabs in one folder share localStorage + BroadcastChannel).
  function syncOpen(store, o) {
    o = o || {};
    var key = String(o.key || "cx-demo"), skey = "cxsync:" + key;
    var ls = o.storage || (function () { try { return global.localStorage; } catch (e) { return null; } })();
    var tab = "t" + Math.random().toString(36).slice(2, 9);
    var cur = { v: 0, t: 0, src: "" }, applying = false, timer = null, dirty = false, bc = null;
    var readOnly = !!o.readOnly;

    // Last write wins by wall clock (one machine, so no skew), then version, then tab id as a stable tiebreak.
    function newer(a, b) { return a.t > b.t || (a.t === b.t && (a.v > b.v || (a.v === b.v && String(a.src) > String(b.src)))); }
    function valid(x) { return !!(x && typeof x === "object" && typeof x.v === "number" && x.store && Array.isArray(x.store.entries)); }
    function apply(snap) {
      applying = true;
      try { store.hydrate(snap.store); } finally { applying = false; }
      cur = { v: snap.v, t: snap.t || 0, src: snap.src || "" };
      if (o.onRemote) { try { o.onRemote(snap); } catch (e) { /* UI errors never break sync */ } }
    }
    function write() {
      timer = null; dirty = false;
      cur = { v: cur.v + 1, t: Date.now(), src: tab };
      var snap = { v: cur.v, t: cur.t, src: tab, store: store.serialize(), extra: o.getExtra ? o.getExtra() : null };
      try { if (ls) ls.setItem(skey, JSON.stringify(snap)); } catch (e) { if (global.console) console.warn("[cx-sync] could not persist", e); }
      try { if (bc) bc.postMessage(snap); } catch (e) { /* channel closed */ }
      return snap;
    }
    function flush() { timer = null; if (dirty && !readOnly) return write(); return null; }
    // Debounce on a microtask (not a timer): background tabs throttle timers to >=1s, which would delay cross-tab sync.
    function schedule() { if (readOnly) return; dirty = true; if (!timer) { timer = true; Promise.resolve().then(function () { if (timer) flush(); }); } }
    function handle(snap) {
      if (!valid(snap) || snap.src === tab) return false;
      if (dirty && !readOnly) { cur.v = Math.max(cur.v, snap.v); flush(); return false; }   // our pending edit is newer (it was made after we last synced): it wins
      if (!newer(snap, cur)) return false;
      apply(snap);
      return true;
    }
    function read() {
      try { var raw = ls && ls.getItem(skey); var x = raw ? JSON.parse(raw) : null; return valid(x) ? x : null; } catch (e) { return null; }
    }

    if (o.channel !== false && typeof global.BroadcastChannel === "function") {
      try { bc = new global.BroadcastChannel(skey); bc.onmessage = function (e) { handle(e.data); }; } catch (e) { bc = null; }
    }
    if (global.addEventListener) {
      global.addEventListener("storage", function (e) {
        if (e.key !== skey || !e.newValue) return;
        try { handle(JSON.parse(e.newValue)); } catch (x) { /* bad payload */ }
      });
      global.addEventListener("pagehide", function () { flush(); });
    }
    store.on(function () { if (!applying) schedule(); });

    return {
      key: key, storageKey: skey, tabId: tab,
      version: function () { return cur.v; },
      // Adopt the persisted snapshot (if any). Returns it, or null when none exists.
      restore: function () { var snap = read(); if (!snap) return null; apply(snap); return snap; },
      commit: function () { dirty = true; return write(); },   // write now (bumps v)
      touch: schedule,                                          // extra changed (view, sent): write soon
      // Run fn (e.g. baseline seeding) without it counting as a user change.
      quiet: function (fn) { var was = applying; applying = true; try { return fn(); } finally { applying = was; } },
      // Forget the persisted snapshot (this tab keeps its in-memory state until the next commit).
      clear: function () { try { if (ls) ls.removeItem(skey); } catch (e) { /* ignore */ } },
      handle: handle, flush: flush, read: read,
      close: function () { if (bc) { try { bc.close(); } catch (e) { /* ignore */ } bc = null; } }
    };
  }

  global.CX_SYNC = { open: syncOpen };
  global.HOLO_CONTENT_MOCK = { create: create, DEFAULT_LOCALE: DEFAULT_LOCALE, LOCALES: LOCALES, STATUS_LABEL: STATUS_LABEL, setLocales: setLocales };
})(window);
