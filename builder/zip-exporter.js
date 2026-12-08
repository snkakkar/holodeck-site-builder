// ════════════════════════════════════════════════════════════════
//  ZIP EXPORTER
//  Packages a ready-to-run holodeck demo folder into a single .zip.
//
//  Why no JSZip? We don't want to vendor a 90KB library or rely on
//  a CDN. ZIP supports a "store" (uncompressed) mode that's a few
//  dozen lines of code and produces archives every standard tool
//  reads. We use that.
//
//  Public API:
//    HOLO_ZIP.downloadCompleteDemoZip(state)
//    HOLO_ZIP.buildDemoZipPayload(state)  → { files: [{path, content}] }
//    HOLO_ZIP.encodeZip(files)            → Blob
//    HOLO_ZIP.safeSlug(value)
// ════════════════════════════════════════════════════════════════

(function (global) {
  "use strict";

  const CONFIG  = global.HOLO_CONFIG;
  const PREVIEW = global.HOLO_PREVIEW;
  const ADAPTER = global.HOLO_ADAPTER;
  const CLAUDE_MODIFY = global.HOLO_CLAUDE_MODIFY;
  const STORE   = global.HOLO_STORE;

  // GCS-hosted AI images expire 7 days after a signed URL is minted. An
  // exported deck bakes the URLs in, so we re-sign immediately before
  // building the payload to hand the SE the full 7-day window, and stamp
  // the expiry into the deck config (see buildExportMeta) so the deck can
  // surface a "re-export" banner once they lapse.
  const SIGNED_URL_TTL_MS = 7 * 24 * 60 * 60 * 1000;

  // ── /demo template manifest ─────────────────────────────────
  // Source-of-truth list of files we ship in the polished export.
  // Path is the location both inside the builder server (where we
  // fetch from) and inside the exported ZIP (where they end up).
  // Listed verbatim so the polished demo *is* the /demo folder —
  // no string-baked duplicate of the template that could drift.
  const DEMO_TEMPLATE_FILES = [
    // Entry + runnable shell
    { src: "../demo/index.html",                         dest: "demo/index.html",                         kind: "text" },
    { src: "../demo/demo-holodeck-unified.html",         dest: "demo/demo-holodeck-unified.html",         kind: "text" },
    { src: "../demo/DEMO-TEMPLATE-HOLODECK.md",          dest: "demo/DEMO-TEMPLATE-HOLODECK.md",          kind: "text", optional: true },

    // Stylesheets — the full polished design system
    { src: "../demo/styles/tokens.css",                  dest: "demo/styles/tokens.css",                  kind: "text" },
    { src: "../demo/styles/base.css",                    dest: "demo/styles/base.css",                    kind: "text" },
    { src: "../demo/styles/nav.css",                     dest: "demo/styles/nav.css",                     kind: "text", optional: true },
    { src: "../demo/styles/deck.css",                    dest: "demo/styles/deck.css",                    kind: "text", optional: true },
    { src: "../demo/styles/slides.css",                  dest: "demo/styles/slides.css",                  kind: "text" },
    { src: "../demo/styles/components.css",              dest: "demo/styles/components.css",              kind: "text" },
    { src: "../demo/styles/animations.css",              dest: "demo/styles/animations.css",              kind: "text" },
    { src: "../demo/styles/demo-theme.css",              dest: "demo/styles/demo-theme.css",              kind: "text" },
    // Config-driven Salesforce console/CRM screen slide types (screenFlow /
    // screenActOpener). Non-optional: it's a shipped part of the template now,
    // and a deck with a console screen but no screens.css exports unstyled —
    // failing the export loudly beats shipping a broken deck silently.
    { src: "../demo/styles/screens.css",                 dest: "demo/styles/screens.css",                 kind: "text" },

    // Runtime JS
    // Shared copy generators — the builder's single source (HOLO_SHARED).
    // Bundled so the exported deck derives slide copy the same way the
    // Step 8 preview does. Loaded before demo-deck-renderer.js.
    { src: "holodeck-shared.js",                         dest: "demo/js/holodeck-shared.js",              kind: "text" },
    { src: "../demo/js/holodeck-render.js",              dest: "demo/js/holodeck-render.js",              kind: "text" },
    { src: "../demo/js/demo-deck-renderer.js",           dest: "demo/js/demo-deck-renderer.js",           kind: "text" },
    { src: "../demo/js/dom-utils.js",                    dest: "demo/js/dom-utils.js",                    kind: "text", optional: true },
    { src: "../demo/js/navigation.js",                   dest: "demo/js/navigation.js",                   kind: "text", optional: true },

    // Device-frame assets the demo renders into
    { src: "../demo/assets/iPhone16Pro_FRAME.png",       dest: "demo/assets/iPhone16Pro_FRAME.png",       kind: "binary" },
    { src: "../demo/assets/macbook-transparent.png",     dest: "demo/assets/macbook-transparent.png",     kind: "binary" },
    { src: "../demo/assets/sf-icon.png",                 dest: "demo/assets/sf-icon.png",                 kind: "binary", optional: true },
  ];

  // Retail CAB template file list, derived from compact lists instead of 55
  // hand-written rows. test/brand-loader-sync.test.mjs fails when a file in
  // demo-apps/retail-cab isn't registered here (so a new template file can't
  // silently never ship). Add new files to the matching list below.
  function retailCabTemplateFiles() {
    const base = "../demo-apps/retail-cab/";
    const styledLooks = ["bold-color", "bridal-moments", "coastal-grandmother", "denim-and-boots", "festival-ready", "mob-wife", "quiet-luxury", "ranch-ready", "rodeo-chic", "turquoise-and-fringe", "y2k-revival"];
    const textFiles = [
      "css/styles.css", "index.html",
      "js/birthday-promo.js", "js/brand-config.js", "js/orders.js", "js/persona.js", "js/products.json", "js/router.js",
      "js/search-engine.js", "js/search-overlay.js", "js/tour.js", "js/views.js", "js/web-curation-component.js",
    ];
    const files = [];
    // Stock Cavender's photos (skipped on generated exports; see isStockRetailCabImage).
    styledLooks.forEach(function (look) {
      [1, 2, 3].forEach(function (n) { files.push("images/styled/" + look + "-" + n + ".jpg"); });
    });
    const out = files.map(function (f) { return { src: base + f, dest: f, kind: "binary" }; });
    textFiles.forEach(function (f) { out.push({ src: base + f, dest: f, kind: "text" }); });
    return out;
  }

  // ── CX layers export sources (single source of truth) ────────
  // Files inlined into the standalone AEO_REPORT.html (LAYER_CONTRACT 5.2).
  // contentful-seed.js doubles as the entry deriver for BrandConfig.content.
  // test/cx-export.test.mjs fails if a listed file is missing.
  const CX_PREVIEW_DIR = "../demo-apps/cx-layers-preview/";
  function cxReportSourceFiles() {
    const d = CX_PREVIEW_DIR;
    return [
      { src: "../builder/styles/tokens.css", kind: "css" },
      { src: d + "preview.css",       kind: "css" },
      { src: d + "cx-shell.css",      kind: "css" },
      { src: d + "palmata.css",       kind: "css" },
      { src: d + "contentful-seed.js", kind: "js" },
      { src: d + "aeo-core.js",       kind: "js" },
      { src: d + "cx-core.js",        kind: "js" },
      { src: d + "palmata-ui.js",     kind: "js" },
      { src: d + "aeo-standalone.js", kind: "js" },
    ];
  }

  // Support files of the full interactive layers page. The page itself is
  // <root>apps/retailCab/layers.html (next to the storefront's index.html so every
  // relative URL in the embedded storefront resolves exactly as it does there);
  // these live in <root>apps/retailCab/cx/. Which scripts load is decided per
  // export from the layers present (see generateLayersPageHtml); demo-* /
  // aeo-sample / aeo-standalone are demo-mode/report-only and are not shipped.
  function cxLayersSourceFiles() {
    const d = CX_PREVIEW_DIR;
    return ["index.html", "cx-core.js", "mock-content.js", "contentful-seed.js", "contentful-ui.js",
      "slack-ui.js", "palmata-ui.js", "palmata-bridge.js", "aeo-core.js", "cx-satellite.js", "app-shell.html",
      "contentful.css", "slack.css", "palmata.css", "cx-shell.css", "preview.css"]
      .map(function (n) { return { src: d + n, dest: n }; })
      .concat([{ src: "../builder/styles/tokens.css", dest: "tokens.css" }]);
  }

  // ── Demo-app template manifests (R5) ─────────────────────────
  // The opt-in demo apps (clienteling, retailCab) live in /demo-apps.
  // Each is a self-contained static folder. On export we copy every file
  // verbatim EXCEPT its stock app-config.js: that file mixes the per-
  // customer data object (window.APP_CONFIG = {…}) with runtime helpers
  // (money/productById/getBottleSVG/productImage/applyBrandColors…). We
  // regenerate the data object from the project (HOLO_APPGEN.toConfigJs)
  // and graft it onto the stock file's preserved helper tail — see
  // buildAppConfigJs. `dest` is the path INSIDE the app's export folder;
  // buildAppPayload roots it under apps/<appId>/.
  const APP_TEMPLATE_FILES = {
    clienteling: {
      configName: "app-config.js",
      files: [
        { src: "../demo-apps/clienteling/index.html",    dest: "index.html",    kind: "text" },
        { src: "../demo-apps/clienteling/styles.css",    dest: "styles.css",    kind: "text" },
        { src: "../demo-apps/clienteling/app-config.js", dest: "app-config.js", kind: "text" },
        { src: "../demo-apps/clienteling/agentforce.js", dest: "agentforce.js", kind: "text" },
        { src: "../demo-apps/clienteling/app.js",        dest: "app.js",        kind: "text" },
      ],
    },
    // Retail CAB doesn't fit the single-configName/window.money convention
    // above: it has TWO data files (js/brand-config.js + js/products.json),
    // neither with a helper tail to graft onto, plus generated photos that
    // need baking to local files so they don't expire. No `configName` —
    // buildAppPayload dispatches this id to buildRetailCabAppPayload instead.
    retailCab: {
      files: retailCabTemplateFiles(),
    },
  };

  // Human-facing metadata for the root hub index + README.
  const APP_META = {
    clienteling: { name: "Clienteling",       blurb: "Store-associate concierge — unified guest view, live coaching, and event prep." },
    retailCab:   { name: "Connected Storefront", blurb: "AI-generated retail storefront — catalog, styled looks, and an AI shopping stylist. Covers intent-aware search, D360, Agentforce, personalization, and Commerce Cloud-style checkout." },
  };

  // ─── Public entry point ──────────────────────────────────────
  // The polished export is async because it fetches the /demo/
  // template files from the same origin the builder is served from.
  // If fetch fails (file:// open of the builder, or /demo unavailable),
  // we fall back to the legacy generator-based ZIP so the SE always
  // gets *something*.
  // Optional opts.onProgress(fraction 0..1, label) lets the builder show a
  // progress bar. Milestones are real (template fetched, each photo baked,
  // zip encoded) so the bar never claims progress that didn't happen.
  let _onProgress = null;
  // Optional opts.signal (AbortSignal) lets the builder cancel mid-export:
  // in-flight fetches abort, and we re-check at each stage so a cancelled
  // export never reaches the download step.
  let _signal = null;
  // Remote images that could not be baked into the ZIP during this export
  // (they keep expiring signed URLs). Reset per export; surfaced to the user.
  let _bakeFailures = [];
  function isCancelled() { return !!(_signal && _signal.aborted); }
  function assertNotCancelled() {
    if (isCancelled()) {
      const e = new Error("Export cancelled");
      e.name = "AbortError";
      e.cancelled = true;
      throw e;
    }
  }
  function report(fraction, label) {
    try { if (_onProgress) _onProgress(fraction, label); } catch (e) { /* UI only */ }
  }
  function downloadCompleteDemoZip(state, opts) {
    _onProgress = (opts && typeof opts.onProgress === "function") ? opts.onProgress : null;
    _signal = (opts && opts.signal) || null;
    _bakeFailures = [];
    report(0.03, "Preparing files…");
    return buildDemoZipPayload(state).then(function (payload) {
      assertNotCancelled();
      report(0.9, "Packaging ZIP…");
      const blob = encodeZip(payload.files);
      report(1, "Starting download…");
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "holodeck-" + safeSlug(state) + ".zip";
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 250);
      _onProgress = null;
      _signal = null;
      payload.bakeFailures = _bakeFailures.slice();
      return payload;
    }, function (err) { _onProgress = null; _signal = null; throw err; });
  }

  // ─── Build the file list to put into the ZIP ─────────────────
  // Builds the export payload by fetching the live /demo/ template
  // files and swapping in the builder's adapted config. This is the
  // ONLY supported path: it bundles the real demo-deck-renderer.js +
  // holodeck-shared.js + demo CSS, so the exported deck renders exactly
  // like the Step-8 preview ("Builder preview == exported demo").
  //
  // It does NOT silently fall back to the legacy generator: that
  // generator is a stale fork missing the current layouts and the demo
  // stylesheets, so a fallback ZIP looks broken on open. If the template
  // can't be fetched (builder opened over file://, or /demo unreachable),
  // we reject with an actionable message so the SE fixes the cause
  // instead of shipping a broken deck.
  function buildDemoZipPayload(state) {
    const slug = safeSlug(state);
    const root = "holodeck-" + slug + "/";
    // Re-sign any "gcs:" asset tokens into fresh signed URLs so the deck
    // embeds the longest-lived links possible. signAssets never rejects;
    // unsignable tokens are left in place and simply won't render.
    _cxExport = null;
    const signed = (STORE && STORE.signAssets)
      ? STORE.signAssets(state).catch(function () { return state; })
      : Promise.resolve(state);
    return signed.then(function () {
      return tryFetchPolishedTemplate();
    }).then(function (templateFiles) {
      if (!templateFiles) {
        throw new Error(
          "Export needs the builder served over http:// so it can bundle the " +
          "/demo template (you appear to be on file://, or /demo is unreachable). " +
          "From the project root run: python3 -m http.server 8000 — then open " +
          "http://localhost:8000/builder/index.html and export again."
        );
      }
      assertNotCancelled();
      report(0.15, "Fetching app files…");
      const payload = buildPolishedPayload(state, slug, root, templateFiles);
      // Fetch + package each enabled+generated companion app, then fold
      // their files (and a root hub index) into the same payload.
      const appIds = enabledAppIds(state);
      if (!appIds.length) return payload;
      return Promise.all(appIds.map(function (id) {
        return fetchAppTemplate(id, state)
          .then(function (files) { return { id: id, files: files }; })
          .catch(function (err) {
            if (typeof console !== "undefined" && console.warn) {
              console.warn("[holo] Skipping app '" + id + "' in export — template fetch failed:", err && err.message);
            }
            return null;   // one bad app never aborts the whole export
          });
      })).then(function (fetched) {
        assertNotCancelled();
        // buildAppPayload can be async (retailCab bakes remote images into
        // local files) — always treat its result as a promise.
        const packagedIds = [];
        const perApp = fetched.filter(Boolean).filter(function (r) { return r.files && r.files.length; }).map(function (r) {
          return Promise.resolve(buildAppPayload(state, r.id, root, r.files)).then(function (files) {
            files.forEach(function (f) { payload.files.push(f); });
            packagedIds.push(r.id);
          });
        });
        return Promise.all(perApp).then(function () {
          packagedIds.sort();
          // AEO report: only with the aeo layer present AND retailCab packaged.
          return packagedIds.indexOf("retailCab") >= 0 ? buildAeoReportFile(state, root) : null;
        }).then(function (reportFile) {
          // Full interactive layers app (Storefront + Contentful + Slack + Palmata tabs).
          if (packagedIds.indexOf("retailCab") < 0) return { reportFile: reportFile, layersFiles: null };
          return buildLayersAppFiles(state, root, payload.files).then(function (lf) { return { reportFile: reportFile, layersFiles: lf }; });
        }).then(function (r) {
          const reportFile = r.reportFile, layersFiles = r.layersFiles;
          const layerOpts = {
            aeoReport: !!reportFile,
            layersApp: !!layersFiles,
            layersContent: !!layersFiles && !!cxLayerData(state, "content"),
            layersAeo: !!layersFiles && !!cxLayerData(state, "aeo"),
            contentLayer: packagedIds.indexOf("retailCab") >= 0 && !!cxLayerData(state, "content") && !!(state.apps && state.apps.retailCab && state.apps.retailCab.config),
          };
          if (packagedIds.length) {
            const has = function (n) { return !!layersFiles && layersFiles.some(function (f) { return f.path === root + "apps/retailCab/" + n; }); };
            const extra = [];
            const card = function (n, name, blurb) { if (has(n)) extra.push({ href: "apps/retailCab/" + n, name: name, blurb: blurb }); };
            card("storefront.html", "Storefront (with Edit in Contentful)", "The storefront with a floating Edit in Contentful button. Updates live when you publish in the Contentful tab. Simulated data.");
            card("contentful.html", "Contentful editor", "The simulated Contentful editor, in its own tab. Publish here and the storefront tab updates.");
            card("slack.html", "Slack", "The simulated Slack workspace, in its own tab.");
            card("palmata.html", "Palmata AEO", "The simulated Palmata answer-engine visibility app, in its own tab.");
            card("layers.html", "All in one view", "Storefront, Contentful, Slack and Palmata together on one page with a switcher. Simulated data.");
            if (extra.some(function (c) { return c.href.indexOf("layers.html") < 0; })) layerOpts.sepPages = true;
            if (reportFile) extra.push({ href: "AEO_REPORT.html", name: "AEO Report", blurb: "Simulated answer-engine visibility report. Illustrative data." });
            payload.files.push({ path: root + "index.html", content: generateHubIndexHtml(state, packagedIds, extra) });
            payload.apps = packagedIds;
          }
          if (reportFile) payload.files.push(reportFile);
          if (layersFiles) layersFiles.forEach(function (f) { payload.files.push(f); });
          if (layerOpts.aeoReport || layerOpts.layersApp || layerOpts.contentLayer) {
            // Re-render the docs that mention the optional layers.
            payload.files.forEach(function (f) {
              if (f.path === root + "README.md") f.content = generateReadme(state, layerOpts);
              else if (f.path === root + "HOW_TO_RUN.md") f.content = generateHowToRun(state, layerOpts);
            });
          }
          // Re-sort so the merged payload stays byte-stable across runs.
          payload.files.sort(function (a, b) { return a.path < b.path ? -1 : (a.path > b.path ? 1 : 0); });
          return payload;
        });
      });
    });
  }

  // Polished path: copy /demo verbatim, swap in adapter-built config.
  function buildPolishedPayload(state, slug, root, templateFiles) {
    const exportMeta  = generateExportMetadata(state, "polished");
    // Deck-facing slice of the metadata (date stamp + signed-URL expiry +
    // builder origin) so the standalone deck can show "Exported <date>"
    // and a graceful "images expired — re-export" banner.
    const deckExportInfo = {
      exportedAt:        exportMeta.exportedAt,
      signedUrlsExpireAt: new Date(Date.parse(exportMeta.exportedAt) + SIGNED_URL_TTL_MS).toISOString(),
      builderOrigin:     (typeof window !== "undefined" && window.location) ? window.location.origin : "",
    };
    const polishedCfgJs = ADAPTER
      ? ADAPTER.toPolishedHolodeckConfigJs(state, deckExportInfo)
      : CONFIG.toHolodeckConfigJs(state);
    const builderJson = CONFIG.toJsonString(state);

    const files = [
      // Top-level docs
      { path: root + "README.md",         content: generateReadme(state) },
      { path: root + "HOW_TO_RUN.md",     content: generateHowToRun(state) },
      { path: root + "CLAUDE_MODIFY.md",  content: generateClaudeModifyMd(state) },
      { path: root + "serve.js",          content: generateServeJs() },
    ];

    // Drop in every fetched template file under /demo, but skip the
    // template's stock holodeck.config.js — we replace it with ours.
    templateFiles.forEach(function (tf) {
      if (/holodeck\.config\.js$/.test(tf.dest)) return;
      files.push({ path: root + tf.dest, content: tf.content });
    });

    // Our adapted config + JSON snapshot
    files.push({ path: root + "demo/holodeck.config.js",        content: polishedCfgJs });
    files.push({ path: root + "demo/data/holodeck-config.json", content: builderJson });
    files.push({ path: root + "demo/assets/ASSET_INSTRUCTIONS.md", content: generateAssetInstructions(state) });

    // Builder metadata for round-trip
    files.push({ path: root + "source/builder-export-metadata.json", content: JSON.stringify(exportMeta, null, 2) });
    files.push({ path: root + "source/holodeck-builder.json",        content: builderJson });

    // Stable ordering: the template files arrive in fetch-resolution order,
    // which can vary run to run. Sort by path so two exports of the same
    // project produce byte-identical ZIPs (easier diffing / verification).
    files.sort(function (a, b) { return a.path < b.path ? -1 : (a.path > b.path ? 1 : 0); });

    return { files: files, slug: slug, root: root, mode: "polished" };
  }

  // ─── Demo-app packaging (R5) ─────────────────────────────────
  // Returns the list of companion app ids to package.
  // Include an app when:
  //   1) it is enabled in Step 4, OR
  //   2) any selected demo slide references it via appConsoleIframe/appId.
  // This prevents exported deck iframes from pointing at missing app files.
  function enabledAppIds(state) {
    const apps = (state && state.apps) || {};
    const byToggle = Object.keys(APP_TEMPLATE_FILES).filter(function (id) {
      const slice = apps[id];
      return !!(slice && slice.enabled);
    });
    const bySlides = ((state && state.slides) || [])
      .filter(function (s) { return s && s.layout === "appConsoleIframe" && s.appId; })
      .map(function (s) { return s.appId; })
      .filter(function (id) { return !!APP_TEMPLATE_FILES[id]; });
    const set = {};
    byToggle.concat(bySlides).forEach(function (id) { set[id] = true; });
    return Object.keys(set);
  }

  // Fetch one app's template files (verbatim) over http. Resolves to an
  // array of { dest, content } or rejects if a required file is missing.
  function fetchAppTemplate(appId, state) {
    const tpl = APP_TEMPLATE_FILES[appId];
    if (!tpl || typeof fetch !== "function") return Promise.resolve(null);
    // A generated Retail CAB storefront never ships the stock Cavender's
    // photos (buildRetailCabAppPayload drops them), so don't download them.
    const slice = state && state.apps && state.apps[appId];
    const skipStockImages = appId === "retailCab" && !!(slice && slice.config);
    const promises = tpl.files.filter(function (tf) {
      return !(skipStockImages && isStockRetailCabImage(tf.dest));
    }).map(function (tf) {
      return fetch(tf.src, { cache: "no-store", signal: _signal || undefined }).then(function (res) {
        if (!res.ok) {
          if (tf.optional) return null;
          throw new Error("HTTP " + res.status + " on " + tf.src);
        }
        if (tf.kind === "binary") {
          return res.arrayBuffer().then(function (buf) { return { dest: tf.dest, content: new Uint8Array(buf) }; });
        }
        return res.text().then(function (text) { return { dest: tf.dest, content: text }; });
      }).catch(function (err) {
        if (tf.optional) return null;
        throw err;
      });
    });
    return Promise.all(promises).then(function (results) { return results.filter(Boolean); });
  }

  // Graft the generated per-customer APP_CONFIG onto the stock config's
  // preserved helper tail. The stock app-config.js is:
  //   window.APP_CONFIG = {…};              ← replace with generated data
  //   /* BUILDER PREVIEW OVERRIDE */ IIFE   ← drop (builder-only)
  //   window.money / productById / …SVG /   ← KEEP verbatim (runtime helpers
  //   productImage / applyBrandColors…         the app.js depends on)
  // We split at the first `window.money` helper (present in both apps,
  // the first helper after the override shim) and keep everything from
  // there on. If the marker isn't found we fall back to appending the
  // helpers we can detect, and worst case ship the generated data alone
  // (the app still renders; brand-apply just no-ops).
  function buildAppConfigJs(appId, stockConfigText, generatedConfig) {
    const APPGEN = HOLO_APPGEN();
    const header = "Clienteling app-config.js";
    const generatedData = APPGEN
      ? APPGEN.toConfigJs(generatedConfig, header)
      : ("/* " + header + " */\nwindow.APP_CONFIG = " + JSON.stringify(generatedConfig, null, 2) + ";\n");

    let helperTail = "";
    if (stockConfigText) {
      // First helper after the preview-override shim is `window.money`.
      const idx = stockConfigText.search(/\/\*[^*]*Shared helpers[\s\S]*?\*\/\s*\n\s*window\.money|window\.money\s*=/);
      if (idx !== -1) {
        // Back up to the comment block that introduces the helpers, if present.
        const commentStart = stockConfigText.lastIndexOf("/*", stockConfigText.indexOf("window.money", idx));
        helperTail = stockConfigText.slice(commentStart !== -1 && commentStart >= idx - 400 ? commentStart : idx);
      }
    }
    if (!helperTail) {
      // Marker missing — leave a clear note; the app still runs on data alone.
      helperTail = "\n/* NOTE: runtime helpers could not be extracted from the template;\n" +
        "   brand-apply / procedural fallbacks may be inactive. Re-export from a\n" +
        "   builder served over http:// to bundle them. */\n";
    }
    return generatedData + "\n" + helperTail;
  }

  function HOLO_APPGEN() { return (typeof window !== "undefined") ? window.HOLO_APPGEN : null; }

  // Build the file list for ONE enabled app, rooted under apps/<appId>/.
  // Retail CAB has no configName (two data files, no window.money tail) and
  // needs image baking — dispatched to its own async builder.
  function buildAppPayload(state, appId, root, templateFiles) {
    if (appId === "retailCab") return buildRetailCabAppPayload(state, appId, root, templateFiles);
    const tpl = APP_TEMPLATE_FILES[appId];
    const slice = (state.apps && state.apps[appId]) || {};
    // If a project references/has enabled an app but has no generated config,
    // synthesize a deterministic fallback so the packaged app still loads.
    const APPFOUND = (typeof window !== "undefined") ? window.HOLO_APPFOUND : null;
    const generatedConfig = slice.config || (APPFOUND && APPFOUND.buildFallbackConfig
      ? APPFOUND.buildFallbackConfig(appId, state, { generic: true })
      : {});
    const appRoot = root + "apps/" + appId + "/";
    const files = [];
    let stockConfig = null;
    templateFiles.forEach(function (tf) {
      if (tf.dest === tpl.configName) { stockConfig = tf.content; }
    });
    templateFiles.forEach(function (tf) {
      if (tf.dest === tpl.configName) {
        files.push({ path: appRoot + tf.dest, content: buildAppConfigJs(appId, stockConfig, generatedConfig) });
      } else {
        files.push({ path: appRoot + tf.dest, content: tf.content });
      }
    });
    return files;
  }

  // ─── CX layers (add-ons of retailCab; LAYER_CONTRACT section 5) ──
  // Layer failure must never fail the export: every helper below resolves to
  // null/skips on error and the storefront ZIP is produced as before.
  // Set by buildRetailCabAppPayload once the images are baked; read when the
  // AEO report is assembled. Reset per export.
  let _cxExport = null;

  // A layer is present iff data is an object and status is ready/fallback.
  function cxLayerData(state, name) {
    const l = state && state.cxLayers && state.cxLayers[name];
    return (l && l.data && typeof l.data === "object" && (l.status === "ready" || l.status === "fallback")) ? l.data : null;
  }

  // HOLO_CX_SEED is a pure script; use the loaded global, else fetch + run it.
  function loadCxSeed() {
    if (global.HOLO_CX_SEED) return Promise.resolve(global.HOLO_CX_SEED);
    if (typeof fetch !== "function") return Promise.resolve(null);
    return fetch(CX_PREVIEW_DIR + "contentful-seed.js", { cache: "no-store", signal: _signal || undefined })
      .then(function (res) { if (!res.ok) throw new Error("HTTP " + res.status); return res.text(); })
      .then(function (src) {
        const w = {};
        new Function("window", src)(w);
        return w.HOLO_CX_SEED || null;
      })
      .catch(function () { return null; });
  }

  // Image urls that must never ship: gcs tokens and signed/token query strings.
  function cxSafeUrl(u) {
    const v = String(u == null ? "" : u);
    if (/^gcs:/i.test(v) || /[?&](X-Goog-|Signature=|token=|sig=|Expires=)/i.test(v)) return "";
    return v;
  }

  // Published-only content block derived from the baked storefront config.
  // Never carries drafts, prices/stock, slack, promoVariant or newItem.
  function buildContentBlock(SEED, brandConfig, products, data) {
    const entries = SEED.build(SEED.snapshotFromConfig(brandConfig, products), { tone: data.tone, images: data.images });
    const loc = (data.locale && data.locale.id) ? data.locale : { id: "es", label: "Español" };
    const tmap = {};
    (Array.isArray(data.translations) ? data.translations : []).forEach(function (t) {
      if (t && t.source && t.target) tmap[t.source] = t.target;
    });
    const out = {};
    entries.forEach(function (e) {
      const fields = {};
      Object.keys(e.fields).forEach(function (k) {
        let v = e.fields[k];
        if (k === "media") { fields[k] = v; return; }
        if (k === "url") v = cxSafeUrl(v);
        const f = { "en-US": v };
        if (typeof v === "string" && tmap[v]) f[loc.id] = tmap[v];
        fields[k] = f;
      });
      out[e.id] = { type: e.type, fields: fields };
    });
    return {
      version: 1, source: "Mock Contentful model (simulated)",
      locales: [{ id: "en-US", label: "English (US)" }, { id: loc.id, label: loc.label || loc.id }],
      entries: out,
    };
  }

  // JSON for an inline <script>: no "</script", no U+2028/2029.
  function inlineJson(v) {
    return JSON.stringify(v).replace(/</g, "\\u003c").replace(/>/g, "\\u003e")
      .replace(/\u2028/g, "\\u2028").replace(/\u2029/g, "\\u2029");
  }

  // Fetch the report's CSS/JS sources (http only, same mechanism as
  // fetchAppTemplate). Resolves null on any failure.
  function fetchCxReportSources() {
    if (typeof fetch !== "function") return Promise.resolve(null);
    return Promise.all(cxReportSourceFiles().map(function (f) {
      return fetch(f.src, { cache: "no-store", signal: _signal || undefined }).then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status + " on " + f.src);
        return res.text();
      }).then(function (text) { return { kind: f.kind, text: text }; });
    })).catch(function (err) {
      if (typeof console !== "undefined" && console.warn) console.warn("[holo] AEO report skipped:", err && err.message);
      return null;
    });
  }

  // One self-contained, read-only AEO_REPORT.html: inline CSS + JS + data,
  // no network of any kind, "Simulated, illustrative data" banner + title.
  function generateAeoReportHtml(sources, aeoData, entries, brandName) {
    const label = "Simulated, illustrative data";
    const css = sources.filter(function (f) { return f.kind === "css"; })
      .map(function (f) { return f.text.replace(/<\/style/gi, "<\\/style"); }).join("\n");
    const js = sources.filter(function (f) { return f.kind === "js"; })
      .map(function (f) { return "<script>\n" + f.text.replace(/<\/script/gi, "<\\/script") + "\n</script>"; }).join("\n");
    const brand = String(brandName || aeoData.brand || "");
    const layerData = { aeo: aeoData, meta: { brandName: brand, entries: entries } };
    return [
      "<!DOCTYPE html>",
      '<html lang="en">',
      "<head>",
      '<meta charset="utf-8" />',
      '<meta name="viewport" content="width=device-width, initial-scale=1" />',
      "<title>" + escapeHtml(label + " — " + (brand ? brand + " " : "") + "AEO report") + "</title>",
      "<script>(function(){try{var s=localStorage.getItem('bx-theme');document.documentElement.setAttribute('data-theme',s==='light'||s==='dark'?s:'dark');}catch(e){document.documentElement.setAttribute('data-theme','dark');}})();</script>",
      "<style>",
      css,
      ".cx-sim-top { position: sticky; top: 0; z-index: 60; padding: .5rem 1rem; text-align: center; font-size: .8125rem; font-weight: 700; color: var(--hx-warn); background: color-mix(in srgb, var(--hx-warn) 14%, var(--hx-surface-solid)); border-bottom: 1px solid color-mix(in srgb, var(--hx-warn) 55%, transparent); }",
      '.cx-tab[data-tab="storefront"], #pane-storefront { display: none !important; }',
      "</style>",
      "</head>",
      "<body>",
      '<div class="cx-sim-top" role="note">' + escapeHtml(label) + " — nothing here connects to a real Palmata account.</div>",
      '<div class="cx-app">',
      '<header class="cx-top">',
      '<div class="cx-brand"><span class="cx-logo" aria-hidden="true">◧</span><span class="cx-brand-t">AEO report</span><small id="cx-brandname">' + escapeHtml(brand) + "</small></div>",
      '<nav class="cx-tabs" id="cx-tabs" role="tablist" aria-label="Report sections"></nav>',
      '<div class="cx-spacer"></div>',
      '<span class="cx-chip is-sim" id="cx-simchip">Simulated</span>',
      '<button class="cx-theme" id="cx-theme" type="button" aria-label="Toggle light or dark theme" title="Toggle theme">◐</button>',
      "</header>",
      '<main class="cx-body"><section class="cx-pane is-active" id="pane-palmata"><div class="pm-root" id="palmata-root"></div></section></main>',
      "</div>",
      '<div class="cx-toast" id="cx-toast" role="status"></div>',
      "<script>window.CX_LAYER_DATA = " + inlineJson(layerData) + ";</script>",
      js,
      "</body>",
      "</html>",
      "",
    ].join("\n");
  }

  // Recursively drop gcs: tokens / signed URLs from layer data bound for the export.
  function cxScrub(v) {
    if (typeof v === "string") return cxSafeUrl(v);
    if (Array.isArray(v)) return v.map(cxScrub);
    if (v && typeof v === "object") {
      const o = {};
      Object.keys(v).forEach(function (k) { o[k] = cxScrub(v[k]); });
      return o;
    }
    return v;
  }

  // Export copy of cx-layers-preview/index.html, a SINGLE page that works by
  // double-click (file://) with no server. Browsers block a page from reaching
  // into a separate file loaded in an iframe on file:// (SecurityError), which
  // the Contentful editor needs to patch the storefront live. So the storefront's
  // own index.html is embedded as the iframe's srcdoc: it then shares the page's
  // origin and cx-core can read/patch it. Because this page sits in the same
  // folder as the storefront, its relative URLs (js/, css/, images/) still resolve.
  // Returns null if the template drifted.
  function generateLayersPageHtml(srcHtml, layerData, brandName, storefrontHtml) {
    const startMarker = "<script>\n  // Layer selection";
    const cut = String(srcHtml).indexOf(startMarker);
    if (cut < 0 || srcHtml.indexOf("../../builder/styles/tokens.css") < 0 || !storefrontHtml) return null;
    const hasC = !!layerData.content, hasA = !!layerData.aeo;
    const scripts = [];
    if (hasC) scripts.push("mock-content.js");
    if (hasC || hasA) scripts.push("contentful-seed.js");
    if (hasA) scripts.push("aeo-core.js");
    scripts.push("cx-core.js");
    if (hasC) scripts.push("contentful-ui.js", "slack-ui.js");
    if (hasA) scripts.push("palmata-ui.js");
    if (hasC && hasA) scripts.push("palmata-bridge.js");
    const head = String(srcHtml).slice(0, cut)
      .replace("../../builder/styles/tokens.css", "cx/tokens.css")
      .replace(/href="((?:preview|cx-shell|contentful|palmata|slack)\.css)"/g, 'href="cx/$1"')
      .replace(/<title>[^<]*<\/title>/, "<title>" + escapeHtml((brandName ? brandName + " — " : "") + "Storefront + Contentful + Slack + Palmata (simulated)") + "</title>")
      .replace("the default storefront", escapeHtml(brandName || "your storefront"));
    return head + [
      "<script>window.CX_LAYER_DATA = " + inlineJson(layerData) + ";</script>",
    ].concat(scripts.map(function (n) { return '<script src="cx/' + n + '"></script>'; })).concat([
      "<script>",
      "(function () {",
      "  // Storefront embedded inline so it is same-origin with this page (works from file://).",
      "  document.getElementById('sf-frame').srcdoc = " + inlineJson(storefrontHtml) + ";",
      "  var d = window.CX_LAYER_DATA, l = {};",
      "  if (d.content) l.content = d.content;",
      "  if (d.aeo) l.aeo = d.aeo;",
      "  window.CX.boot({ mode: 'standalone', layers: l, exported: true });",
      "})();",
      "</script>",
      "</body>",
      "</html>",
      "",
    ]).join("\n");
  }

  // Per-export random key so two exports opened in one browser profile never share state.
  function cxNewSyncKey() {
    let r = "";
    try {
      if (global.crypto && global.crypto.getRandomValues) {
        const a = new Uint8Array(6);
        global.crypto.getRandomValues(a);
        for (let i = 0; i < a.length; i++) r += (a[i] < 16 ? "0" : "") + a[i].toString(16);
      }
    } catch (e) { r = ""; }
    if (!r) r = Math.random().toString(16).slice(2, 10) + Date.now().toString(16);
    return "cx-" + r;
  }

  const CX_APP_PAGES = {
    contentful: { file: "contentful.html", label: "Contentful", rootId: "contentful-root", rootClass: "ctf-root" },
    slack:      { file: "slack.html",      label: "Slack",      rootId: "slack-root",      rootClass: "sl-root" },
    palmata:    { file: "palmata.html",    label: "Palmata AEO", rootId: "palmata-root",   rootClass: "pm-root" },
  };

  // Standalone pages (LAYER_CONTRACT 5.4). Returns [{file, html}]. Empty when the
  // baseline entries cannot be derived (the combined layers.html still ships).
  function cxStandalonePages(by, layerData, brandName, storefrontHtml, content, aeo) {
    const SEED = global.HOLO_CX_SEED;
    if (!_cxExport || !SEED || !by["app-shell.html"]) return [];
    const entries = SEED.build(SEED.snapshotFromConfig(_cxExport.brandConfig, _cxExport.products), { tone: (content || {}).tone, images: _cxExport.contentImages });
    entries.forEach(function (e) { if (e.fields && "url" in e.fields) e.fields.url = cxSafeUrl(e.fields.url); });
    const syncKey = cxNewSyncKey();
    const present = {};
    if (content) { present.storefront = "storefront.html"; present.contentful = CX_APP_PAGES.contentful.file; present.slack = CX_APP_PAGES.slack.file; }
    if (aeo) present.palmata = CX_APP_PAGES.palmata.file;
    const meta = { brandName: brandName, entries: entries, siblings: present, syncKey: syncKey, products: cxScrub(_cxExport.products || []) };
    const pageData = { meta: meta };
    if (content) pageData.content = layerData.content;   // images already baked + scrubbed
    if (aeo) pageData.aeo = layerData.aeo;
    const json = inlineJson(pageData);
    const sib = inlineJson(present);
    const key = inlineJson(syncKey);
    const sc = function (list) { return list.map(function (n) { return '<script src="cx/' + n + '"></script>'; }).join("\n  "); };
    const css = function (app) { return ["tokens", "preview", "cx-shell", app].map(function (n) { return '<link rel="stylesheet" href="cx/' + n + '.css" />'; }).join("\n  "); };
    const base = ["mock-content.js", "contentful-seed.js"].concat(aeo ? ["aeo-core.js"] : []).concat(["cx-core.js"]);
    const lists = {
      contentful: base.concat(["contentful-ui.js", "slack-ui.js"], aeo ? ["palmata-ui.js", "palmata-bridge.js"] : []),
      slack: base.concat(["slack-ui.js"], aeo ? ["palmata-bridge.js"] : []),
      palmata: base.concat(["palmata-ui.js"], content ? ["palmata-bridge.js"] : []),
    };
    const pages = [];
    Object.keys(CX_APP_PAGES).forEach(function (app) {
      if (!present[app]) return;
      const c = CX_APP_PAGES[app];
      const title = (brandName ? brandName + " — " : "") + c.label + " (simulated)";
      const html = by["app-shell.html"]
        .replace(/\{\{TITLE\}\}/g, function () { return escapeHtml(title); })
        .replace(/\{\{APP\}\}/g, app)
        .replace("{{ROOT_ID}}", c.rootId).replace("{{ROOT_CLASS}}", c.rootClass)
        .replace("{{CSS_LINKS}}", function () { return css(app); })
        .replace("{{LAYER_DATA}}", function () { return json; })
        .replace("{{SCRIPTS}}", function () { return sc(lists[app]); })
        .replace("{{SYNC_KEY}}", function () { return key; })
        .replace("{{SIBLINGS}}", function () { return sib; });
      pages.push({ file: c.file, html: html });
    });
    if (content && storefrontHtml.lastIndexOf("</body>") >= 0) {
      // Storefront copy (index.html stays the clean plain storefront).
      const cut = storefrontHtml.lastIndexOf("</body>");
      const inject = [
        "<script>window.CX_LAYER_DATA = " + json + ";</script>",
        sc(["mock-content.js", "contentful-seed.js", "cx-core.js", "cx-satellite.js"]),
        "<script>window.CX.boot({ mode: 'app', app: 'storefront', syncKey: " + key + ", siblings: " + sib + " });</script>",
        "",
      ].join("\n");
      pages.push({ file: "storefront.html", html: storefrontHtml.slice(0, cut) + inject + storefrontHtml.slice(cut) });
    }
    return pages;
  }

  // Resolves to [file entries] (page + cx/ support files), or null (layers absent / any failure).
  // `files` is the already-packaged payload; the storefront html is taken from it.
  function buildLayersAppFiles(state, root, files) {
    const content = cxLayerData(state, "content"), aeo = cxLayerData(state, "aeo");
    if (!content && !aeo) return Promise.resolve(null);
    if (typeof fetch !== "function") return Promise.resolve(null);
    const appRoot = root + "apps/retailCab/";
    const sf = (files || []).filter(function (f) { return f.path === appRoot + "index.html"; })[0];
    if (!sf || typeof sf.content !== "string") return Promise.resolve(null);
    const list = cxLayersSourceFiles();
    return Promise.all(list.map(function (f) {
      return fetch(f.src, { cache: "no-store", signal: _signal || undefined }).then(function (res) {
        if (!res.ok) throw new Error("HTTP " + res.status + " on " + f.src);
        return res.text();
      }).then(function (text) { return { dest: f.dest, text: text }; });
    })).then(function (got) {
      const by = {};
      got.forEach(function (g) { by[g.dest] = g.text; });
      const layerData = {};
      if (content) layerData.content = cxScrub(_cxExport && _cxExport.contentImages ? Object.assign({}, content, { images: _cxExport.contentImages }) : content);
      if (aeo) layerData.aeo = cxScrub(aeo);
      const brandName = (_cxExport && _cxExport.brandConfig && _cxExport.brandConfig.brand && _cxExport.brandConfig.brand.name) || (aeo && aeo.brand) || "";
      const html = generateLayersPageHtml(by["index.html"], layerData, brandName, sf.content);
      if (!html) throw new Error("layers page template changed");
      const asset = function (g) { return g.dest !== "index.html" && g.dest !== "app-shell.html" && (g.dest !== "cx-satellite.js" || !!content); };
      const out = got.filter(asset).map(function (g) { return { path: appRoot + "cx/" + g.dest, content: g.text }; });
      out.push({ path: appRoot + "layers.html", content: html });
      // One standalone page per app (separate browser tabs, kept in sync via CX_SYNC). Never fails the export.
      try {
        cxStandalonePages(by, layerData, brandName, sf.content, content, aeo).forEach(function (pg) { out.push({ path: appRoot + pg.file, content: pg.html }); });
      } catch (e) {
        if (typeof console !== "undefined" && console.warn) console.warn("[holo] Standalone app pages skipped:", e && e.message);
      }
      return out;
    }).catch(function (err) {
      if (typeof console !== "undefined" && console.warn) console.warn("[holo] Layers app skipped:", err && err.message);
      return null;
    });
  }

  // Resolves to the AEO_REPORT.html file entry, or null (layer absent / any failure).
  function buildAeoReportFile(state, root) {
    const aeo = cxLayerData(state, "aeo");
    if (!aeo) return Promise.resolve(null);
    return Promise.all([loadCxSeed(), fetchCxReportSources()]).then(function (r) {
      const SEED = r[0], sources = r[1];
      if (!SEED || !sources) return null;
      let entries = [];
      let brandName = aeo.brand || "";
      if (_cxExport) {
        entries = SEED.build(SEED.snapshotFromConfig(_cxExport.brandConfig, _cxExport.products), { tone: (cxLayerData(state, "content") || {}).tone, images: _cxExport.contentImages });
        brandName = (_cxExport.brandConfig.brand && _cxExport.brandConfig.brand.name) || brandName;
        entries.forEach(function (e) { if (e.fields && "url" in e.fields) e.fields.url = cxSafeUrl(e.fields.url); });
      }
      return { path: root + "AEO_REPORT.html", content: generateAeoReportHtml(sources, aeo, entries, brandName) };
    }).catch(function (err) {
      if (typeof console !== "undefined" && console.warn) console.warn("[holo] AEO report skipped:", err && err.message);
      return null;
    });
  }

  // Retail CAB export: js/brand-config.js + js/products.json are serialized
  // directly from the generated config via HOLO_RETAILCABGEN's own
  // full-file-replacement serializers (no stock file to graft onto), and
  // any live Gemini-generated image URLs are fetched + baked into local
  // files under images/generated/ so the exported app doesn't depend on
  // GCS-signed URLs that expire ~7 days after generation.
  function isStockRetailCabImage(dest) {
    return dest.indexOf("images/styled/") === 0 || dest === "images/birthdaypromo.png";
  }

  // Double-click support: Chrome blocks fetch('js/products.json') on file://,
  // so also ship the catalog as a plain script (js/products.js) that sets the
  // window.__HOLO_PREVIEW_PRODUCTS global every product loader already prefers,
  // and load it before the other scripts. Served over http nothing changes.
  function withOfflineCatalog(files, appRoot, productsJson) {
    const marker = "var DOWNSTREAM_SCRIPTS = [";
    const idx = files.filter(function (f) { return f.path === appRoot + "index.html"; })[0];
    if (!idx || typeof idx.content !== "string" || idx.content.indexOf(marker) === -1) return files;
    idx.content = idx.content.replace(marker, marker + "\n        'js/products.js',");
    files.push({
      path: appRoot + "js/products.js",
      content: "/* Catalog as a script so the storefront also works opened straight from disk\n" +
               "   (file:// blocks fetch of products.json). Same data as products.json. */\n" +
               "window.__HOLO_PREVIEW_PRODUCTS = window.__HOLO_PREVIEW_PRODUCTS || " + String(productsJson).trim() + ";\n",
    });
    return files;
  }

  function buildRetailCabAppPayload(state, appId, root, templateFiles) {
    const slice = (state.apps && state.apps.retailCab) || {};
    const config = slice.config;
    const appRoot = root + "apps/" + appId + "/";
    if (!config) {
      // No generation has run — ship the stock template verbatim; its
      // baked-in defaults already render a complete generic storefront.
      const stockFiles = templateFiles.map(function (tf) {
        return { path: appRoot + tf.dest, content: tf.content };
      });
      const stockProducts = templateFiles.filter(function (tf) { return tf.dest === "js/products.json"; })[0];
      return Promise.resolve(stockProducts ? withOfflineCatalog(stockFiles, appRoot, stockProducts.content) : stockFiles);
    }
    const GEN = (typeof window !== "undefined") ? window.HOLO_RETAILCABGEN : null;
    const brandConfig = config.brandConfig || config;
    const products = config.products || config.catalog || [];
    const contentData0 = cxLayerData(state, "content");
    return bakeRetailCabImages(brandConfig, products, contentData0 && contentData0.images).then(function (baked) {
      // Layer data with images swapped to the baked local paths (never gcs:/signed).
      const contentData = contentData0 ? Object.assign({}, contentData0, { images: baked.layerImages || {} }) : null;
      _cxExport = { brandConfig: baked.brandConfig, products: baked.products, contentImages: baked.layerImages || {} };
      // Content layer: add BrandConfig.content (published entries only) when present.
      return (contentData ? loadCxSeed() : Promise.resolve(null)).then(function (SEED) {
        if (!SEED) return baked;
        try {
          return { brandConfig: Object.assign({}, baked.brandConfig, { content: buildContentBlock(SEED, baked.brandConfig, baked.products, contentData) }), products: baked.products, images: baked.images };
        } catch (e) {
          if (typeof console !== "undefined" && console.warn) console.warn("[holo] content layer skipped:", e && e.message);
          return baked;
        }
      });
    }).then(function (baked) {
      const configJs = GEN
        ? GEN.toBrandConfigJs(baked.brandConfig, (baked.brandConfig.brand && baked.brandConfig.brand.name) || "Connected Storefront")
        : "window.BrandConfig = " + JSON.stringify(baked.brandConfig, null, 2) + ";\n";
      const productsJson = GEN
        ? GEN.toProductsJson(baked.products)
        : JSON.stringify(baked.products, null, 2) + "\n";
      const files = [];
      templateFiles.forEach(function (tf) {
        if (tf.dest === "js/brand-config.js") files.push({ path: appRoot + tf.dest, content: configJs });
        else if (tf.dest === "js/products.json") files.push({ path: appRoot + tf.dest, content: productsJson });
        else if (isStockRetailCabImage(tf.dest)) {
          // Stock Cavender's-branded template photos — the generated
          // brand-config.js/products.json above no longer reference them
          // (styledPosts/hero images now point at baked images/generated/*),
          // so shipping them would just be dead weight in the export.
        }
        else files.push({ path: appRoot + tf.dest, content: tf.content });
      });
      baked.images.forEach(function (img) { files.push({ path: appRoot + img.dest, content: img.content }); });
      return withOfflineCatalog(files, appRoot, productsJson);
    });
  }

  // Fetches every remote (http/https) image URL referenced by the products
  // array / styledPosts / hero copy, rewrites those fields to a local
  // images/generated/<n>.<ext> path, and returns the baked binary files
  // alongside the rewritten config. A failed fetch is logged and simply
  // leaves that one field pointing at its (still-live, for now) remote URL
  // rather than aborting the whole export.
  function bakeRetailCabImages(brandConfig, products, layerImages) {
    if (typeof fetch !== "function") return Promise.resolve({ brandConfig: brandConfig, products: products, images: [], layerImages: {} });
    const urlToLocal = {};
    let n = 0;
    function isRemote(u) { return typeof u === "string" && /^https?:\/\//i.test(u); }
    // Big photos (heroes / lifestyle) get downscaled + re-encoded as JPEG at
    // export; url → max width in px. Raw Gemini output is multi-MB. Product and
    // styled-look photos are shrunk to 800px too (they render well under that).
    const shrinkTo = {};
    function localPathFor(url, maxW) {
      if (maxW) {
        // A URL shared by several slots (product + hero) keeps the LARGEST
        // requested width so the biggest consumer isn't downscaled.
        shrinkTo[url] = Math.max(shrinkTo[url] || 0, maxW);
        if (urlToLocal[url]) urlToLocal[url] = urlToLocal[url].replace(/\.png$/, ".jpg");
      }
      if (urlToLocal[url]) return urlToLocal[url];
      n++;
      const ext = (!shrinkTo[url] && /\.png(\?|$)/i.test(url)) ? "png" : "jpg";
      urlToLocal[url] = "images/generated/img-" + n + "." + ext;
      return urlToLocal[url];
    }

    // Collect every remote URL that needs baking WITHOUT rewriting fields
    // yet — a fetch can fail (expired signed URL, GCS CORS) and rewriting
    // up front would point the field at a local file that never gets
    // written, a guaranteed 404 in the exported app. Only swap a field to
    // its local path once the bytes are confirmed in hand.
    const productImgs = (products || []).filter(function (p) { return isRemote(p.image); });
    productImgs.forEach(function (p) { localPathFor(p.image, 800); });
    const bc = JSON.parse(JSON.stringify(brandConfig || {}));
    const styledImgs = (bc.styledPosts || []).filter(function (sp) { return isRemote(sp.image); });
    styledImgs.forEach(function (sp) { localPathFor(sp.image, 800); });
    if (bc.copy) {
      if (isRemote(bc.copy.heroImage)) localPathFor(bc.copy.heroImage, 1920);
      if (isRemote(bc.copy.heroImageSignedIn)) localPathFor(bc.copy.heroImageSignedIn, 1920);
      if (isRemote(bc.copy.lifestyleImage)) localPathFor(bc.copy.lifestyleImage, 1400);
    }
    if (isRemote(bc.lifestyleImage)) localPathFor(bc.lifestyleImage, 1400);
    // Contentful-layer images (data.images): baked like the hero photos.
    layerImages = layerImages || {};
    Object.keys(layerImages).forEach(function (k) { if (isRemote(layerImages[k])) localPathFor(layerImages[k], k.indexOf("banner") === 0 ? 1920 : 800); });

    // Downscale to maxW and re-encode as JPEG (white-filled so transparent
    // PNGs don't go black). Any failure returns the original bytes untouched.
    function shrinkImage(buf, maxW) {
      if (typeof createImageBitmap !== "function" || typeof document === "undefined") return Promise.resolve(buf);
      return createImageBitmap(new Blob([buf])).then(function (bmp) {
        const scale = Math.min(1, maxW / bmp.width);
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(bmp.width * scale);
        canvas.height = Math.round(bmp.height * scale);
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#fff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
        return new Promise(function (resolve) {
          canvas.toBlob(function (blob) {
            if (!blob) return resolve(buf);
            blob.arrayBuffer().then(function (out) {
              // Keep the original if re-encoding somehow made it bigger.
              resolve(out.byteLength < buf.byteLength ? out : buf);
            }, function () { resolve(buf); });
          }, "image/jpeg", 0.82);
        });
      }).catch(function () { return buf; });
    }

    // Signed GCS URLs are cross-origin from the builder's own origin and
    // the bucket has no CORS config, so a direct browser fetch() fails
    // (CORS error / opaque 403) even though the signature itself is
    // valid — the same failure export-model.js's PPTX/PDF image embedding
    // already hit and fixed by routing through the same-origin
    // /api/asset/proxy (server.js), which fetches the bytes server-side
    // where CORS doesn't apply. Reuse that route here instead of fetching
    // storage.googleapis.com directly from the browser.
    function fetchUrlFor(url) {
      if (typeof window !== "undefined" && /^https:\/\/storage\.googleapis\.com\//i.test(url)) {
        return "/api/asset/proxy?url=" + encodeURIComponent(url);
      }
      // Scraped CDN product photos: the browser can't fetch them cross-origin
      // (CORS / hotlink 503), and the exported site has no /api/scrape/img-proxy,
      // so bake them through the builder's proxy instead of leaving a dead route.
      if (typeof window !== "undefined" && /northerntrailoutfitters\.com|assets\.meshmesh\.io/i.test(url)) {
        return "/api/scrape/img-proxy?url=" + encodeURIComponent(url);
      }
      return url;
    }
    const auth = (typeof window !== "undefined") ? window.HOLO_AUTH : null;
    const authHeadersP = auth && auth.authHeaders ? auth.authHeaders() : Promise.resolve({});

    const images = [];
    const baked = {}; // url → true once its bytes are fetched successfully
    const failedBakes = [];
    const urls = Object.keys(urlToLocal);
    let doneCount = 0;
    function bumpPhotos() {
      doneCount++;
      // Photos are the slow part: map them onto the 25%..85% stretch of the bar.
      report(0.25 + 0.6 * (doneCount / Math.max(1, urls.length)),
        "Downloading photos " + doneCount + " of " + urls.length + "…");
    }
    return authHeadersP.then(function (authHeaders) {
      return Promise.all(urls.map(function (url) {
        // One retry: the proxy has a 10s upstream timeout and multi-MB Gemini
        // photos occasionally 502 on the first try.
        function fetchBytes(attempt) {
          return fetch(fetchUrlFor(url), { headers: authHeaders, signal: _signal || undefined }).then(function (res) {
            if (!res.ok) throw new Error("HTTP " + res.status);
            return res.arrayBuffer();
          }).catch(function (err) {
            if (isCancelled()) throw err;   // no retry after Cancel
            if (attempt < 2) return new Promise(function (r) { setTimeout(r, 2000); }).then(function () { return fetchBytes(attempt + 1); });
            throw err;
          });
        }
        return fetchBytes(0).then(function (buf) {
          return shrinkTo[url] ? shrinkImage(buf, shrinkTo[url]) : buf;
        }).then(function (buf) {
          // Name the file after the bytes we actually have: a failed shrink
          // returns the original (often PNG) bytes, which must not sit under .jpg.
          const head = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
          const isPng = head[0] === 0x89 && head[1] === 0x50 && head[2] === 0x4e && head[3] === 0x47;
          urlToLocal[url] = urlToLocal[url].replace(/\.(png|jpg)$/, isPng ? ".png" : ".jpg");
          images.push({ dest: urlToLocal[url], content: new Uint8Array(buf) });
          baked[url] = true;
          bumpPhotos();
        }).catch(function (err) {
          if (isCancelled()) return;   // cancelled: not a real bake failure
          failedBakes.push(url);
          _bakeFailures.push(url);
          bumpPhotos();
          if (typeof console !== "undefined" && console.warn) {
            console.warn("[holo] retailCab: failed to bake image " + url + " — leaving the live URL in place", err && err.message);
          }
        });
      }));
    }).then(function () {
      assertNotCancelled();
      if (failedBakes.length && typeof console !== "undefined" && console.error) {
        console.error("[holo] retailCab export: " + failedBakes.length + " image(s) could not be baked and will load slowly from their remote URLs:", failedBakes);
      }
      // Rewrite only what actually baked; anything that failed keeps its
      // original (still-live-for-now) remote URL instead of a dead local path.
      const productsOut = (products || []).map(function (p) {
        return baked[p.image] ? Object.assign({}, p, { image: urlToLocal[p.image] }) : p;
      });
      (bc.styledPosts || []).forEach(function (sp) {
        if (baked[sp.image]) sp.image = urlToLocal[sp.image];
      });
      if (bc.copy) {
        if (baked[bc.copy.heroImage]) bc.copy.heroImage = urlToLocal[bc.copy.heroImage];
        if (baked[bc.copy.heroImageSignedIn]) bc.copy.heroImageSignedIn = urlToLocal[bc.copy.heroImageSignedIn];
        if (baked[bc.copy.lifestyleImage]) bc.copy.lifestyleImage = urlToLocal[bc.copy.lifestyleImage];
      }
      if (baked[bc.lifestyleImage]) bc.lifestyleImage = urlToLocal[bc.lifestyleImage];
      const layerOut = {};
      Object.keys(layerImages).forEach(function (k) {
        const u = layerImages[k];
        if (baked[u]) layerOut[k] = urlToLocal[u];
        else if (typeof u === "string" && u && !isRemote(u)) layerOut[k] = u;   // already local/data
      });
      return { brandConfig: bc, products: productsOut, images: images, layerImages: layerOut };
    });
  }

  // Root hub index.html — a small landing page linking the deck + built apps.
  function generateHubIndexHtml(state, appIds, extraCards) {
    const project = state.project || {};
    const customer = escapeHtml(project.customerName || state.name || "Customer");
    const cards = [
      { href: "demo/index.html", name: "Slide Deck", blurb: "The full polished Holodeck deck — journey, persona, demo moments, business value." },
    ].concat(appIds.map(function (id) {
      const m = APP_META[id] || { name: id, blurb: "" };
      return { href: "apps/" + id + "/index.html", name: m.name, blurb: m.blurb };
    })).concat(extraCards || []);
    const cardHtml = cards.map(function (c) {
      return [
        '    <a class="card" href="' + c.href + '">',
        '      <div class="card-name">' + escapeHtml(c.name) + '</div>',
        '      <div class="card-blurb">' + escapeHtml(c.blurb) + '</div>',
        '      <div class="card-cta">Open →</div>',
        '    </a>',
      ].join("\n");
    }).join("\n");
    return [
      "<!DOCTYPE html>",
      '<html lang="en">',
      "<head>",
      '  <meta charset="UTF-8" />',
      '  <meta name="viewport" content="width=device-width, initial-scale=1" />',
      "  <title>" + customer + " — Holodeck</title>",
      '  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600;9..144,700&family=Inter:wght@400;500;600;700&display=swap" />',
      "  <style>",
      "    :root { --ink:#0d1b2e; --ink2:#4a5a6a; --line:rgba(13,27,46,.12); --bg:#f5f7fb; --card:#fff; --accent:#0176d3; }",
      "    * { box-sizing:border-box; }",
      "    body { margin:0; font-family:'Inter',-apple-system,sans-serif; background:var(--bg); color:var(--ink); min-height:100vh; padding:64px 24px; }",
      "    .wrap { max-width:960px; margin:0 auto; }",
      "    .eyebrow { font-size:12px; font-weight:700; letter-spacing:.14em; text-transform:uppercase; color:var(--accent); }",
      "    h1 { font-family:'Fraunces',Georgia,serif; font-size:44px; font-weight:700; margin:8px 0 6px; letter-spacing:-.01em; }",
      "    .sub { font-size:16px; color:var(--ink2); margin:0 0 40px; }",
      "    .grid { display:grid; grid-template-columns:repeat(auto-fit,minmax(260px,1fr)); gap:18px; }",
      "    .card { display:block; text-decoration:none; color:inherit; background:var(--card); border:1px solid var(--line); border-radius:16px; padding:24px; transition:transform .15s ease, box-shadow .15s ease; }",
      "    .card:hover { transform:translateY(-3px); box-shadow:0 14px 40px rgba(13,27,46,.12); }",
      "    .card-name { font-family:'Fraunces',Georgia,serif; font-size:22px; font-weight:700; }",
      "    .card-blurb { font-size:14px; color:var(--ink2); line-height:1.5; margin:8px 0 16px; }",
      "    .card-cta { font-size:13px; font-weight:700; color:var(--accent); }",
      "  </style>",
      "</head>",
      "<body>",
      '  <div class="wrap">',
      '    <div class="eyebrow">Salesforce Holodeck</div>',
      "    <h1>" + customer + "</h1>",
      '    <p class="sub">This package contains the demo deck' + (appIds.length ? " and " + appIds.length + " companion app" + (appIds.length > 1 ? "s" : "") : "") + ". Everything runs in a browser — no build step.</p>",
      '    <div class="grid">',
      cardHtml,
      "    </div>",
      (extraCards || []).some(function (c) { return /apps\/retailCab\/(storefront|contentful|slack|palmata)\.html$/.test(c.href); })
        ? '    <p class="sub" style="margin:28px 0 0;font-size:14px">Open them in separate tabs; they stay in sync (same browser).</p>' : "",
      "  </div>",
      "</body>",
      "</html>",
    ].join("\n");
  }

  // Legacy generator-built runtime removed: the single polished runtime
  // (fetched live from /demo) is now canonical. buildDemoZipPayload rejects
  // with an actionable message if the template can't be reached, rather than
  // shipping a stale/unstyled fallback.

  // ─── Fetch the /demo template files ──────────────────────────
  // Resolves to an array of { dest, content (string or Uint8Array) }
  // or null if the polished template can't be reached (e.g. file://).
  function tryFetchPolishedTemplate() {
    if (typeof fetch !== "function") return Promise.resolve(null);
    const promises = DEMO_TEMPLATE_FILES.map(function (tf) {
      return fetch(tf.src, { cache: "no-store", signal: _signal || undefined }).then(function (res) {
        if (!res.ok) {
          if (tf.optional) return null;
          throw new Error("HTTP " + res.status + " on " + tf.src);
        }
        if (tf.kind === "binary") {
          return res.arrayBuffer().then(function (buf) {
            return { dest: tf.dest, content: new Uint8Array(buf) };
          });
        }
        return res.text().then(function (text) {
          return { dest: tf.dest, content: text };
        });
      }).catch(function (err) {
        if (tf.optional) return null;
        throw err;
      });
    });
    return Promise.all(promises)
      .then(function (results) {
        return results.filter(Boolean);
      })
      .catch(function (err) {
        // Any required file failed → resolve null so buildDemoZipPayload
        // rejects with an actionable message (we no longer ship a broken
        // legacy fallback).
        if (typeof console !== "undefined" && console.warn) {
          console.warn("[holo] Polished template fetch failed (export will require http:// serving):", err && err.message);
        }
        return null;
      });
  }

  // ─── Slug helper ─────────────────────────────────────────────
  function safeSlug(state) {
    const candidate = (state && (state.name
      || (state.project && state.project.customerName)
      || "demo")) || "demo";
    return String(candidate).toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 48) || "demo";
  }

  // ─── Asset references ────────────────────────────────────────
  function collectAssetReferences(state) {
    const refs = [];
    (state.assets || []).forEach(function (a) {
      refs.push({
        name:           a.name || "(unnamed)",
        type:           a.type || "image",
        source:         a.source || "",
        status:         a.status || "needed",
        recommendedFor: a.recommendedFor || [],
        notes:          a.notes || "",
      });
    });
    // Slide-attached assets surface here too.
    (state.slides || []).forEach(function (s) {
      (s.assets || []).forEach(function (a) {
        if (typeof a === "string") refs.push({ name: a, type: "image", source: "", status: "needed", recommendedFor: [s.id] });
        else if (a) refs.push(Object.assign({ recommendedFor: [s.id] }, a));
      });
    });
    return refs;
  }

  // "Optional layers" docs; empty (so the README stays byte-identical) when none shipped.
  function optionalLayersSection(o) {
    if (!o || (!o.aeoReport && !o.contentLayer && !o.layersApp)) return [];
    const out = ["", "## Optional layers", ""];
    if (o.contentLayer) out.push("- **Content layer** — published content (hero, promo, collection, navigation, product copy, Spanish drafts) is data in `apps/retailCab/js/brand-config.js` under `BrandConfig.content`. Simulated Contentful model.");
    if (o.layersApp) out.push("- **Layers app** — `apps/retailCab/layers.html` is the storefront with " + (o.layersContent ? "the **Edit in Contentful** editor, Slack and " : "") + "Palmata tabs in one view (all simulated; nothing connects to a real account). Open it by double-click." + (o.sepPages ? " The same apps also open as separate pages in `apps/retailCab/` (" + (o.layersContent ? "`storefront.html`, `contentful.html`, `slack.html`" : "") + (o.layersContent && o.layersAeo ? ", " : "") + (o.layersAeo ? "`palmata.html`" : "") + "). Open them in separate tabs of the same browser and they stay in sync; publish in Contentful and the storefront tab updates." : ""));
    if (o.aeoReport) out.push("- **AEO report** — `AEO_REPORT.html` is a self-contained simulated answer-engine visibility report. Simulated, illustrative data.");
    return out.concat([""]);
  }

  // ─── Top-level README ────────────────────────────────────────
  function generateReadme(state, layerOpts) {
    const project = state.project || {};
    const customer = project.customerName || "Customer";
    const products = (project.products || []).join(", ") || "—";
    const appIds = enabledAppIds(state);
    const openFile = appIds.length ? "index.html" : "demo/index.html";
    const appsSection = appIds.length ? [
      "",
      "## Companion apps",
      "",
      "This package includes " + appIds.length + " companion demo app" + (appIds.length > 1 ? "s" : "") +
        " alongside the deck. Open the root `index.html` for a hub linking all of them:",
      "",
    ].concat(appIds.map(function (id) {
      const m = APP_META[id] || { name: id, blurb: "" };
      return "- **" + m.name + "** (`apps/" + id + "/index.html`) — " + m.blurb;
    })).concat([
      "",
      "Each app is a self-contained static folder — double-click its `index.html`",
      "(see Quick start above) — no build step. Customer data, brand colors, and any AI product",
      "photos are baked into `apps/<app>/app-config.js`.",
      "",
      "> **Note on product photos:** AI-generated product images use time-limited",
      "> signed URLs. If images stop loading (roughly a week after they were",
      "> generated), the apps automatically fall back to illustrated product",
      "> graphics — nothing breaks. Re-generate and re-export to refresh them.",
    ]) : [];
    return [
      "# " + (state.name || customer + " Holodeck"),
      "",
      "A ready-to-run Salesforce Holodeck demo, exported from the Holodeck Builder.",
      "",
      "## What's in this package",
      "",
      "This is the **polished Salesforce Holodeck template** — the same shell",
      "that powers the reference Holodeck demo, with your customer's content",
      "dropped in. The Builder previews you saw inside the app are simplified",
      "thumbnails; this is the real customer-facing experience.",
      "",
      "```",
      "demo/                              Runnable static-site Holodeck",
      "  index.html                       Redirects to the unified shell",
      "  demo-holodeck-unified.html       The full polished demo (5 sections)",
      "  holodeck.config.js               Customer + story config (you edit this)",
      "  data/holodeck-config.json        JSON snapshot (round-trips to the Builder)",
      "  styles/                          Polished design system",
      "    tokens.css · base.css · slides.css · components.css",
      "    animations.css · demo-theme.css · nav.css · deck.css",
      "  js/                              Config-driven renderer",
      "    holodeck-render.js             Bridges config → DOM",
      "    dom-utils.js · navigation.js",
      "  assets/                          Drop logos, persona images, and scene GIFs here",
      "    iPhone16Pro_FRAME.png          Device frame (do not replace)",
      "    macbook-transparent.png        Device frame (do not replace)",
      "    sf-icon.png                    Salesforce mark (fallback)",
      "    ASSET_INSTRUCTIONS.md          What to add and where",
      "source/                            Builder metadata + JSON snapshot for re-import",
      "CLAUDE_MODIFY.md                   Copy-paste prompts to edit this demo with AI",
      "```",
      "",
      "## Quick start — how to run it",
      "",
      "1. Unzip the downloaded file.",
      "2. Open the unzipped folder and **double-click `" + openFile + "`**. It opens in your browser (Chrome works best).",
      "",
      "**Page blank, or something won't load? Run it with Terminal instead:**",
      "",
      "1. Open **Terminal** (press ⌘ + Space, type `Terminal`, press Enter).",
      "2. **First time only:** type `brew install node` and press Enter. Wait for it to finish.",
      "3. Open the unzipped folder in **Finder**.",
      "4. In Terminal type `cd ` (with a space after it), then **drag the folder from Finder into the Terminal window** and press Enter.",
      "5. Type `node serve.js` and press Enter.",
      "6. Open `http://localhost:8080` in your browser.",
      "",
      "Leave Terminal open while you use it. Press Control + C in Terminal to stop.",
      "See `HOW_TO_RUN.md` for details.",
      "",
      "## Branding modes",
      "",
      "`brand.mode` in `demo/holodeck.config.js` controls the lockup:",
      "",
      "- `salesforce` (default) — Salesforce-led branding, the original look.",
      "- `customer` — customer-led, using `brand.customerLogoPath` and the",
      "  customer's palette; the \"+ Salesforce\" mark is hidden.",
      "- `cobrand` — both marks shown side by side.",
      "",
      "## Editing with AI",
      "",
      "See `CLAUDE_MODIFY.md` for ready-to-paste prompts (rebrand, add a slide,",
      "rewrite the persona, swap assets…) that an SE can hand to Claude or",
      "ChatGPT to modify this demo without re-opening the Builder.",
      "",
      "## Project info",
      "",
      "- **Customer:** " + customer,
      "- **Industry:** " + (project.industry || "—"),
      "- **Audience:** " + (project.audience || "—"),
      "- **Sales stage:** " + (project.salesStage || "—"),
      "- **Products in scope:** " + products,
      "- **Slides:** " + ((state.slides || []).length),
      "- **Personas:** " + ((state.personas || []).length),
      "- **Story acts:** " + ((state.storyActs || []).length),
    ].concat(appsSection).concat(optionalLayersSection(layerOpts)).concat([
      "",
      "## Editing",
      "",
      "1. Open `demo/holodeck.config.js` in any text editor.",
      "2. Update the `customer`, `presenter`, `brand`, and `slides` blocks as needed.",
      "3. Drop logos and images into `demo/assets/` and update the paths in the config.",
      "4. Refresh the browser — no build step.",
      "",
      "## Re-import into the Builder",
      "",
      "Open the Holodeck Builder, click **Import Config**, and paste either",
      "`demo/holodeck.config.js` or `source/holodeck-builder.json`. The builder",
      "will rehydrate setup, story, slides, and recommendations.",
      "",
      "## CX components & iframes",
      "",
      "Embedded CX component slides render AubreyDemo URLs inside an iframe.",
      "Trusted origins (aubreydemo.com) get a normal sandbox; everything else",
      "is sandboxed without `allow-same-origin` so a third-party page can't",
      "read parent state. If a component refuses to load (some sites block",
      "embedding via `X-Frame-Options` or CSP), the slide shows an",
      "**Open in new tab** button as a fallback. To replace or add component",
      "URLs, edit the `builderPlan.cxComponents` array in",
      "`holodeck.config.js` — the `url` field controls what's embedded, and",
      "the `deviceFrame` field controls the phone / desktop / tablet chrome.",
      "",
    ]).join("\n");
  }

  // ─── CLAUDE_MODIFY.md ────────────────────────────────────────
  // Reusable AI-edit prompt file shipped in the export. Delegates to
  // the HOLO_CLAUDE_MODIFY module; falls back to a minimal stub if the
  // module didn't load (e.g. legacy/standalone context).
  function generateClaudeModifyMd(state) {
    if (CLAUDE_MODIFY && CLAUDE_MODIFY.generate) return CLAUDE_MODIFY.generate(state);
    return [
      "# Modify this Holodeck with AI",
      "",
      "All customer content lives in `demo/holodeck.config.js`. Hand this folder",
      "to Claude or ChatGPT and ask it to edit that file — change the brand,",
      "add a slide, rewrite the persona — then refresh the browser. There's no",
      "build step.",
      "",
    ].join("\n");
  }

  // ─── serve.js ────────────────────────────────────────────────
  // Zero-dependency static server shipped in every export. Plain static
  // servers (python3 -m http.server, etc.) 404 on refresh for any in-app
  // route like /apps/retailCab/checkout — these apps are SPAs that render
  // routes like /checkout client-side via the History API, so there's no
  // real file at that path. This falls back to the owning app's (or deck's)
  // index.html for any route-shaped (no file extension) request, so
  // refreshing a deep link works like it would on a real hosting platform.
  function generateServeJs() {
    return [
      "#!/usr/bin/env node",
      "/**",
      " * Zero-dependency static server for this exported Holodeck.",
      " *",
      " * Plain static servers (python3 -m http.server, etc.) 404 on refresh",
      " * for any in-app route like /apps/retailCab/checkout — these apps are",
      " * single-page apps that render routes like /checkout client-side via",
      " * the History API, so there is no real file at that path. This server",
      " * falls back to the owning app's (or the deck's) index.html for any",
      " * route-shaped request (no file extension on the last path segment),",
      " * so refreshing a deep link works.",
      " *",
      " * Usage: node serve.js [port]   (defaults to 8080)",
      " * Run from this unzipped folder itself (same place as README.md).",
      " */",
      "const http = require('http');",
      "const fs = require('fs');",
      "const path = require('path');",
      "const zlib = require('zlib');",
      "",
      "const ROOT = __dirname;",
      "const PORT = Number(process.argv[2]) || 8080;",
      "",
      "// Text assets are safe to gzip; images/fonts/video are already",
      "// compressed formats, so gzipping them again just burns CPU for no",
      "// size win.",
      "const COMPRESSIBLE = new Set(['.html', '.css', '.js', '.mjs', '.json', '.svg', '.txt', '.md']);",
      "",
      "const MIME = {",
      "  '.html': 'text/html; charset=utf-8',",
      "  '.js': 'text/javascript; charset=utf-8',",
      "  '.mjs': 'text/javascript; charset=utf-8',",
      "  '.css': 'text/css; charset=utf-8',",
      "  '.json': 'application/json; charset=utf-8',",
      "  '.png': 'image/png',",
      "  '.jpg': 'image/jpeg',",
      "  '.jpeg': 'image/jpeg',",
      "  '.gif': 'image/gif',",
      "  '.svg': 'image/svg+xml',",
      "  '.webp': 'image/webp',",
      "  '.ico': 'image/x-icon',",
      "  '.woff': 'font/woff',",
      "  '.woff2': 'font/woff2',",
      "  '.ttf': 'font/ttf',",
      "  '.mp4': 'video/mp4',",
      "  '.txt': 'text/plain; charset=utf-8',",
      "  '.md': 'text/markdown; charset=utf-8',",
      "};",
      "",
      "function send(req, res, status, filePath) {",
      "  const ext = path.extname(filePath).toLowerCase();",
      "  fs.readFile(filePath, (err, data) => {",
      "    if (err) { res.writeHead(404); res.end('Not found'); return; }",
      "    const headers = { 'Content-Type': MIME[ext] || 'application/octet-stream' };",
      "    // HTML always revalidates (so edits/deep-link routing changes show up",
      "    // immediately); every other asset is treated as immutable for this",
      "    // export's lifetime — a fresh export is a new unzip, not a live",
      "    // deploy, so there's nothing to invalidate against.",
      "    headers['Cache-Control'] = ext === '.html' ? 'no-cache' : 'public, max-age=31536000, immutable';",
      "    const acceptEncoding = (req.headers['accept-encoding'] || '');",
      "    if (COMPRESSIBLE.has(ext) && acceptEncoding.indexOf('gzip') !== -1) {",
      "      zlib.gzip(data, (gzErr, gzipped) => {",
      "        if (gzErr) { res.writeHead(status, headers); res.end(data); return; }",
      "        headers['Content-Encoding'] = 'gzip';",
      "        headers['Vary'] = 'Accept-Encoding';",
      "        res.writeHead(status, headers);",
      "        res.end(gzipped);",
      "      });",
      "      return;",
      "    }",
      "    res.writeHead(status, headers);",
      "    res.end(data);",
      "  });",
      "}",
      "",
      "// For a route-shaped request under /apps/<id>/... or /demo/..., which",
      "// index.html owns it. Anything else falls back to the hub index.html.",
      "function fallbackIndexFor(pathname) {",
      "  const appMatch = pathname.match(/^\\/apps\\/([^/]+)\\//);",
      "  if (appMatch) return path.join(ROOT, 'apps', appMatch[1], 'index.html');",
      "  if (pathname === '/demo' || pathname.indexOf('/demo/') === 0) {",
      "    return path.join(ROOT, 'demo', 'index.html');",
      "  }",
      "  return path.join(ROOT, 'index.html');",
      "}",
      "",
      "http.createServer((req, res) => {",
      "  let pathname;",
      "  try { pathname = decodeURIComponent(new URL(req.url, 'http://x').pathname); }",
      "  catch (e) { res.writeHead(400); res.end('Bad request'); return; }",
      "",
      "  let filePath = path.join(ROOT, pathname);",
      "  if (!filePath.startsWith(ROOT)) { res.writeHead(400); res.end('Bad request'); return; }",
      "",
      "  fs.stat(filePath, (err, stat) => {",
      "    if (!err && stat.isDirectory()) {",
      "      return send(req, res, 200, path.join(filePath, 'index.html'));",
      "    }",
      "    if (!err && stat.isFile()) {",
      "      return send(req, res, 200, filePath);",
      "    }",
      "    // No real file here. If this looks like an app/demo route (no",
      "    // extension on the last segment), fall back to that app's",
      "    // index.html so client-side routing can take over. A missing file",
      "    // that DOES have an extension (image, script, etc.) stays a real",
      "    // 404 — we don't want to mask a broken asset reference.",
      "    const last = pathname.split('/').pop() || '';",
      "    if (last.indexOf('.') === -1) {",
      "      return send(req, res, 200, fallbackIndexFor(pathname));",
      "    }",
      "    res.writeHead(404); res.end('Not found');",
      "  });",
      "}).listen(PORT, () => {",
      "  console.log('Holodeck static server running at http://localhost:' + PORT + '/');",
      "  console.log('Open http://localhost:' + PORT + '/ to choose what to view.');",
      "});",
      "",
    ].join("\n");
  }

  // ─── HOW_TO_RUN ──────────────────────────────────────────────
  function generateHowToRun(state, layerOpts) {
    const openFile = enabledAppIds(state).length ? "index.html" : "demo/index.html";
    return [
      "# How to run this Holodeck",
      "",
      "## How to run it",
      "",
      "1. Unzip the downloaded file.",
      "2. Open the unzipped folder and **double-click `" + openFile + "`**. It opens in your browser (Chrome works best).",
      "",
      "**Page blank, or something won't load? Run it with Terminal instead:**",
      "",
      "1. Open **Terminal** (press ⌘ + Space, type `Terminal`, press Enter).",
      "2. **First time only:** type `brew install node` and press Enter. Wait for it to finish.",
      "3. Open the unzipped folder in **Finder**.",
      "4. In Terminal type `cd ` (with a space after it), then **drag the folder from Finder into the Terminal window** and press Enter.",
      "5. Type `node serve.js` and press Enter.",
      "6. Open `http://localhost:8080` in your browser.",
      "",
      "Leave Terminal open while you use it. Press Control + C in Terminal to stop.",
      "",
    ].concat(layerOpts && layerOpts.layersApp ? [
      "**Contentful / Slack / Palmata and \"Edit in Contentful\"** are in `apps/retailCab/layers.html` (all in one view) and, as separate pages you can open in their own tabs, `apps/retailCab/storefront.html`, `contentful.html`, `slack.html` and `palmata.html` (also cards on the hub). They open by double-click like everything else — no server needed. Open them in separate tabs of the same browser and they stay in sync.",
      "",
    ] : []).concat(layerOpts && layerOpts.aeoReport ? [
      "`AEO_REPORT.html` (next to `index.html`) opens by double-click too — no server needed. It shows simulated, illustrative data.",
      "",
    ] : []).concat([
      "## What you'll see",
      "",
      "Five polished sections, navigable from the top nav:",
      "",
      "1. **Journey Map** — the customer's end-to-end agentic journey",
      "2. **Intro** — opening vignettes + three-act structure",
      "3. **Meet [Persona]** — persona introduction with wishlist + CTA",
      "4. **Demo** — slide-by-slide moments (timeline, device frames, scenes)",
      "5. **Business Value** — orbit, capabilities, BVS metrics, close",
      "",
      "Use the top nav to jump between sections. Inside each deck section,",
      "click anywhere or press `→` / `Space` to advance, `←` to go back.",
      "",
      "## Why `node serve.js`?",
      "",
      "Some slides embed a built app (Clienteling, Connected Storefront, …) in an iframe,",
      "and browsers are stricter about iframes on `file://` pages. Run",
      "`node serve.js` from **this unzipped folder itself, not the `demo/`",
      "subfolder** — built apps live in a sibling `apps/` folder and load via",
      "`../apps/<app>/index.html`, which only resolves if the server root is",
      "the whole unzipped folder.",
      "",
      "`serve.js` (included in this folder) is a zero-dependency Node static",
      "server written for this export specifically — unlike a plain static",
      "server (e.g. `python3 -m http.server`), it also handles refreshing the",
      "browser on an in-app route (like `/apps/retailCab/checkout`): those apps",
      "are single-page apps that render such routes client-side, so a server",
      "with no fallback 404s on reload. `serve.js` falls back to the right",
      "app's `index.html` for any route-shaped URL so refreshing works.",
      "",
      "## Keyboard shortcuts",
      "",
      "- `→` or `Space` — next slide",
      "- `←` — previous slide",
      "- `Home` — jump to the first slide",
      "- `End` — jump to the last slide",
      "",
      "## What if I want to edit the slides?",
      "",
      "Open `demo/holodeck.config.js`, change any text, and refresh the browser.",
      "Or, re-open the Holodeck Builder, **Import Config** with this file, and",
      "edit visually.",
      "",
    ]).join("\n");
  }

  // ─── Builder metadata ────────────────────────────────────────
  function generateExportMetadata(state, mode) {
    const project = state.project || {};
    const slides = (state.slides || []).map(function (s, i) {
      return {
        order: i,
        id: s.id,
        title: s.title,
        layout: s.layout,
        capabilities: s.capabilities || [],
      };
    });
    const exportedAt = new Date().toISOString();
    return {
      exportedAt:   exportedAt,
      signedUrlsExpireAt: new Date(Date.parse(exportedAt) + SIGNED_URL_TTL_MS).toISOString(),
      builderOrigin: (typeof window !== "undefined" && window.location) ? window.location.origin : "",
      mode:         mode || "polished",
      projectId:    state.id || null,
      projectName:  state.name || project.customerName || "Untitled",
      customerName: project.customerName || "",
      industry:     project.industry || "",
      audience:     project.audience || "",
      salesStage:   project.salesStage || "",
      products:     project.products || [],
      slides:       slides,
      assets:       collectAssetReferences(state),
      personas:     (state.personas || []).map(function (p) { return { id: p.id, name: p.name, role: p.role }; }),
      builderVersion: "1.0.0",
    };
  }

  // ─── Generated demo HTML ─────────────────────────────────────
  function generateDemoIndexHtml(state) {
    const project = state.project || {};
    const title = (state.name || project.customerName || "Holodeck Demo") + " — Holodeck";
    return [
      "<!DOCTYPE html>",
      "<html lang=\"en\">",
      "<head>",
      "  <meta charset=\"UTF-8\" />",
      "  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1\" />",
      "  <title>" + escapeHtml(title) + "</title>",
      "  <link rel=\"stylesheet\" href=\"https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,700;1,400;1,600&family=Inter:wght@300;400;500;600;700;800&display=swap\" />",
      "  <link rel=\"stylesheet\" href=\"css/styles.css\" />",
      "</head>",
      "<body>",
      "  <header class=\"hd-nav\" id=\"hdNav\"></header>",
      "  <main class=\"hd-deck\" id=\"hdDeck\"></main>",
      "  <nav class=\"hd-dots\" id=\"hdDots\"></nav>",
      "  <div class=\"hd-cta\" id=\"hdCta\">Click or → to advance</div>",
      "",
      "  <script src=\"holodeck.config.js\"></script>",
      "  <script src=\"js/renderer.js\"></script>",
      "  <script src=\"js/app.js\"></script>",
      "</body>",
      "</html>",
    ].join("\n");
  }

  // ─── Generated demo CSS ──────────────────────────────────────
  // Inherits the brand colors from the config at runtime.
  function generateDemoCss(state) {
    return [
      "/* Holodeck demo runtime stylesheet — generated by the Holodeck Builder */",
      ":root {",
      "  --hd-primary:   #b22234;",
      "  --hd-secondary: #1a5fa0;",
      "  --hd-accent:    #f5c06a;",
      "  --hd-navy:      #0d1b2e;",
      "  --hd-bg:        #f5f7ff;",
      "  --hd-bg-2:      #eef2fb;",
      "  --hd-card:      #ffffff;",
      "  --hd-line:      rgba(13, 27, 46, 0.10);",
      "  --hd-line-2:    rgba(13, 27, 46, 0.20);",
      "  --hd-ink:       #0d1b2e;",
      "  --hd-ink-2:     #4a5a6a;",
      "  --hd-ink-3:     #7a8fa8;",
      "  --hd-warn:      #c47e1a;",
      "  --hd-good:      #2e7a50;",
      "  --hd-radius:    16px;",
      "  --hd-radius-s:  10px;",
      "  --hd-radius-pill: 22px;",
      "  --hd-shadow:    0 14px 40px rgba(13, 27, 46, 0.12);",
      "  --hd-font-sans: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;",
      "  --hd-font-serif:'Playfair Display', Georgia, serif;",
      "  --hd-nav-h:     56px;",
      "}",
      "",
      "* { box-sizing: border-box; }",
      "html, body { margin: 0; padding: 0; height: 100%; background: var(--hd-bg); color: var(--hd-ink); font-family: var(--hd-font-sans); -webkit-font-smoothing: antialiased; }",
      "",
      "/* Nav */",
      ".hd-nav { position: fixed; top: 0; left: 0; right: 0; height: var(--hd-nav-h); display: flex; align-items: center; justify-content: space-between; padding: 0 22px; background: rgba(255,255,255,0.92); border-bottom: 1px solid var(--hd-line); backdrop-filter: blur(8px); z-index: 50; }",
      ".hd-nav-l { display: flex; align-items: center; gap: 14px; }",
      ".hd-nav-mark { font-family: var(--hd-font-serif); font-size: 18px; font-weight: 700; color: var(--hd-navy); letter-spacing: -0.01em; }",
      ".hd-nav-customer { font-size: 11px; font-weight: 700; color: var(--hd-ink-3); letter-spacing: 0.10em; text-transform: uppercase; }",
      ".hd-nav-r { display: flex; align-items: center; gap: 10px; }",
      ".hd-nav-pill { font-size: 11px; font-weight: 700; color: var(--hd-primary); padding: 5px 12px; border: 1.5px solid var(--hd-primary); border-radius: var(--hd-radius-pill); }",
      "",
      "/* Deck */",
      ".hd-deck { position: relative; width: 100%; height: 100vh; padding-top: var(--hd-nav-h); }",
      ".hd-slide { position: absolute; inset: var(--hd-nav-h) 0 0 0; display: flex; align-items: center; justify-content: center; padding: 36px 40px 70px; opacity: 0; pointer-events: none; transition: opacity 0.4s ease; overflow: auto; }",
      ".hd-slide.is-active { opacity: 1; pointer-events: auto; }",
      ".hd-stage { width: 100%; max-width: 1100px; }",
      "",
      "/* Dots */",
      ".hd-dots { position: fixed; bottom: 18px; left: 50%; transform: translateX(-50%); display: flex; gap: 8px; z-index: 40; }",
      ".hd-dot { width: 9px; height: 9px; border-radius: 50%; background: rgba(178, 34, 52, 0.30); border: 1.5px solid rgba(178, 34, 52, 0.50); cursor: pointer; transition: transform 0.2s ease; }",
      ".hd-dot.is-active { background: var(--hd-primary); border-color: var(--hd-primary); transform: scale(1.35); }",
      ".hd-cta { position: fixed; bottom: 22px; right: 22px; font-size: 11px; font-weight: 700; letter-spacing: 0.06em; color: var(--hd-ink-3); pointer-events: none; z-index: 40; }",
      "",
      "/* Common preview/slide pieces — match the builder previews */",
      ".hp { background: var(--hd-card); border: 1px solid var(--hd-line); border-radius: var(--hd-radius); padding: 32px 36px; box-shadow: var(--hd-shadow); }",
      ".hp-eyebrow { font-size: 12px; font-weight: 800; letter-spacing: 0.14em; text-transform: uppercase; color: var(--hd-primary); margin-bottom: 8px; }",
      ".hp-title { font-family: var(--hd-font-serif); font-size: 44px; font-weight: 700; color: var(--hd-navy); line-height: 1.1; margin: 0 0 12px; letter-spacing: -0.01em; }",
      ".hp-title-customer { color: var(--hd-primary); }",
      ".hp-title-tagline { color: var(--hd-navy); font-style: italic; font-weight: 600; }",
      ".hp-title-faded { color: var(--hd-ink-3); font-style: italic; }",
      ".hp-h3 { font-family: var(--hd-font-serif); font-size: 26px; font-weight: 700; color: var(--hd-navy); margin: 4px 0 16px; }",
      ".hp-sub { font-size: 16px; color: var(--hd-ink-2); line-height: 1.55; max-width: 70ch; margin: 0 0 14px; }",
      ".hp-empty { background: var(--hd-bg-2); border: 1px dashed var(--hd-line-2); padding: 14px 16px; border-radius: var(--hd-radius-s); color: var(--hd-ink-3); font-size: 13px; }",
      ".hp-badges { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 12px; }",
      ".hp-badge { font-size: 10px; font-weight: 800; letter-spacing: 0.10em; text-transform: uppercase; padding: 5px 12px; border-radius: var(--hd-radius-pill); }",
      ".hp-badge.tone-blue { background: rgba(26,95,160,0.12); color: var(--hd-secondary); }",
      ".hp-badge.tone-red  { background: rgba(178,34,52,0.10); color: var(--hd-primary); }",
      ".hp-badge.tone-gold { background: rgba(245,192,106,0.20); color: var(--hd-warn); }",
      ".hp-callout { background: rgba(245,192,106,0.16); color: var(--hd-warn); border-radius: var(--hd-radius-s); padding: 10px 14px; font-size: 13px; margin-top: 14px; }",
      ".hp-disclaimer { color: var(--hd-ink-3); font-size: 11px; margin-top: 12px; font-style: italic; }",
      ".hp-more { color: var(--hd-ink-3); font-size: 12px; margin-top: 8px; }",
      "",
      "/* Hero */",
      ".hp-hero { background: linear-gradient(160deg, #ffffff 0%, var(--hd-bg) 60%, var(--hd-bg-2) 100%); }",
      ".hp-hero-foot { display: flex; gap: 32px; margin-top: 22px; padding-top: 18px; border-top: 1px solid var(--hd-line); }",
      ".hp-foot-label { font-size: 10px; font-weight: 800; letter-spacing: 0.10em; color: var(--hd-ink-3); text-transform: uppercase; }",
      ".hp-foot-value { font-size: 14px; font-weight: 700; color: var(--hd-navy); margin-top: 4px; }",
      ".hp-logo-tag { position: absolute; top: 18px; right: 22px; font-size: 11px; color: var(--hd-ink-3); }",
      "",
      "/* Timeline */",
      ".hp-rail { display: flex; gap: 16px; overflow-x: auto; padding-bottom: 6px; }",
      ".hp-rail-node { flex: 0 0 240px; }",
      ".hp-rail-dot { width: 28px; height: 28px; border-radius: 50%; background: var(--hd-primary); color: #fff; display: inline-flex; align-items: center; justify-content: center; font-size: 11px; font-weight: 800; margin-bottom: 8px; }",
      ".hp-rail-card { background: var(--hd-bg); border: 1px solid var(--hd-line); border-radius: var(--hd-radius-s); padding: 12px 14px; }",
      ".hp-rail-title { font-size: 13px; font-weight: 800; color: var(--hd-navy); }",
      ".hp-rail-meta  { font-size: 11px; color: var(--hd-ink-2); margin-top: 4px; }",
      ".hp-rail-summary { font-size: 12px; color: var(--hd-ink-2); margin-top: 6px; line-height: 1.5; }",
      ".hp-rail-cap   { font-size: 10px; font-weight: 800; color: var(--hd-secondary); margin-top: 6px; letter-spacing: 0.06em; text-transform: uppercase; }",
      ".hp-rail-bv    { font-size: 11px; font-weight: 600; color: var(--hd-warn); margin-top: 4px; }",
      "",
      "/* Demo map */",
      ".hp-demogrid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 14px; }",
      ".hp-democard { background: var(--hd-bg); border: 1px solid var(--hd-line); border-radius: var(--hd-radius-s); padding: 14px 14px; position: relative; }",
      ".hp-demonum { position: absolute; top: 10px; right: 14px; font-size: 10px; font-weight: 800; color: var(--hd-ink-3); letter-spacing: 0.10em; }",
      ".hp-democard-title { font-size: 13px; font-weight: 800; color: var(--hd-navy); padding-right: 30px; }",
      ".hp-democard-channel { font-size: 11px; color: var(--hd-secondary); margin-top: 4px; }",
      ".hp-democard-cap { font-size: 10px; font-weight: 800; color: var(--hd-primary); letter-spacing: 0.06em; text-transform: uppercase; margin-top: 6px; }",
      ".hp-democard-asset { font-size: 11px; color: var(--hd-ink-3); margin-top: 6px; }",
      "",
      "/* Persona */",
      ".hp-persona-row { display: grid; grid-template-columns: 220px 1fr; gap: 24px; align-items: start; }",
      ".hp-persona-l { text-align: center; }",
      ".hp-persona-avatar { width: 96px; height: 96px; border-radius: 50%; background: linear-gradient(135deg, var(--hd-primary), var(--hd-secondary)); color: #fff; display: inline-flex; align-items: center; justify-content: center; font-family: var(--hd-font-serif); font-size: 36px; font-weight: 700; }",
      ".hp-persona-name { font-family: var(--hd-font-serif); font-size: 22px; font-weight: 700; color: var(--hd-navy); margin-top: 10px; }",
      ".hp-persona-role { font-size: 12px; color: var(--hd-ink-3); letter-spacing: 0.06em; text-transform: uppercase; margin-top: 2px; }",
      ".hp-persona-r { display: flex; flex-direction: column; gap: 12px; }",
      ".hp-persona-sec {}",
      ".hp-persona-label { font-size: 10px; font-weight: 800; color: var(--hd-secondary); letter-spacing: 0.10em; text-transform: uppercase; }",
      ".hp-persona-body { font-size: 14px; color: var(--hd-ink); line-height: 1.55; margin-top: 4px; }",
      "",
      "/* Agent chat */",
      ".hp-chat { display: flex; flex-direction: column; gap: 10px; max-width: 540px; margin: 8px 0; }",
      ".hp-chat-bubble { padding: 12px 14px; border-radius: 14px; line-height: 1.45; font-size: 14px; }",
      ".hp-chat-user  { align-self: flex-start; background: var(--hd-bg-2); color: var(--hd-ink); border-bottom-left-radius: 4px; }",
      ".hp-chat-agent { align-self: flex-end; background: var(--hd-primary); color: #fff; border-bottom-right-radius: 4px; }",
      ".hp-chat-who { font-size: 10px; font-weight: 800; letter-spacing: 0.08em; text-transform: uppercase; opacity: 0.75; margin-bottom: 4px; }",
      "",
      "/* Profile */",
      ".hp-profile-card { background: var(--hd-bg); border: 1px solid var(--hd-line); border-radius: var(--hd-radius-s); padding: 18px 20px; }",
      ".hp-profile-head { display: flex; align-items: center; gap: 14px; }",
      ".hp-profile-avatar { width: 52px; height: 52px; border-radius: 50%; background: var(--hd-secondary); color: #fff; display: inline-flex; align-items: center; justify-content: center; font-weight: 800; font-size: 22px; }",
      ".hp-profile-name { font-size: 16px; font-weight: 800; color: var(--hd-navy); }",
      ".hp-profile-role { font-size: 11px; color: var(--hd-ink-3); letter-spacing: 0.06em; text-transform: uppercase; }",
      ".hp-profile-fields { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--hd-line); }",
      ".hp-profile-label { font-size: 10px; font-weight: 800; color: var(--hd-ink-3); letter-spacing: 0.08em; text-transform: uppercase; }",
      ".hp-profile-value { font-size: 13px; font-weight: 600; color: var(--hd-navy); margin-top: 2px; }",
      ".hp-profile-segs { margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--hd-line); }",
      ".hp-chiprow { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }",
      ".hp-chip { font-size: 11px; padding: 3px 10px; border-radius: var(--hd-radius-pill); }",
      ".hp-chip.tone-gold { background: rgba(245,192,106,0.20); color: var(--hd-warn); }",
      ".hp-profile-action { font-size: 13px; color: var(--hd-secondary); margin-top: 14px; padding-top: 12px; border-top: 1px solid var(--hd-line); font-weight: 600; }",
      "",
      "/* Architecture */",
      ".hp-arch-layers { display: flex; flex-direction: column; gap: 10px; }",
      ".hp-arch-layer { background: var(--hd-bg); border: 1px solid var(--hd-line); border-radius: var(--hd-radius-s); padding: 12px 14px; }",
      ".hp-arch-layer-h { font-size: 10px; font-weight: 800; letter-spacing: 0.10em; color: var(--hd-ink-3); text-transform: uppercase; margin-bottom: 8px; }",
      ".hp-arch-layer-row { display: flex; flex-wrap: wrap; gap: 6px; }",
      ".hp-arch-node { font-size: 12px; font-weight: 700; padding: 6px 12px; border-radius: var(--hd-radius-s); border: 1px solid var(--hd-line-2); }",
      ".hp-arch-node.tone-blue { background: rgba(26,95,160,0.08); color: var(--hd-secondary); border-color: rgba(26,95,160,0.30); }",
      ".hp-arch-node.tone-red  { background: rgba(178,34,52,0.08); color: var(--hd-primary);   border-color: rgba(178,34,52,0.30); }",
      ".hp-arch-node.tone-gold { background: rgba(245,192,106,0.18); color: var(--hd-warn); border-color: rgba(245,192,106,0.45); }",
      "",
      "/* Device moment */",
      ".hp-device-stage { display: grid; grid-template-columns: 240px 1fr; gap: 24px; align-items: stretch; }",
      ".hp-device-frame { width: 220px; border-radius: 28px; padding: 14px; background: var(--hd-navy); position: relative; min-height: 360px; }",
      ".hp-device-frame.is-laptop { width: 100%; max-width: 360px; border-radius: 12px; min-height: 220px; }",
      ".hp-device-screen { background: var(--hd-card); border-radius: 18px; height: 100%; padding: 18px 16px; min-height: 320px; display: flex; flex-direction: column; gap: 10px; }",
      ".hp-device-frame.is-laptop .hp-device-screen { min-height: 200px; border-radius: 6px; }",
      ".hp-device-bar { height: 6px; width: 60px; background: var(--hd-line-2); border-radius: 4px; }",
      ".hp-device-headline { font-family: var(--hd-font-serif); font-size: 18px; font-weight: 700; color: var(--hd-navy); line-height: 1.2; }",
      ".hp-device-body { font-size: 12px; color: var(--hd-ink-2); line-height: 1.5; }",
      ".hp-device-cta { margin-top: auto; align-self: flex-start; background: var(--hd-primary); color: #fff; font-size: 11px; font-weight: 800; letter-spacing: 0.06em; padding: 8px 14px; border-radius: var(--hd-radius-pill); text-transform: uppercase; }",
      ".hp-device-narr { display: flex; flex-direction: column; gap: 8px; }",
      ".hp-device-stats { display: flex; gap: 16px; margin-top: auto; padding-top: 12px; border-top: 1px solid var(--hd-line); }",
      ".hp-device-stat-v { font-family: var(--hd-font-serif); font-size: 18px; font-weight: 700; color: var(--hd-primary); }",
      ".hp-device-stat-l { font-size: 10px; color: var(--hd-ink-3); letter-spacing: 0.06em; text-transform: uppercase; }",
      "",
      "/* KPI */",
      ".hp-kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(140px, 1fr)); gap: 12px; }",
      ".hp-kpi-card { background: var(--hd-bg); border: 1px solid var(--hd-line); border-radius: var(--hd-radius-s); padding: 16px 14px; text-align: left; }",
      ".hp-kpi-value { font-family: var(--hd-font-serif); font-size: 30px; font-weight: 700; color: var(--hd-primary); line-height: 1; }",
      ".hp-kpi-label { font-size: 11px; font-weight: 800; color: var(--hd-navy); letter-spacing: 0.06em; text-transform: uppercase; margin-top: 6px; }",
      ".hp-kpi-hint  { font-size: 11px; color: var(--hd-ink-3); margin-top: 6px; }",
      "",
      "/* Executive */",
      ".hp-exec-cols { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 14px; }",
      ".hp-exec-col { background: var(--hd-bg); border: 1px solid var(--hd-line); border-radius: var(--hd-radius-s); padding: 14px 14px; }",
      ".hp-exec-col.hp-faded { color: var(--hd-ink-3); font-style: italic; }",
      ".hp-exec-label { font-size: 10px; font-weight: 800; color: var(--hd-secondary); letter-spacing: 0.10em; text-transform: uppercase; }",
      ".hp-exec-body { font-size: 13px; color: var(--hd-ink); line-height: 1.55; margin-top: 6px; }",
      ".hp-exec-cta { margin-top: 12px; font-size: 13px; font-weight: 700; color: var(--hd-primary); }",
      "",
      "/* Story Foundation */",
      ".hp-foundation-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }",
      ".hp-pillar { background: var(--hd-bg); border: 1px solid var(--hd-line); border-radius: var(--hd-radius-s); padding: 16px 18px; }",
      ".hp-pillar.hp-faded { color: var(--hd-ink-3); font-style: italic; }",
      ".hp-pillar-label { font-size: 10px; font-weight: 800; color: var(--hd-secondary); letter-spacing: 0.10em; text-transform: uppercase; }",
      ".hp-pillar-body { font-size: 14px; color: var(--hd-ink); line-height: 1.55; margin-top: 6px; }",
      "",
      "/* Current vs Future */",
      ".hp-twostate-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }",
      ".hp-side { background: var(--hd-bg); border: 1px solid var(--hd-line); border-radius: var(--hd-radius-s); padding: 16px 18px; }",
      ".hp-side-current { border-left: 4px solid var(--hd-warn); }",
      ".hp-side-future  { border-left: 4px solid var(--hd-good); }",
      ".hp-side.hp-faded { color: var(--hd-ink-3); font-style: italic; }",
      ".hp-side-label { font-size: 10px; font-weight: 800; letter-spacing: 0.10em; text-transform: uppercase; color: var(--hd-ink-3); }",
      ".hp-side-body { font-size: 14px; color: var(--hd-ink); line-height: 1.55; margin-top: 6px; }",
      ".hp-bridge { margin-top: 14px; padding-top: 14px; border-top: 1px solid var(--hd-line); }",
      ".hp-bridge-label { font-size: 10px; font-weight: 800; color: var(--hd-ink-3); letter-spacing: 0.10em; text-transform: uppercase; margin-bottom: 6px; }",
      "",
      "/* Future state */",
      ".hp-future-outs { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 10px; margin-top: 14px; }",
      ".hp-future-out { background: var(--hd-bg); border-left: 4px solid var(--hd-primary); padding: 10px 14px; border-radius: 6px; font-size: 13px; }",
      "",
      "/* Embedded CX */",
      ".hp-embedded-list { display: grid; grid-template-columns: 1fr; gap: 16px; }",
      ".hp-embedded-card { background: var(--hd-bg); border: 1px solid var(--hd-line); border-radius: var(--hd-radius-s); padding: 14px 16px; }",
      ".hp-embedded-head { display: flex; justify-content: space-between; align-items: baseline; gap: 12px; margin-bottom: 10px; }",
      ".hp-embedded-name { font-size: 15px; font-weight: 800; color: var(--hd-navy); }",
      ".hp-embedded-type { font-size: 10px; font-weight: 800; color: var(--hd-ink-3); letter-spacing: 0.10em; text-transform: uppercase; }",
      ".hp-embedded-frame { background: var(--hd-navy); border-radius: 12px; padding: 10px; min-height: 320px; }",
      ".hp-embedded-frame.is-mobile  { width: 280px; max-width: 100%; margin: 0 auto; min-height: 480px; border-radius: 28px; padding: 14px; }",
      ".hp-embedded-frame.is-tablet  { max-width: 600px; }",
      ".hp-embedded-frame.is-desktop { width: 100%; }",
      ".hp-embedded-frame.is-none    { background: transparent; padding: 0; }",
      ".hp-embedded-frame iframe { background: #fff; border-radius: 8px; min-height: 300px; }",
      ".hp-embedded-frame.is-mobile iframe { min-height: 460px; border-radius: 18px; }",
      ".hp-embedded-url { font-family: ui-monospace, monospace; font-size: 11px; color: var(--hd-ink-3); word-break: break-all; padding: 8px 10px; background: rgba(13,27,46,0.04); border-radius: 6px; }",
      ".hp-embedded-link { font-size: 11px; color: var(--hd-secondary); margin-top: 8px; }",
      ".hp-embedded-cta { display: inline-block; margin-top: 10px; font-size: 12px; font-weight: 700; color: var(--hd-primary); text-decoration: none; padding: 6px 12px; border: 1.5px solid var(--hd-primary); border-radius: var(--hd-radius-pill); }",
      ".hp-asset-pill { font-size: 9px; font-weight: 800; letter-spacing: 0.10em; text-transform: uppercase; padding: 3px 9px; border-radius: var(--hd-radius-pill); display: inline-block; }",
      ".hp-asset-pill.tone-red  { background: rgba(178,34,52,0.10); color: var(--hd-primary); }",
      ".hp-asset-pill.tone-gold { background: rgba(245,192,106,0.20); color: var(--hd-warn); }",
      ".hp-asset-pill.tone-good { background: rgba(46,122,80,0.12); color: var(--hd-good); }",
      "",
      "/* Next steps */",
      ".hp-next-list { padding-left: 22px; line-height: 1.8; font-size: 14px; color: var(--hd-ink); }",
      ".hp-next-item { padding: 6px 0; }",
      "",
      "/* Unknown */",
      ".hp-unknown { background: var(--hd-bg); border-style: dashed; }",
      "",
      "/* Section banners between slide groups */",
      ".hd-section-banner { position: absolute; top: var(--hd-nav-h); left: 0; right: 0; padding: 6px 22px; background: rgba(13,27,46,0.90); color: #fff; font-size: 11px; font-weight: 800; letter-spacing: 0.12em; text-transform: uppercase; z-index: 30; pointer-events: none; }",
      ".hd-section-banner span { color: rgba(255,255,255,0.55); margin-right: 10px; font-weight: 600; }",
      "",
      "@media (max-width: 760px) {",
      "  .hp { padding: 22px 18px; }",
      "  .hp-title { font-size: 30px; }",
      "  .hp-h3 { font-size: 20px; }",
      "  .hp-persona-row, .hp-device-stage, .hp-foundation-grid, .hp-twostate-cols { grid-template-columns: 1fr; }",
      "  .hp-exec-cols { grid-template-columns: 1fr; }",
      "}",
      "",
    ].join("\n");
  }

  // ─── Generated demo runtime: app.js (boot + nav + sections) ──
  function generateDemoAppJs(state) {
    return [
      "/* Holodeck demo runtime — boot, navigation, keyboard. Generated. */",
      "(function () {",
      "  \"use strict\";",
      "  const cfg = window.HOLODECK_CONFIG || {};",
      "  const plan = cfg.builderPlan || {};",
      "  const slides = (plan.slides || []).slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); });",
      "  const project = cfg.customer || {};",
      "  const brand = cfg.brand || {};",
      "  const root = document.documentElement;",
      "  if (brand.primaryColor)   root.style.setProperty(\"--hd-primary\",   brand.primaryColor);",
      "  if (brand.secondaryColor) root.style.setProperty(\"--hd-secondary\", brand.secondaryColor);",
      "  if (brand.accentColor)    root.style.setProperty(\"--hd-accent\",    brand.accentColor);",
      "",
      "  const SECTION_LABELS = {",
      "    \"intro\":          \"Intro\",",
      "    \"journey-map\":    \"Journey Map\",",
      "    \"meet-persona\":   \"Meet the Persona\",",
      "    \"demo\":           \"Demo\",",
      "    \"business-value\": \"Business Value\"",
      "  };",
      "  const personas = (plan.personas || []);",
      "  const personaFirstName = personas[0] && personas[0].name ? String(personas[0].name).split(/\\s+/)[0] : \"\";",
      "  function sectionLabel(id) {",
      "    if (id === \"meet-persona\" && personaFirstName) return \"Meet \" + personaFirstName;",
      "    return SECTION_LABELS[id] || \"\";",
      "  }",
      "",
      "  // Build nav",
      "  const nav = document.getElementById(\"hdNav\");",
      "  nav.innerHTML = \"\";",
      "  const navL = document.createElement(\"div\"); navL.className = \"hd-nav-l\";",
      "  const mark = document.createElement(\"div\"); mark.className = \"hd-nav-mark\";",
      "  mark.textContent = (project.name || \"Holodeck\");",
      "  navL.appendChild(mark);",
      "  if (project.industry) {",
      "    const c = document.createElement(\"div\"); c.className = \"hd-nav-customer\"; c.textContent = project.industry;",
      "    navL.appendChild(c);",
      "  }",
      "  nav.appendChild(navL);",
      "  const navR = document.createElement(\"div\"); navR.className = \"hd-nav-r\";",
      "  const pill = document.createElement(\"div\"); pill.className = \"hd-nav-pill\"; pill.textContent = \"Salesforce\";",
      "  navR.appendChild(pill);",
      "  nav.appendChild(navR);",
      "  document.title = (project.name || \"Holodeck\") + \" — Holodeck\";",
      "",
      "  // Build deck — slides are pre-grouped by section via their sectionId.",
      "  const deck = document.getElementById(\"hdDeck\");",
      "  const dots = document.getElementById(\"hdDots\");",
      "  deck.innerHTML = \"\";",
      "  dots.innerHTML = \"\";",
      "  if (!slides.length) {",
      "    const empty = document.createElement(\"div\");",
      "    empty.className = \"hd-slide is-active\";",
      "    empty.innerHTML = '<div class=\"hd-stage\"><div class=\"hp\"><div class=\"hp-eyebrow\">Empty deck</div><h2 class=\"hp-title\">No slides selected yet.</h2><p class=\"hp-sub\">Open holodeck.config.js or re-export from the Holodeck Builder.</p></div></div>';",
      "    deck.appendChild(empty);",
      "    return;",
      "  }",
      "",
      "  slides.forEach(function (s, i) {",
      "    const slideEl = document.createElement(\"section\");",
      "    slideEl.className = \"hd-slide\" + (i === 0 ? \" is-active\" : \"\");",
      "    if (s.sectionId) {",
      "      const banner = document.createElement(\"div\");",
      "      banner.className = \"hd-section-banner\";",
      "      const lbl = sectionLabel(s.sectionId);",
      "      if (lbl) {",
      "        const sp = document.createElement(\"span\"); sp.textContent = \"Section\"; banner.appendChild(sp); banner.appendChild(document.createTextNode(lbl));",
      "        slideEl.appendChild(banner);",
      "      }",
      "    }",
      "    const stage = document.createElement(\"div\"); stage.className = \"hd-stage\";",
      "    const block = window.HOLODECK_RENDER && window.HOLODECK_RENDER.renderSlide(s, cfg);",
      "    if (block) stage.appendChild(block);",
      "    slideEl.appendChild(stage);",
      "    deck.appendChild(slideEl);",
      "    const dot = document.createElement(\"button\");",
      "    dot.className = \"hd-dot\" + (i === 0 ? \" is-active\" : \"\");",
      "    dot.title = (s.title || \"Slide \" + (i + 1));",
      "    dot.addEventListener(\"click\", function () { go(i); });",
      "    dots.appendChild(dot);",
      "  });",
      "",
      "  let current = 0;",
      "  function go(i) {",
      "    if (i < 0 || i >= slides.length) return;",
      "    current = i;",
      "    Array.prototype.forEach.call(deck.children, function (s, idx) {",
      "      s.classList.toggle(\"is-active\", idx === i);",
      "    });",
      "    Array.prototype.forEach.call(dots.children, function (d, idx) {",
      "      d.classList.toggle(\"is-active\", idx === i);",
      "    });",
      "  }",
      "",
      "  document.addEventListener(\"keydown\", function (e) {",
      "    if (e.key === \"ArrowRight\" || e.key === \" \") go(current + 1);",
      "    else if (e.key === \"ArrowLeft\") go(current - 1);",
      "    else if (e.key === \"Home\") go(0);",
      "    else if (e.key === \"End\") go(slides.length - 1);",
      "  });",
      "  deck.addEventListener(\"click\", function (e) {",
      "    // Don't advance from clicks on iframes, links, buttons, etc.",
      "    if (e.target.closest(\"a, button, input, select, textarea, iframe, .hp-embedded-card\")) return;",
      "    go(current + 1);",
      "  });",
      "})();",
      "",
    ].join("\n");
  }

  // ─── Generated demo runtime: renderer.js ─────────────────────
  // Reuses the same DOM-building approach as preview-renderer.js so
  // the exported demo looks just like the builder previews.
  function generateDemoRendererJs(state) {
    // Re-emit the layout renderers from preview-renderer.js into the
    // exported demo. We do this by re-defining the same functions in
    // a self-contained file so the demo doesn't depend on the builder.
    return [
      "/* Holodeck demo renderer — layout-aware slide rendering. Generated. */",
      "(function (global) {",
      "  \"use strict\";",
      "",
      "  function el(tag, attrs, children) {",
      "    const node = document.createElement(tag);",
      "    if (attrs) Object.keys(attrs).forEach(function (k) {",
      "      if (k === \"class\") node.className = attrs[k];",
      "      else if (k === \"style\") node.setAttribute(\"style\", attrs[k]);",
      "      else if (k === \"text\") node.textContent = attrs[k];",
      "      else node.setAttribute(k, attrs[k]);",
      "    });",
      "    (children || []).forEach(function (c) {",
      "      if (c == null || c === false) return;",
      "      node.appendChild(typeof c === \"string\" ? document.createTextNode(c) : c);",
      "    });",
      "    return node;",
      "  }",
      "",
      "  function truncate(s, max) {",
      "    if (!s) return \"\";",
      "    s = String(s).replace(/\\s+/g, \" \").trim();",
      "    if (s.length <= max) return s;",
      "    return s.slice(0, max - 1).replace(/\\s+\\S*$/, \"\") + \"…\";",
      "  }",
      "",
      "  function pickPersona(plan, slide) {",
      "    if (!plan || !plan.personas) return null;",
      "    if (slide && slide.persona) {",
      "      const match = plan.personas.find(function (p) { return p.name === slide.persona; });",
      "      if (match) return match;",
      "    }",
      "    return plan.personas[0] || null;",
      "  }",
      "",
      "  function deriveKpis(plan) {",
      "    const products = (plan && plan.products) || [];",
      "    const industry = (plan && plan.industry) || \"\";",
      "    const out = [];",
      "    function push(v, l, h) { out.push({ value: v, label: l, hint: h }); }",
      "    if (industry === \"Retail\" || industry === \"Consumer Goods\" || products.indexOf(\"Commerce\") >= 0) {",
      "      push(\"XX%\", \"Conversion Lift\", \"from personalized journeys\");",
      "      push(\"+$XX\", \"Average Order Value\", \"with AI recommendations\");",
      "    }",
      "    if (products.indexOf(\"Loyalty\") >= 0) push(\"XX%\", \"Loyalty Enrollment\", \"tier upgrades & sign-ups\");",
      "    if (products.indexOf(\"Service Cloud\") >= 0 || products.indexOf(\"Agentforce\") >= 0) push(\"XX%\", \"Service Efficiency\", \"agent + autonomous deflection\");",
      "    if (industry === \"Hospitality\" || industry === \"Travel\") push(\"XXx\", \"Repeat Booking Rate\", \"across stays / trips\");",
      "    if (out.length < 3) push(\"XX%\", \"Revenue Lift\", \"from connected experiences\");",
      "    if (out.length < 4) push(\"XXh\", \"Time Saved\", \"per associate per week\");",
      "    return out.slice(0, 5);",
      "  }",
      "",
      "  function getData(slide, cfg) {",
      "    const plan = (cfg && cfg.builderPlan) || {};",
      "    const project = (cfg && cfg.customer) || {};",
      "    const products = plan.products || [];",
      "    const cx = plan.cxComponents || [];",
      "    const linkedCx = ((slide && slide.linkedCxComponentIds) || []).map(function (id) { return cx.find(function (c) { return c.id === id; }); }).filter(Boolean);",
      "    return {",
      "      slide: slide || {},",
      "      title: (slide && slide.title) || \"Untitled\",",
      "      customerName: project.name || \"\",",
      "      industry:     project.industry || \"\",",
      "      audience:     plan.audience || \"\",",
      "      salesStage:   plan.salesStage || \"\",",
      "      products:     products,",
      "      capabilities: (slide && slide.capabilities) || products,",
      "      persona:      pickPersona(plan, slide),",
      "      personas:     plan.personas || [],",
      "      acts:         plan.storyActs || [],",
      "      story:        (plan.story || {}),",
      "      foundations:  (plan.storyFoundations || {}),",
      "      cxComponents: cx,",
      "      linkedCxComponents: linkedCx,",
      "      theme:        plan.theme || \"\",",
      "      kpis:         deriveKpis({ products: products, industry: project.industry }),",
      "    };",
      "  }",
      "  function safeUrl(s) { if (!s) return \"\"; try { const u = new URL(s); return (u.protocol === \"http:\" || u.protocol === \"https:\") ? u.toString() : \"\"; } catch (e) { return \"\"; } }",
      "  const TRUSTED_IFRAME_HOSTS = [\"aubreydemo.com\"];",
      "  function isTrustedIframeOrigin(s) { if (!s) return false; try { const u = new URL(s); return TRUSTED_IFRAME_HOSTS.some(function (h) { return u.hostname === h || u.hostname.endsWith(\".\" + h); }); } catch (e) { return false; } }",
      "",
      "  // Each layout renderer mirrors the builder's preview-renderer.",
      "  const RENDERERS = {",
      "    hero: function (data) {",
      "      const root = el(\"div\", { class: \"hp hp-hero\" });",
      "      root.appendChild(el(\"div\", { class: \"hp-eyebrow\", text: [data.industry, data.salesStage].filter(Boolean).join(\" · \") || \"Holodeck\" }));",
      "      root.appendChild(el(\"h2\", { class: \"hp-title\" }, [",
      "        el(\"span\", { class: \"hp-title-customer\", text: data.customerName || \"Customer\" }),",
      "        el(\"br\"), el(\"span\", { class: \"hp-title-tagline\", text: data.theme || \"+ Salesforce\" }),",
      "      ]));",
      "      root.appendChild(el(\"p\", { class: \"hp-sub\", text: data.story.futureVision || data.story.bigProblem || \"Add a future-state vision.\" }));",
      "      const badges = el(\"div\", { class: \"hp-badges\" });",
      "      data.products.slice(0, 6).forEach(function (p) { badges.appendChild(el(\"span\", { class: \"hp-badge tone-blue\", text: p })); });",
      "      if (data.products.length) root.appendChild(badges);",
      "      return root;",
      "    },",
      "    journeyTimeline: function (data) {",
      "      const root = el(\"div\", { class: \"hp hp-timeline\" });",
      "      root.appendChild(el(\"div\", { class: \"hp-eyebrow\", text: \"Customer journey\" }));",
      "      root.appendChild(el(\"h3\", { class: \"hp-h3\", text: data.customerName ? \"How \" + data.customerName + \" moves through the journey\" : \"Customer journey\" }));",
      "      if (!data.acts.length) return (root.appendChild(el(\"div\", { class: \"hp-empty\", text: \"Add story acts to populate this timeline.\" })), root);",
      "      const rail = el(\"div\", { class: \"hp-rail\" });",
      "      data.acts.slice(0, 8).forEach(function (a, i) {",
      "        rail.appendChild(el(\"div\", { class: \"hp-rail-node\" }, [",
      "          el(\"div\", { class: \"hp-rail-dot\" }, [el(\"span\", { text: String(i + 1) })]),",
      "          el(\"div\", { class: \"hp-rail-card\" }, [",
      "            a.title ? el(\"div\", { class: \"hp-rail-title\", text: a.title }) : null,",
      "            a.persona ? el(\"div\", { class: \"hp-rail-meta\", text: \"👤 \" + a.persona }) : null,",
      "            a.channel ? el(\"div\", { class: \"hp-rail-meta\", text: \"📱 \" + a.channel }) : null,",
      "            a.summary ? el(\"div\", { class: \"hp-rail-summary\", text: truncate(a.summary, 180) }) : null,",
      "            a.salesforceCapabilities ? el(\"div\", { class: \"hp-rail-cap\", text: a.salesforceCapabilities }) : null,",
      "            a.businessValue ? el(\"div\", { class: \"hp-rail-bv\", text: \"→ \" + a.businessValue }) : null,",
      "          ]),",
      "        ]));",
      "      });",
      "      root.appendChild(rail);",
      "      return root;",
      "    },",
      "    demoMap: function (data) {",
      "      const root = el(\"div\", { class: \"hp hp-demomap\" });",
      "      root.appendChild(el(\"div\", { class: \"hp-eyebrow\", text: \"Demo map\" }));",
      "      root.appendChild(el(\"h3\", { class: \"hp-h3\", text: \"End-to-end demo flow\" }));",
      "      if (!data.acts.length) return (root.appendChild(el(\"div\", { class: \"hp-empty\", text: \"Add story acts to map the demo.\" })), root);",
      "      const grid = el(\"div\", { class: \"hp-demogrid\" });",
      "      data.acts.slice(0, 8).forEach(function (a, i) {",
      "        grid.appendChild(el(\"div\", { class: \"hp-democard\" }, [",
      "          el(\"div\", { class: \"hp-demonum\", text: String(i + 1).padStart(2, \"0\") }),",
      "          a.title ? el(\"div\", { class: \"hp-democard-title\", text: a.title }) : null,",
      "          a.channel ? el(\"div\", { class: \"hp-democard-channel\", text: a.channel }) : null,",
      "          a.salesforceCapabilities ? el(\"div\", { class: \"hp-democard-cap\", text: a.salesforceCapabilities }) : null,",
      "          a.requiredAssets ? el(\"div\", { class: \"hp-democard-asset\", text: \"📎 \" + a.requiredAssets }) : null,",
      "        ]));",
      "      });",
      "      root.appendChild(grid);",
      "      return root;",
      "    },",
      "    personaCard: function (data) {",
      "      const root = el(\"div\", { class: \"hp hp-persona\" });",
      "      const p = data.persona;",
      "      root.appendChild(el(\"div\", { class: \"hp-eyebrow\", text: \"Meet the persona\" }));",
      "      if (!p) return (root.appendChild(el(\"div\", { class: \"hp-empty\", text: \"Add a persona — name, role, goals, pain points.\" })), root);",
      "      const left = el(\"div\", { class: \"hp-persona-l\" }, [",
      "        el(\"div\", { class: \"hp-persona-avatar\", text: (p.name || \"?\").slice(0, 1).toUpperCase() }),",
      "        el(\"div\", { class: \"hp-persona-name\", text: p.name || \"—\" }),",
      "        p.role ? el(\"div\", { class: \"hp-persona-role\", text: p.role }) : null,",
      "      ]);",
      "      const right = el(\"div\", { class: \"hp-persona-r\" }, [",
      "        p.goals ? el(\"div\", { class: \"hp-persona-sec\" }, [el(\"div\", { class: \"hp-persona-label\", text: \"Goals\" }), el(\"div\", { class: \"hp-persona-body\", text: truncate(p.goals, 240) })]) : null,",
      "        p.painPoints ? el(\"div\", { class: \"hp-persona-sec\" }, [el(\"div\", { class: \"hp-persona-label\", text: \"Pain points\" }), el(\"div\", { class: \"hp-persona-body\", text: truncate(p.painPoints, 240) })]) : null,",
      "        p.demoRelevance ? el(\"div\", { class: \"hp-persona-sec\" }, [el(\"div\", { class: \"hp-persona-label\", text: \"Why she anchors the demo\" }), el(\"div\", { class: \"hp-persona-body\", text: truncate(p.demoRelevance, 240) })]) : null,",
      "      ]);",
      "      root.appendChild(el(\"div\", { class: \"hp-persona-row\" }, [left, right]));",
      "      return root;",
      "    },",
      "    agentConversation: function (data) {",
      "      const root = el(\"div\", { class: \"hp hp-agent\" });",
      "      root.appendChild(el(\"div\", { class: \"hp-eyebrow\", text: \"Agentforce moment\" }));",
      "      const personaName = (data.persona && data.persona.name) || data.customerName || \"Customer\";",
      "      root.appendChild(el(\"h3\", { class: \"hp-h3\", text: personaName + \" · live conversation\" }));",
      "      const conv = el(\"div\", { class: \"hp-chat\" });",
      "      const userMsg = (data.persona && data.persona.painPoints) ? truncate(data.persona.painPoints, 80) : \"I need help. Where do I start?\";",
      "      const agentMsg = data.story.futureVision ? truncate(data.story.futureVision, 140) : \"Here's what I'd recommend, grounded in your unified profile.\";",
      "      conv.appendChild(el(\"div\", { class: \"hp-chat-bubble hp-chat-user\" }, [el(\"div\", { class: \"hp-chat-who\", text: personaName }), el(\"div\", { class: \"hp-chat-body\", text: userMsg })]));",
      "      conv.appendChild(el(\"div\", { class: \"hp-chat-bubble hp-chat-agent\" }, [el(\"div\", { class: \"hp-chat-who\", text: \"Agentforce\" }), el(\"div\", { class: \"hp-chat-body\", text: agentMsg })]));",
      "      root.appendChild(conv);",
      "      return root;",
      "    },",
      "    unifiedProfile: function (data) {",
      "      const root = el(\"div\", { class: \"hp hp-profile\" });",
      "      root.appendChild(el(\"div\", { class: \"hp-eyebrow\", text: \"Data Cloud · Unified Profile\" }));",
      "      const p = data.persona;",
      "      if (!p) return (root.appendChild(el(\"div\", { class: \"hp-empty\", text: \"Add a persona.\" })), root);",
      "      const card = el(\"div\", { class: \"hp-profile-card\" }, [",
      "        el(\"div\", { class: \"hp-profile-head\" }, [",
      "          el(\"div\", { class: \"hp-profile-avatar\", text: (p.name || \"?\").slice(0, 1).toUpperCase() }),",
      "          el(\"div\", {}, [el(\"div\", { class: \"hp-profile-name\", text: p.name || \"—\" }), el(\"div\", { class: \"hp-profile-role\", text: p.role || \"\" })]),",
      "        ]),",
      "      ]);",
      "      const fields = el(\"div\", { class: \"hp-profile-fields\" });",
      "      [[\"Industry\", data.industry], [\"Customer\", data.customerName], [\"Goal\", p.goals && truncate(p.goals, 60)]].forEach(function (kv) {",
      "        if (!kv[1]) return;",
      "        fields.appendChild(el(\"div\", { class: \"hp-profile-field\" }, [el(\"div\", { class: \"hp-profile-label\", text: kv[0] }), el(\"div\", { class: \"hp-profile-value\", text: kv[1] })]));",
      "      });",
      "      card.appendChild(fields);",
      "      root.appendChild(card);",
      "      return root;",
      "    },",
      "    architecture: function (data) {",
      "      const root = el(\"div\", { class: \"hp hp-arch\" });",
      "      root.appendChild(el(\"div\", { class: \"hp-eyebrow\", text: \"Solution architecture\" }));",
      "      root.appendChild(el(\"h3\", { class: \"hp-h3\", text: data.customerName ? data.customerName + \" · platform map\" : \"Platform map\" }));",
      "      const layers = el(\"div\", { class: \"hp-arch-layers\" });",
      "      function layer(t, items, tone) {",
      "        return el(\"div\", { class: \"hp-arch-layer\" }, [el(\"div\", { class: \"hp-arch-layer-h\", text: t }), el(\"div\", { class: \"hp-arch-layer-row\" }, items.map(function (it) { return el(\"span\", { class: \"hp-arch-node \" + tone, text: it }); }))]);",
      "      }",
      "      layers.appendChild(layer(\"Data Sources\", [\"Web\", \"Mobile\", \"POS\", \"Email\", \"Service\"], \"tone-blue\"));",
      "      layers.appendChild(layer(\"Salesforce Platform\", data.products.length ? data.products : [\"Pick products\"], \"tone-red\"));",
      "      layers.appendChild(layer(\"Channels & Devices\", [\"Storefront\", \"App\", \"SMS\", \"Email\", \"Agent\"], \"tone-gold\"));",
      "      root.appendChild(layers);",
      "      return root;",
      "    },",
      "    deviceMoment: function (data) {",
      "      const root = el(\"div\", { class: \"hp hp-device\" });",
      "      const act = data.acts[0] || {};",
      "      const channel = act.channel || \"Phone\";",
      "      const isLaptop = /laptop|macbook|web|desktop|store|associate|console/i.test(channel);",
      "      root.appendChild(el(\"div\", { class: \"hp-eyebrow\", text: \"Channel · \" + channel }));",
      "      const stage = el(\"div\", { class: \"hp-device-stage\" });",
      "      const device = el(\"div\", { class: \"hp-device-frame \" + (isLaptop ? \"is-laptop\" : \"is-phone\") });",
      "      const screen = el(\"div\", { class: \"hp-device-screen\" });",
      "      screen.appendChild(el(\"div\", { class: \"hp-device-bar\" }));",
      "      screen.appendChild(el(\"div\", { class: \"hp-device-headline\", text: act.demoMoment || \"Product moment\" }));",
      "      if (act.summary) screen.appendChild(el(\"div\", { class: \"hp-device-body\", text: truncate(act.summary, 120) }));",
      "      screen.appendChild(el(\"div\", { class: \"hp-device-cta\", text: act.businessValue ? truncate(act.businessValue, 40) : \"Take action\" }));",
      "      device.appendChild(screen);",
      "      stage.appendChild(device);",
      "      const right = el(\"div\", { class: \"hp-device-narr\" }, [",
      "        el(\"div\", { class: \"hp-eyebrow\", text: act.salesforceCapabilities || data.products.slice(0, 2).join(\" · \") }),",
      "        el(\"h3\", { class: \"hp-h3\", text: act.title || \"Live moment\" }),",
      "        el(\"p\", { class: \"hp-sub\", text: act.summary || data.story.bigProblem || \"\" }),",
      "      ]);",
      "      stage.appendChild(right);",
      "      root.appendChild(stage);",
      "      return root;",
      "    },",
      "    kpiScorecard: function (data) {",
      "      const root = el(\"div\", { class: \"hp hp-kpi\" });",
      "      root.appendChild(el(\"div\", { class: \"hp-eyebrow\", text: \"Business value\" }));",
      "      root.appendChild(el(\"h3\", { class: \"hp-h3\", text: data.customerName ? \"Why \" + data.customerName + \" wins\" : \"Business value scorecard\" }));",
      "      const grid = el(\"div\", { class: \"hp-kpi-grid\" });",
      "      data.kpis.slice(0, 5).forEach(function (k) {",
      "        grid.appendChild(el(\"div\", { class: \"hp-kpi-card\" }, [",
      "          el(\"div\", { class: \"hp-kpi-value\", text: k.value }),",
      "          el(\"div\", { class: \"hp-kpi-label\", text: k.label }),",
      "          k.hint ? el(\"div\", { class: \"hp-kpi-hint\", text: k.hint }) : null,",
      "        ]));",
      "      });",
      "      root.appendChild(grid);",
      "      if (data.story.businessValueMoments) root.appendChild(el(\"div\", { class: \"hp-callout\", text: truncate(data.story.businessValueMoments, 280) }));",
      "      root.appendChild(el(\"div\", { class: \"hp-disclaimer\", text: \"Replace XX% / +$XX / XXh placeholders with BVS-approved values before presenting.\" }));",
      "      return root;",
      "    },",
      "    executiveSummary: function (data) {",
      "      const root = el(\"div\", { class: \"hp hp-exec\" });",
      "      root.appendChild(el(\"div\", { class: \"hp-eyebrow\", text: \"Executive view\" }));",
      "      root.appendChild(el(\"h3\", { class: \"hp-h3\", text: data.customerName ? data.customerName + \" — the takeaway\" : \"The takeaway\" }));",
      "      const cols = el(\"div\", { class: \"hp-exec-cols\" });",
      "      function col(label, body) { return el(\"div\", { class: \"hp-exec-col\" }, [el(\"div\", { class: \"hp-exec-label\", text: label }), el(\"div\", { class: \"hp-exec-body\", text: truncate(body, 240) })]); }",
      "      cols.appendChild(col(\"Challenge\", data.story.bigProblem || data.story.currentPain || \"Add a current-state pain.\"));",
      "      cols.appendChild(col(\"Future state\", data.story.futureVision || \"Add the future-state vision.\"));",
      "      cols.appendChild(col(\"Capabilities\", data.products.length ? data.products.join(\" · \") : \"Pick products.\"));",
      "      root.appendChild(cols);",
      "      if (data.story.executiveTakeaway) root.appendChild(el(\"div\", { class: \"hp-callout\", text: \"Impact: \" + truncate(data.story.executiveTakeaway, 240) }));",
      "      return root;",
      "    },",
      "    storyFoundation: function (data) {",
      "      const f = data.foundations || {};",
      "      const root = el(\"div\", { class: \"hp hp-foundation\" });",
      "      root.appendChild(el(\"div\", { class: \"hp-eyebrow\", text: \"Story foundation\" }));",
      "      root.appendChild(el(\"h3\", { class: \"hp-h3\", text: data.customerName ? \"Why \" + data.customerName + \" — and why now\" : \"Why this matters\" }));",
      "      const grid = el(\"div\", { class: \"hp-foundation-grid\" });",
      "      function pillar(label, body) { return el(\"div\", { class: \"hp-pillar\" }, [el(\"div\", { class: \"hp-pillar-label\", text: label }), el(\"div\", { class: \"hp-pillar-body\", text: truncate(body, 200) })]); }",
      "      grid.appendChild(pillar(\"Business problem\",      f.businessProblem || data.story.bigProblem || \"Add the business problem.\"));",
      "      grid.appendChild(pillar(\"Current-state pain\",    f.currentStatePain || data.story.currentPain || \"Add the current pain.\"));",
      "      grid.appendChild(pillar(\"Future-state vision\",   f.futureStateVision || data.story.futureVision || \"Add the future vision.\"));",
      "      grid.appendChild(pillar(\"Transformation thesis\", f.transformationThesis || \"Connect data + AI + CX.\"));",
      "      root.appendChild(grid);",
      "      if (f.primaryNarrative) root.appendChild(el(\"div\", { class: \"hp-callout\", text: truncate(f.primaryNarrative, 240) }));",
      "      return root;",
      "    },",
      "    currentFutureState: function (data) {",
      "      const f = data.foundations || {};",
      "      const root = el(\"div\", { class: \"hp hp-twostate\" });",
      "      root.appendChild(el(\"div\", { class: \"hp-eyebrow\", text: \"Before / After\" }));",
      "      root.appendChild(el(\"h3\", { class: \"hp-h3\", text: \"From today to a connected future\" }));",
      "      const cols = el(\"div\", { class: \"hp-twostate-cols\" });",
      "      function side(klass, label, body) { return el(\"div\", { class: \"hp-side \" + klass }, [el(\"div\", { class: \"hp-side-label\", text: label }), el(\"div\", { class: \"hp-side-body\", text: truncate(body, 240) })]); }",
      "      cols.appendChild(side(\"hp-side-current\", \"Today\", f.currentStatePain || data.story.currentPain || \"Add the current pain.\"));",
      "      cols.appendChild(side(\"hp-side-future\",  \"Tomorrow\", f.futureStateVision || data.story.futureVision || \"Add the future vision.\"));",
      "      root.appendChild(cols);",
      "      if (data.products.length) {",
      "        const bridge = el(\"div\", { class: \"hp-bridge\" });",
      "        bridge.appendChild(el(\"div\", { class: \"hp-bridge-label\", text: \"What gets us there\" }));",
      "        const badges = el(\"div\", { class: \"hp-badges\" });",
      "        data.products.slice(0, 6).forEach(function (p) { badges.appendChild(el(\"span\", { class: \"hp-badge tone-red\", text: p })); });",
      "        bridge.appendChild(badges);",
      "        root.appendChild(bridge);",
      "      }",
      "      return root;",
      "    },",
      "    futureState: function (data) {",
      "      const f = data.foundations || {};",
      "      const root = el(\"div\", { class: \"hp hp-future\" });",
      "      root.appendChild(el(\"div\", { class: \"hp-eyebrow\", text: \"Future-state vision\" }));",
      "      root.appendChild(el(\"h3\", { class: \"hp-h3\", text: data.customerName ? data.customerName + \" — the future state\" : \"What good looks like\" }));",
      "      root.appendChild(el(\"p\", { class: \"hp-sub\", text: truncate(f.futureStateVision || data.story.futureVision || \"\", 360) }));",
      "      const outs = el(\"div\", { class: \"hp-future-outs\" });",
      "      ((f.valueDrivers || []).slice(0, 4)).forEach(function (v) { outs.appendChild(el(\"div\", { class: \"hp-future-out\", text: v })); });",
      "      if (outs.children.length) root.appendChild(outs);",
      "      return root;",
      "    },",
      "    embeddedCxComponent: function (data) {",
      "      const root = el(\"div\", { class: \"hp hp-embedded\" });",
      "      root.appendChild(el(\"div\", { class: \"hp-eyebrow\", text: \"Live CX component\" }));",
      "      const items = data.linkedCxComponents.length ? data.linkedCxComponents : data.cxComponents.slice(0, 1);",
      "      root.appendChild(el(\"h3\", { class: \"hp-h3\", text: items.length === 1 ? items[0].name : (data.title || \"Embedded demo moment\") }));",
      "      if (!items.length) {",
      "        root.appendChild(el(\"div\", { class: \"hp-empty\", text: \"Link an AubreyDemo CX component to embed it here.\" }));",
      "        return root;",
      "      }",
      "      const list = el(\"div\", { class: \"hp-embedded-list\" });",
      "      items.slice(0, 3).forEach(function (c) {",
      "        const card = el(\"div\", { class: \"hp-embedded-card\" });",
      "        card.appendChild(el(\"div\", { class: \"hp-embedded-head\" }, [",
      "          el(\"div\", { class: \"hp-embedded-name\", text: c.name || \"(unnamed)\" }),",
      "          el(\"div\", { class: \"hp-embedded-type\", text: (c.type || \"web\") + \" · \" + (c.deviceFrame || \"mobile\") }),",
      "        ]));",
      "        const url = safeUrl(c.url);",
      "        const trusted = isTrustedIframeOrigin(url);",
      "        if (url && c.iframeAllowed !== false) {",
      "          const wrap = el(\"div\", { class: \"hp-embedded-frame is-\" + (c.deviceFrame || \"mobile\") });",
      "          const ifr = document.createElement(\"iframe\");",
      "          ifr.src = url;",
      "          // Tightened sandbox: allow-same-origin only for trusted hosts.",
      "          ifr.setAttribute(\"sandbox\", trusted ? \"allow-scripts allow-same-origin allow-forms allow-popups\" : \"allow-scripts allow-forms allow-popups\");",
      "          ifr.setAttribute(\"referrerpolicy\", \"no-referrer\");",
      "          ifr.setAttribute(\"loading\", \"lazy\");",
      "          ifr.setAttribute(\"title\", c.name || \"CX component\");",
      "          ifr.style.width = \"100%\"; ifr.style.height = \"100%\"; ifr.style.minHeight = \"320px\"; ifr.style.border = \"0\";",
      "          wrap.appendChild(ifr);",
      "          card.appendChild(wrap);",
      "          if (!trusted) {",
      "            card.appendChild(el(\"div\", { class: \"hp-asset-pill tone-gold\", text: \"Off-allowlist origin — sandbox tightened\" }));",
      "          }",
      "        } else if (url) {",
      "          card.appendChild(el(\"div\", { class: \"hp-embedded-url\", text: url }));",
      "        } else {",
      "          card.appendChild(el(\"div\", { class: \"hp-asset-pill tone-red\", text: \"URL needed\" }));",
      "        }",
      "        if (url) {",
      "          const a = document.createElement(\"a\");",
      "          a.className = \"hp-embedded-cta\"; a.href = url; a.target = \"_blank\"; a.rel = \"noopener noreferrer\";",
      "          a.textContent = \"Open in new tab ↗\";",
      "          card.appendChild(a);",
      "        }",
      "        list.appendChild(card);",
      "      });",
      "      root.appendChild(list);",
      "      return root;",
      "    },",
      "    nextSteps: function (data) {",
      "      const root = el(\"div\", { class: \"hp hp-next\" });",
      "      root.appendChild(el(\"div\", { class: \"hp-eyebrow\", text: \"Roadmap & next steps\" }));",
      "      root.appendChild(el(\"h3\", { class: \"hp-h3\", text: \"From today to launch\" }));",
      "      const list = el(\"ol\", { class: \"hp-next-list\" });",
      "      [\"Discovery & alignment\", \"Pilot / POV\", \"Roll-out\", \"Scale & optimize\"].forEach(function (p) { list.appendChild(el(\"li\", { class: \"hp-next-item\", text: p })); });",
      "      root.appendChild(list);",
      "      return root;",
      "    },",
      "    unknown: function (data) {",
      "      const root = el(\"div\", { class: \"hp hp-unknown\" });",
      "      root.appendChild(el(\"div\", { class: \"hp-eyebrow\", text: \"Slide\" }));",
      "      root.appendChild(el(\"h3\", { class: \"hp-h3\", text: data.title || \"Untitled slide\" }));",
      "      root.appendChild(el(\"p\", { class: \"hp-sub\", text: \"This slide doesn't have a layout assigned.\" }));",
      "      return root;",
      "    },",
      "  };",
      "",
      "  function renderSlide(slide, cfg) {",
      "    const data = getData(slide, cfg);",
      "    // Never fall back to executiveSummary; unknown layouts get the neutral renderer.",
      "    const fn = RENDERERS[(slide && slide.layout)] || RENDERERS.unknown;",
      "    return fn(data);",
      "  }",
      "",
      "  global.HOLODECK_RENDER = { renderSlide: renderSlide };",
      "})(window);",
      "",
    ].join("\n");
  }

  // ─── Asset instructions inside the assets/ folder ────────────
  function generateAssetInstructions(state) {
    const refs = collectAssetReferences(state);
    const lines = [
      "# Assets folder",
      "",
      "Drop logos, persona portraits, scene URLs, and any image/GIF the demo needs",
      "into this folder. Then update the corresponding paths in",
      "`../holodeck.config.js`.",
      "",
      "## Naming rules",
      "",
      "- Lowercase, no spaces, hyphens for word breaks (`acme-logo.png`).",
      "- Keep files under ~2 MB for snappy presentation.",
      "- Don't replace the device frame files if you copy them in",
      "  (`iPhone16Pro_FRAME.png`, `macbook-transparent.png`).",
      "",
      "## What this demo expects",
      "",
    ];
    if (!refs.length) {
      lines.push("(No specific assets recommended yet. Add some in the Holodeck Builder.)");
    } else {
      refs.forEach(function (a) {
        lines.push("### " + (a.name || "(unnamed)"));
        lines.push("");
        lines.push("- **Type:** " + (a.type || "image"));
        lines.push("- **Status:** " + (a.status || "needed"));
        if (a.source)         lines.push("- **Source:** " + a.source);
        if ((a.recommendedFor || []).length) lines.push("- **Used by slides:** " + a.recommendedFor.join(", "));
        if (a.notes)          lines.push("- **Notes:** " + a.notes);
        lines.push("");
      });
    }
    lines.push("");
    lines.push("## After you drop files in");
    lines.push("");
    lines.push("Open `../holodeck.config.js` and replace asset paths with the new file names.");
    lines.push("Refresh the browser — no build step needed.");
    return lines.join("\n");
  }

  // ─── Misc helpers ────────────────────────────────────────────
  function escapeHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }

  // ═══════════════════════════════════════════════════════════════
  //  ZIP ENCODER (STORE / no compression)
  //  Writes a valid PKZIP archive: local headers, central directory,
  //  end-of-central-directory record. Tested against `unzip -l/-t`.
  //
  //  Refs:
  //    APPNOTE.TXT 4.3 — Local file header, central directory header,
  //    end of central directory record. We only support method 0
  //    (stored) which lets us skip a deflate implementation.
  // ═══════════════════════════════════════════════════════════════
  function encodeZip(files) {
    const enc = new TextEncoder();
    const records = [];
    let offset = 0;
    let centralBytes = 0;
    const centralChunks = [];

    files.forEach(function (f) {
      const nameBytes = enc.encode(f.path);
      const data = typeof f.content === "string" ? enc.encode(f.content) : f.content;
      const crc = crc32(data);
      const size = data.length;

      // Local file header
      const local = makeLocalHeader(nameBytes, crc, size);
      records.push(local);
      records.push(nameBytes);
      records.push(data);

      // Central directory header
      const central = makeCentralHeader(nameBytes, crc, size, offset);
      centralChunks.push(central);
      centralChunks.push(nameBytes);
      centralBytes += central.length + nameBytes.length;

      offset += local.length + nameBytes.length + size;
    });

    // End of central directory record
    const eocd = makeEocd(files.length, centralBytes, offset);
    return new Blob(records.concat(centralChunks).concat([eocd]), { type: "application/zip" });
  }

  function makeLocalHeader(nameBytes, crc, size) {
    const buf = new Uint8Array(30);
    const dv  = new DataView(buf.buffer);
    dv.setUint32(0,  0x04034b50, true);   // signature
    dv.setUint16(4,  20, true);            // version needed
    dv.setUint16(6,  0, true);             // general purpose
    dv.setUint16(8,  0, true);             // method = stored
    dv.setUint16(10, 0, true);             // mod time
    dv.setUint16(12, 0, true);             // mod date
    dv.setUint32(14, crc, true);
    dv.setUint32(18, size, true);          // compressed size
    dv.setUint32(22, size, true);          // uncompressed size
    dv.setUint16(26, nameBytes.length, true);
    dv.setUint16(28, 0, true);             // extra length
    return buf;
  }

  function makeCentralHeader(nameBytes, crc, size, localHeaderOffset) {
    const buf = new Uint8Array(46);
    const dv  = new DataView(buf.buffer);
    dv.setUint32(0,  0x02014b50, true);
    dv.setUint16(4,  20, true);            // version made by
    dv.setUint16(6,  20, true);            // version needed
    dv.setUint16(8,  0, true);
    dv.setUint16(10, 0, true);             // method
    dv.setUint16(12, 0, true);
    dv.setUint16(14, 0, true);
    dv.setUint32(16, crc, true);
    dv.setUint32(20, size, true);
    dv.setUint32(24, size, true);
    dv.setUint16(28, nameBytes.length, true);
    dv.setUint16(30, 0, true);             // extra
    dv.setUint16(32, 0, true);             // comment
    dv.setUint16(34, 0, true);             // disk
    dv.setUint16(36, 0, true);             // internal attrs
    dv.setUint32(38, 0, true);             // external attrs
    dv.setUint32(42, localHeaderOffset, true);
    return buf;
  }

  function makeEocd(count, centralSize, centralOffset) {
    const buf = new Uint8Array(22);
    const dv  = new DataView(buf.buffer);
    dv.setUint32(0,  0x06054b50, true);
    dv.setUint16(4,  0, true);             // disk
    dv.setUint16(6,  0, true);             // disk with central
    dv.setUint16(8,  count, true);         // entries on this disk
    dv.setUint16(10, count, true);         // total entries
    dv.setUint32(12, centralSize, true);
    dv.setUint32(16, centralOffset, true);
    dv.setUint16(20, 0, true);             // comment length
    return buf;
  }

  // CRC32 (cached table)
  let CRC_TABLE = null;
  function crcTable() {
    if (CRC_TABLE) return CRC_TABLE;
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
      t[n] = c >>> 0;
    }
    CRC_TABLE = t;
    return t;
  }
  function crc32(bytes) {
    const t = crcTable();
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = (t[(c ^ bytes[i]) & 0xff] ^ (c >>> 8)) >>> 0;
    return (c ^ 0xffffffff) >>> 0;
  }

  // ─── Public API ──────────────────────────────────────────────
  global.HOLO_ZIP = {
    downloadCompleteDemoZip: downloadCompleteDemoZip,
    buildDemoZipPayload:     buildDemoZipPayload,
    encodeZip:               encodeZip,
    safeSlug:                safeSlug,
    retailCabTemplateFiles:  retailCabTemplateFiles,
    cxReportSourceFiles:     cxReportSourceFiles,
    cxLayersSourceFiles:     cxLayersSourceFiles,
    generateLayersPageHtml:  generateLayersPageHtml,
    buildContentBlock:       buildContentBlock,
    generateAeoReportHtml:   generateAeoReportHtml,
    collectAssetReferences:  collectAssetReferences,
    generateDemoIndexHtml:   generateDemoIndexHtml,
    generateDemoCss:         generateDemoCss,
    generateDemoAppJs:       generateDemoAppJs,
    generateDemoRendererJs:  generateDemoRendererJs,
    generateReadme:          generateReadme,
    generateHowToRun:        generateHowToRun,
    generateExportMetadata:  generateExportMetadata,
    generateAssetInstructions: generateAssetInstructions,
    enabledAppIds:           enabledAppIds,
    APP_META:                APP_META,
  };
})(window);
