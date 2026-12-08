// ════════════════════════════════════════════════════════════════
//  PROJECT HOME
//  Renders the dashboard of holodeck projects: search, sort, create,
//  open, duplicate, rename, delete. Also surfaces the empty state
//  and the AI-prompt entry point.
//
//  Hooks back into the builder shell via callbacks the builder wires
//  in on boot (open / create / etc.) — keeping persistence (store),
//  validation (validator), and navigation (builder) cleanly separate.
// ════════════════════════════════════════════════════════════════

(function (global) {
  "use strict";

  const STORE = global.HOLO_STORE;

  // ─── Tiny DOM helper (local copy so this file is independent) ─
  function el(tag, attrs, children) {
    const node = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      if (k === "class") node.className = attrs[k];
      else if (k === "html") node.innerHTML = attrs[k];
      else if (k === "text") node.textContent = attrs[k];
      else if (k === "on") {
        Object.keys(attrs[k]).forEach(function (ev) { node.addEventListener(ev, attrs[k][ev]); });
      } else node.setAttribute(k, attrs[k]);
    });
    (children || []).forEach(function (c) {
      if (c == null || c === false) return;
      node.appendChild(typeof c === "string" ? document.createTextNode(c) : c);
    });
    return node;
  }

  // ─── Render the home page into the given container ─────────────
  // handlers: { onOpen, onNew, onImport, onAiPrompt, onDuplicate,
  //             onRename, onDelete, onChange }
  function render(container, handlers) {
    container.innerHTML = "";

    // Launchpad: hero (Connected Storefront) + alternative paths.
    container.appendChild(launchpad(handlers));

    // Projects section heading
    container.appendChild(el("div", { class: "hx-section-head", id: "hxProjects" }, [
      el("h2", { class: "hx-section-title", text: "Your projects" }),
    ]));

    // Tab bar — My Projects | Shared with me. Shared is populated lazily the
    // first time it's opened (and refreshed on tab switch) so the default
    // view stays as fast as before.
    const tabBar = el("div", { class: "bx-home-tabs" });
    function tabBtn(key, label) {
      const b = el("button", {
        class: "bx-home-tab" + (state.tab === key ? " is-active" : ""),
        text: label,
      });
      b.addEventListener("click", function () {
        if (state.tab === key) return;
        state.tab = key;
        Array.prototype.forEach.call(tabBar.children, function (c) { c.classList.remove("is-active"); });
        b.classList.add("is-active");
        renderGrid();
        if (key === "shared") loadShared();
        if (key === "gallery") loadGallery();
      });
      return b;
    }
    tabBar.appendChild(tabBtn("mine", "My Projects"));
    tabBar.appendChild(tabBtn("shared", "Shared with me"));
    // Team Gallery — projects teammates published (visibility='gallery'), which
    // anyone can duplicate into their own account. Populated lazily like Shared.
    if (STORE.listGallery) tabBar.appendChild(tabBtn("gallery", "Team Gallery"));
    container.appendChild(tabBar);

    // Projects load asynchronously (online-first). We render the toolbar
    // immediately and fill the grid + industry filter once they resolve.
    // `loaded` holds MY projects; `shared` holds projects shared with me.
    // Both re-render client-side (search/sort/filter) with no extra calls.
    let loaded = [];
    let shared = [];
    let sharedLoaded = false;
    let gallery = [];
    let galleryLoaded = false;

    // Toolbar — search + sort + filter
    const toolbar = el("div", { class: "bx-home-toolbar" });
    const searchInput = el("input", { type: "text", class: "bx-input bx-home-search",
      placeholder: "Search by project, customer, industry…" });
    const sortSelect = el("select", { class: "bx-select" });
    [
      ["updatedAt",     "Recently updated"],
      ["customerName",  "Customer name"],
      ["industry",      "Industry"],
      ["createdAt",     "Recently created"],
    ].forEach(function (s) {
      const opt = el("option", { value: s[0], text: s[1] });
      sortSelect.appendChild(opt);
    });
    sortSelect.value = state.sortKey;
    const filterSelect = el("select", { class: "bx-select" });
    function refreshIndustryOptions() {
      filterSelect.innerHTML = "";
      const industries = uniqueValues(loaded, "industry");
      [["", "All industries"]].concat(industries.map(function (i) { return [i, i]; })).forEach(function (o) {
        filterSelect.appendChild(el("option", { value: o[0], text: o[1] }));
      });
      filterSelect.value = state.filterIndustry;
    }
    refreshIndustryOptions();

    searchInput.value = state.search;
    searchInput.addEventListener("input",   function () { state.search = searchInput.value; renderGrid(); });
    sortSelect.addEventListener("change",   function () { state.sortKey = sortSelect.value; renderGrid(); });
    filterSelect.addEventListener("change", function () { state.filterIndustry = filterSelect.value; renderGrid(); });

    toolbar.appendChild(searchInput);
    toolbar.appendChild(el("div", { class: "bx-home-toolbar-right" }, [
      labeledControl("Sort", sortSelect),
      labeledControl("Industry", filterSelect),
    ]));
    container.appendChild(toolbar);

    const gridWrap = el("div");
    container.appendChild(gridWrap);

    // Initial skeleton, then fetch + paint.
    gridWrap.appendChild(el("div", { class: "bx-empty", text: "Loading your projects…" }));
    STORE.listProjects().then(function (all) {
      loaded = all || [];
      refreshIndustryOptions();
      renderGrid();
    });

    function renderGrid() {
      gridWrap.innerHTML = "";
      const isShared  = state.tab === "shared";
      const isGallery = state.tab === "gallery";
      const all = isGallery ? gallery : (isShared ? shared : loaded);

      if (isShared && !sharedLoaded) {
        gridWrap.appendChild(el("div", { class: "bx-empty", text: "Loading projects shared with you…" }));
        return;
      }
      if (isGallery && !galleryLoaded) {
        gridWrap.appendChild(el("div", { class: "bx-empty", text: "Loading the team gallery…" }));
        return;
      }
      if (!all.length) {
        if (isShared) {
          gridWrap.appendChild(el("div", { class: "bx-empty",
            html: "No projects have been shared with you yet. When a teammate shares one, it'll appear here." }));
        } else if (isGallery) {
          gridWrap.appendChild(el("div", { class: "bx-empty",
            html: "The team gallery is empty. Publish one of your projects (Share → <strong>Publish to team gallery</strong>) so teammates can reuse it." }));
        } else {
          gridWrap.appendChild(emptyState(handlers));
        }
        return;
      }
      const filtered = all
        .filter(function (p) { return matchesSearch(p, state.search); })
        .filter(function (p) { return !state.filterIndustry || p.industry === state.filterIndustry; })
        .sort(byKey(state.sortKey));

      if (!filtered.length) {
        gridWrap.appendChild(el("div", { class: "bx-empty",
          html: "Nothing matches that filter. <strong>Clear the search</strong> or pick a different industry." }));
        return;
      }

      const mode = isGallery ? "gallery" : (isShared ? "shared" : "mine");
      const grid = el("div", { class: "bx-proj-grid" });
      filtered.forEach(function (p) {
        grid.appendChild(projectCard(p, handlers, function () { reloadAndRender(); handlers.onChange && handlers.onChange(); }, mode));
      });
      gridWrap.appendChild(grid);
    }

    // Lazily fetch projects shared with me (RLS returns them; my_shares RPC
    // labels each with view/edit). Cached after the first successful load.
    function loadShared() {
      if (!STORE.listSharedWithMe) { sharedLoaded = true; renderGrid(); return; }
      STORE.listSharedWithMe().then(function (rows) {
        shared = rows || [];
        sharedLoaded = true;
        if (state.tab === "shared") renderGrid();
      }).catch(function () {
        shared = [];
        sharedLoaded = true;
        if (state.tab === "shared") renderGrid();
      });
    }

    // Lazily fetch the team gallery (visibility='gallery'; RLS returns any
    // teammate's published project). Cached after the first successful load;
    // excludes my own gallery rows (the store filters those out).
    function loadGallery() {
      if (!STORE.listGallery) { galleryLoaded = true; renderGrid(); return; }
      STORE.listGallery().then(function (rows) {
        gallery = rows || [];
        galleryLoaded = true;
        if (state.tab === "gallery") renderGrid();
      }).catch(function () {
        gallery = [];
        galleryLoaded = true;
        if (state.tab === "gallery") renderGrid();
      });
    }

    // After a mutating action (duplicate/rename/delete/publish) refetch so the
    // grid reflects the server, then repaint the active tab. My Projects always
    // refreshes (a duplicate-to-mine or publish changes it); the lazy tabs
    // refresh only when active so we don't fire calls the user can't see.
    function reloadAndRender() {
      STORE.listProjects().then(function (all) {
        loaded = all || [];
        refreshIndustryOptions();
        renderGrid();
      });
      if (state.tab === "shared") loadShared();
      // A publish/unpublish invalidates the cached gallery — force a refetch
      // next time it's opened, and refresh now if it's the active tab.
      galleryLoaded = false;
      if (state.tab === "gallery") loadGallery();
    }
  }

  // Module-local sort/search/filter state — survives re-renders within
  // a single home-page session, resets between sessions.
  const state = {
    search: "",
    sortKey: "updatedAt",
    filterIndustry: "",
    tab: "mine", // "mine" | "shared"
  };

  // ─── Project card ──────────────────────────────────────────────
  // mode: "mine" | "shared" | "gallery". In the gallery, a teammate's card
  // duplicates-to-mine on click (opening their row directly would fail
  // owner-only autosave); MY OWN published card (p.mine) opens normally, since
  // I own it. shared/mine tabs open normally.
  function projectCard(p, handlers, onLocalChange, mode) {
    const isShared      = mode === "shared";
    const isGallery     = mode === "gallery";
    const isGalleryMine = isGallery && !!p.mine; // my own project, shown in the gallery
    const card = el("div", { class: "bx-proj-card" + (isShared ? " is-shared" : "") + (isGallery ? " is-gallery" : ""),
      on: { click: function (e) {
        if (e.target.closest("[data-no-open]")) return;
        if (isGallery && !isGalleryMine) { handlers.onDuplicateOpen && handlers.onDuplicateOpen(p.id); return; }
        handlers.onOpen && handlers.onOpen(p.id);
      } } });

    // Status pill — shared shows the permission badge; gallery shows either
    // "Published by you" (my own) or "Team gallery" (a teammate's); mine shows
    // the workflow status.
    if (isShared) {
      const canEdit = p.sharedPermission === "edit";
      card.appendChild(el("div", { class: "bx-proj-status bx-proj-shared-badge",
        text: canEdit ? "Shared · can edit" : "Shared · view only" }));
    } else if (isGallery) {
      card.appendChild(el("div", {
        class: "bx-proj-status " + (isGalleryMine ? "bx-proj-gallery-mine-badge" : "bx-proj-gallery-badge"),
        text: isGalleryMine ? "Published by you" : "Team gallery" }));
    } else {
      card.appendChild(el("div", { class: "bx-proj-status", text: p.status || "New" }));
    }

    // Title + customer
    card.appendChild(el("div", { class: "bx-proj-title", text: p.name || p.customerName || "Untitled project" }));
    if (p.customerName && p.customerName !== p.name) {
      card.appendChild(el("div", { class: "bx-proj-customer", text: p.customerName }));
    }

    // Meta row
    const meta = el("div", { class: "bx-proj-meta" });
    if (p.industry)   meta.appendChild(el("span", { class: "bx-proj-pill", text: p.industry }));
    if (p.audience)   meta.appendChild(el("span", { class: "bx-proj-pill", text: p.audience }));
    if (p.salesStage) meta.appendChild(el("span", { class: "bx-proj-pill", text: p.salesStage }));
    card.appendChild(meta);

    // Products row
    if (p.products && p.products.length) {
      const prods = el("div", { class: "bx-proj-prods" });
      p.products.slice(0, 5).forEach(function (prod) {
        prods.appendChild(el("span", { class: "bx-proj-prod", text: prod }));
      });
      if (p.products.length > 5) {
        prods.appendChild(el("span", { class: "bx-proj-prod", text: "+" + (p.products.length - 5) }));
      }
      card.appendChild(prods);
    }

    // Footer — counts + updated + actions
    const foot = el("div", { class: "bx-proj-foot" });
    const counts = el("div", { class: "bx-proj-counts" });
    counts.appendChild(el("span", { text: (p.slidesCount || 0) + " slides" }));
    counts.appendChild(el("span", { text: " · " }));
    counts.appendChild(el("span", { text: (p.personasCount || 0) + " personas" }));
    counts.appendChild(el("span", { class: "bx-proj-updated", text: "Updated " + formatRelative(p.updatedAt) }));
    foot.appendChild(counts);

    const actions = el("div", { class: "bx-proj-actions", "data-no-open": "1" });
    if (isGalleryMine) {
      // My OWN project, surfaced in the gallery so I get confirmation the
      // publish took effect. Open it normally, or pull it back to private.
      actions.appendChild(miniBtn("Open", function () { handlers.onOpen && handlers.onOpen(p.id); }));
      actions.appendChild(miniBtn("Unpublish", function () {
        handlers.onUnpublish && handlers.onUnpublish(p.id, onLocalChange);
      }, "is-danger"));
    } else if (isGallery) {
      // Another teammate's published project — the only action is to copy it
      // into my own account (which then opens the fresh, private copy).
      actions.appendChild(miniBtn("Duplicate to my projects", function () {
        handlers.onDuplicateOpen && handlers.onDuplicateOpen(p.id);
      }));
    } else {
      actions.appendChild(miniBtn("Open", function () { handlers.onOpen && handlers.onOpen(p.id); }));
      if (!isShared) {
        // Owner-only actions. On a project shared with me I can only open it
        // (RLS blocks duplicate-writes to another owner's row / delete anyway).
        if (global.HOLO_SHARE) {
          actions.appendChild(miniBtn("Share", function () {
            // Pass the known visibility so the gallery toggle reflects state
            // without a reload; onLocalChange refetches after a publish flip.
            global.HOLO_SHARE.open(p.id, p.name || p.customerName || "Untitled project", p.visibility, onLocalChange);
          }));
        }
        actions.appendChild(miniBtn("Duplicate", function () { handlers.onDuplicate && handlers.onDuplicate(p.id, onLocalChange); }));
        actions.appendChild(miniBtn("Rename",    function () { promptRename(p, handlers, onLocalChange); }));
        actions.appendChild(miniBtn("Delete",    function () { confirmDelete(p, handlers, onLocalChange); }, "is-danger"));
      }
    }
    foot.appendChild(actions);

    card.appendChild(foot);
    return card;
  }

  // ─── Empty state ───────────────────────────────────────────────
  // First-run experience: explain what the tool does, what to bring,
  // and the fastest path to value. Three CTAs ranked by likelihood.
  function emptyState(handlers) {
    return el("div", { class: "hx-empty" }, [
      el("div", { class: "hx-empty-title", text: "No projects yet" }),
      el("div", { class: "hx-empty-sub", text: "Start with Connected Storefront above. It takes a customer name and a website." }),
    ]);
  }

  function firstrunStep(num, title, body) {
    return el("li", { class: "bx-firstrun-step" }, [
      el("div", { class: "bx-firstrun-step-num", text: num }),
      el("div", {}, [
        el("div", { class: "bx-firstrun-step-title", text: title }),
        el("div", { class: "bx-firstrun-step-body", text: body }),
      ]),
    ]);
  }

  // ─── Launchpad ─────────────────────────────────────────────────
  const SVGNS = "http://www.w3.org/2000/svg";
  function svg(markup, cls) {
    const w = document.createElement("span");
    w.className = cls || "hx-svg";
    w.innerHTML = markup;
    return w;
  }
  const CLOUD = '<svg viewBox="0 0 64 44" aria-hidden="true"><g fill="#1B96FF"><circle cx="20" cy="26" r="11"/><circle cx="32" cy="17" r="13"/><circle cx="46" cy="24" r="11"/><circle cx="33" cy="30" r="12"/></g><text x="32" y="28" text-anchor="middle" font-family="Inter,sans-serif" font-size="9" font-weight="600" fill="#fff" font-style="italic">salesforce</text></svg>';
  const ART = {
    storefront: '<svg viewBox="0 0 520 300" aria-hidden="true"><defs><linearGradient id="hxg1" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#6E8BFF"/><stop offset="1" stop-color="#A78BFA"/></linearGradient><linearGradient id="hxg2" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#1B2547"/><stop offset="1" stop-color="#0E1530"/></linearGradient></defs><g class="hx-art-float"><rect x="40" y="26" width="440" height="248" rx="16" fill="url(#hxg2)" stroke="rgba(148,163,255,.35)"/><rect x="40" y="26" width="440" height="34" rx="16" fill="rgba(148,163,255,.10)"/><circle cx="62" cy="43" r="4.500" fill="#F87171"/><circle cx="78" cy="43" r="4.500" fill="#FBBF24"/><circle cx="94" cy="43" r="4.500" fill="#34D399"/><rect x="128" y="35" width="220" height="16" rx="8" fill="rgba(148,163,255,.16)"/><rect x="64" y="80" width="120" height="14" rx="7" fill="url(#hxg1)"/><rect x="64" y="104" width="200" height="8" rx="4" fill="rgba(234,240,255,.28)"/><rect x="64" y="120" width="160" height="8" rx="4" fill="rgba(234,240,255,.16)"/><rect x="64" y="142" width="84" height="26" rx="13" fill="#6E8BFF"/><g><rect x="64" y="186" width="88" height="70" rx="10" fill="rgba(110,139,255,.22)"/><rect x="162" y="186" width="88" height="70" rx="10" fill="rgba(167,139,250,.22)"/><rect x="260" y="186" width="88" height="70" rx="10" fill="rgba(34,211,238,.20)"/><rect x="358" y="186" width="96" height="70" rx="10" fill="rgba(110,139,255,.14)"/></g><rect x="300" y="78" width="154" height="92" rx="12" fill="rgba(255,255,255,.06)" stroke="rgba(148,163,255,.25)"/><circle cx="326" cy="104" r="14" fill="url(#hxg1)"/><rect x="348" y="96" width="86" height="8" rx="4" fill="rgba(234,240,255,.5)"/><rect x="348" y="112" width="64" height="8" rx="4" fill="rgba(234,240,255,.28)"/><rect x="316" y="136" width="124" height="22" rx="11" fill="rgba(110,139,255,.30)"/></g></svg>',
    guided:     '<svg viewBox="0 0 120 120" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M64 14 28 66h28l-8 40 44-56H64z"/></g></svg>',
    holistic:   '<svg viewBox="0 0 120 120" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><circle cx="60" cy="60" r="12"/><circle cx="60" cy="20" r="8"/><circle cx="25" cy="80" r="8"/><circle cx="95" cy="80" r="8"/><path d="M60 28v20M32 76l18-10M88 76 70 66"/></g></svg>',
    clienteling:'<svg viewBox="0 0 120 120" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><rect x="34" y="14" width="52" height="92" rx="10"/><circle cx="60" cy="44" r="9"/><path d="M42 74c2-10 10-14 18-14s16 4 18 14M52 94h16"/></g></svg>',
    script:     '<svg viewBox="0 0 120 120" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><rect x="26" y="16" width="68" height="88" rx="10"/><path d="M42 40h36M42 58h36M42 76h22"/></g></svg>',
    aubrey:     '<svg viewBox="0 0 120 120" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M60 16l9 26 26 9-26 9-9 26-9-26-26-9 26-9z"/><path d="M92 82l3 8 8 3-8 3-3 8-3-8-8-3 8-3z"/></g></svg>',
    gallery:    '<svg viewBox="0 0 120 120" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><rect x="18" y="24" width="38" height="34" rx="8"/><rect x="64" y="24" width="38" height="34" rx="8"/><rect x="18" y="66" width="38" height="30" rx="8"/><rect x="64" y="66" width="38" height="30" rx="8"/></g></svg>',
    contentful: '<svg viewBox="0 0 120 120" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round"><circle cx="60" cy="34" r="12"/><circle cx="60" cy="86" r="12"/><circle cx="34" cy="60" r="12"/><circle cx="86" cy="60" r="12"/></g></svg>',
    palmata:    '<svg viewBox="0 0 120 120" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"><path d="M60 100V54M60 54C60 36 46 24 28 24c0 16 12 30 32 30zM60 54c0-18 14-30 32-30 0 16-12 30-32 30z"/></g></svg>',
  };
  const ARROW = '<svg viewBox="0 0 20 20" aria-hidden="true"><path d="M4 10h11M11 5l5 5-5 5" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" stroke-linejoin="round"/></svg>';

  function badgeEl(label) {
    const k = label.toLowerCase().replace(/[^a-z]+/g, "-");
    return el("span", { class: "hx-pill hx-pill-" + k, text: label });
  }

  function launchpad(handlers) {
    const P = global.HOLO_PATHS;
    const root = el("section", { class: "hx-launch", "data-tour": "paths" });

    root.appendChild(el("div", { class: "hx-launch-head" }, [
      el("h1", { class: "hx-display", html: 'What are we <span class="hx-grad">building</span> today?' }),
      el("p", { class: "hx-lede", text: "Pick what to build. Connected Storefront is the fastest way to a demo; every path opens the same step-by-step options." }),
    ]));
    if (!P) return root;

    // ── Hero ─────────────────────────────────────────────────────
    const hero = P.hero();
    const heroCard = el("article", { class: "hx-hero hx-glass", "data-tour": "new-project", "data-exp-id": "retailCab" });
    const heroHead = el("button", { class: "hx-hero-main", type: "button", "aria-expanded": "false", "aria-controls": "hxHeroSteps" }, [
      el("div", { class: "hx-hero-copy" }, [
        el("div", { class: "hx-hero-top" }, [
          el("span", { class: "hx-eyebrow hx-eyebrow-cyan", text: hero.eyebrow }),
          el("span", { class: "hx-pills" }, hero.badges.map(badgeEl)),
        ]),
        el("h2", { class: "hx-hero-title", text: hero.title }),
        el("p", { class: "hx-hero-blurb", text: hero.blurb }),
        el("span", { class: "hx-hero-cta" }, [
          el("span", { class: "hx-hero-cta-label", text: "See how it works" }),
          svg(ARROW, "hx-arrow"),
        ]),
      ]),
      svg(ART.storefront, "hx-hero-art"),
    ]);
    const stepsWrap = el("div", { class: "hx-steps-wrap", id: "hxHeroSteps" });
    const stepsInner = el("div", { class: "hx-steps-inner" });
    const stepList = el("ol", { class: "hx-steps" }, hero.steps.map(function (st, i) {
      return el("li", { class: "hx-step", style: "--i:" + i }, [
        el("span", { class: "hx-step-num", text: String(i + 1) }),
        el("span", { class: "hx-step-title", text: st.title }),
        el("span", { class: "hx-step-body", text: st.body }),
      ]);
    }));
    const startBtn = el("button", { class: "hx-btn hx-btn-primary hx-btn-lg", type: "button" }, [
      el("span", { text: "Start building" }), svg(ARROW, "hx-arrow"),
    ]);
    startBtn.addEventListener("click", function (e) { e.stopPropagation(); handlers.onStartStorefront && handlers.onStartStorefront(); });
    stepsInner.appendChild(stepList);
    stepsInner.appendChild(el("div", { class: "hx-steps-foot" }, [
      startBtn,
      el("span", { class: "hx-steps-note", text: "Nothing is created until you press Start." }),
    ]));
    stepsWrap.appendChild(stepsInner);
    heroCard.appendChild(heroHead);
    heroCard.appendChild(stepsWrap);

    function setOpen(open) {
      heroCard.classList.toggle("is-open", open);
      heroHead.setAttribute("aria-expanded", open ? "true" : "false");
      heroHead.querySelector(".hx-hero-cta-label").textContent = open ? "Hide steps" : "See how it works";
      if (open) setTimeout(function () { startBtn.focus({ preventScroll: true }); }, 380);
    }
    heroHead.addEventListener("click", function () { setOpen(!heroCard.classList.contains("is-open")); });
    heroCard.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && heroCard.classList.contains("is-open")) { setOpen(false); heroHead.focus(); }
    });
    root.appendChild(heroCard);

    // ── Alternatives ─────────────────────────────────────────────
    root.appendChild(el("div", { class: "hx-section-head" }, [
      el("h2", { class: "hx-section-title", text: "Or build" }),
    ]));
    const grid = el("div", { class: "hx-alts", role: "list" });
    P.alts().forEach(function (p, i) {
      const soon = p.status === "comingSoon";
      const card = el("button", {
        class: "hx-alt hx-glass" + (soon ? " is-soon" : ""), type: "button", role: "listitem",
        "data-path": p.id, style: "--i:" + i,
        "aria-disabled": soon ? "true" : "false",
      }, [
        el("div", { class: "hx-alt-art" }, [
          svg(CLOUD, "hx-cloud"),
          el("span", { class: "hx-plus", text: "+" }),
          svg(ART[p.art] || "", "hx-alt-icon"),
        ]),
        el("div", { class: "hx-alt-body" }, [
          el("div", { class: "hx-alt-top" }, [
            el("span", { class: "hx-eyebrow", text: p.eyebrow }),
            el("span", { class: "hx-pills" }, p.badges.map(badgeEl)),
          ]),
          el("h3", { class: "hx-alt-title", text: p.title }),
          el("p", { class: "hx-alt-blurb", text: p.blurb }),
          soon ? el("span", { class: "hx-alt-cta is-muted", text: "We'll let you know" })
               : el("span", { class: "hx-alt-cta" }, [el("span", { text: "Open" }), svg(ARROW, "hx-arrow")]),
        ]),
      ]);
      card.addEventListener("click", function () { handlers.onPath && handlers.onPath(p.id); });
      grid.appendChild(card);
    });
    root.appendChild(grid);
    P.links().forEach(function (p) {
      const link = el("button", { class: "hx-gallery-link", type: "button", "data-path": p.id, text: p.title + " — " + p.blurb });
      link.addEventListener("click", function () { handlers.onPath && handlers.onPath(p.id); });
      root.appendChild(el("p", { class: "hx-hint" }, [link]));
    });
    root.appendChild(el("p", { class: "hx-hint", text: "Tab or arrow keys to move between the cards, Enter to open." }));

    // Roving arrow-key navigation across the alternative cards.
    grid.addEventListener("keydown", function (e) {
      const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
      if (!(e.key in keys) || e.metaKey || e.ctrlKey || e.altKey) return;
      const items = Array.prototype.slice.call(grid.querySelectorAll(".hx-alt"));
      const at = items.indexOf(document.activeElement);
      if (at < 0) return;
      e.preventDefault();
      items[(at + keys[e.key] + items.length) % items.length].focus();
    });
    return root;
  }

  function setTab(key) {
    state.tab = key;
    const tabs = document.querySelectorAll(".bx-home-tab");
    const names = { mine: 0, shared: 1, gallery: 2 };
    if (tabs[names[key]]) tabs[names[key]].click();
    const target = document.getElementById("hxProjects");
    if (target) target.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  // ─── Tiny prompts (no native dialogs that look ugly) ──────────
  function promptRename(p, handlers, onDone) {
    const next = window.prompt("Rename project", p.name || "");
    if (next == null) return;
    const trimmed = next.trim();
    if (!trimmed || trimmed === p.name) return;
    handlers.onRename && handlers.onRename(p.id, trimmed, onDone);
  }
  function confirmDelete(p, handlers, onDone) {
    const ok = window.confirm("Delete \"" + (p.name || "this project") + "\"? This can't be undone.");
    if (!ok) return;
    handlers.onDelete && handlers.onDelete(p.id, onDone);
  }

  // ─── Helpers ──────────────────────────────────────────────────
  function primaryBtn(label, onClick) {
    const b = el("button", { class: "bx-btn bx-btn-primary", text: label });
    b.addEventListener("click", onClick); return b;
  }
  function ghostBtn(label, onClick) {
    const b = el("button", { class: "bx-btn bx-btn-ghost", text: label });
    b.addEventListener("click", onClick); return b;
  }
  function miniBtn(label, onClick, extraClass) {
    const b = el("button", { class: "bx-btn bx-btn-secondary bx-proj-mini" + (extraClass ? " " + extraClass : ""),
      text: label });
    b.addEventListener("click", function (e) { e.stopPropagation(); onClick(); });
    return b;
  }
  function labeledControl(label, control) {
    return el("label", { class: "bx-home-toolbar-label" }, [
      el("span", { class: "bx-help-inline", style: "margin-right: 6px;", text: label }),
      control,
    ]);
  }
  function uniqueValues(arr, key) {
    const seen = {};
    return arr.map(function (a) { return a[key]; }).filter(function (v) {
      if (!v || seen[v]) return false; seen[v] = true; return true;
    }).sort();
  }
  function matchesSearch(p, q) {
    if (!q) return true;
    const t = q.trim().toLowerCase();
    return [p.name, p.customerName, p.industry, p.audience, p.salesStage]
      .concat(p.products || [])
      .filter(Boolean)
      .some(function (s) { return String(s).toLowerCase().indexOf(t) !== -1; });
  }
  function byKey(key) {
    if (key === "updatedAt" || key === "createdAt") {
      return function (a, b) { return (b[key] || "").localeCompare(a[key] || ""); };
    }
    return function (a, b) { return (a[key] || "").localeCompare(b[key] || ""); };
  }
  function formatRelative(iso) {
    if (!iso) return "—";
    const then = new Date(iso).getTime();
    if (isNaN(then)) return "—";
    const diff = Date.now() - then;
    const min = 60 * 1000, hr = 60 * min, day = 24 * hr;
    if (diff < min)      return "just now";
    if (diff < hr)       return Math.round(diff / min) + "m ago";
    if (diff < day)      return Math.round(diff / hr)  + "h ago";
    if (diff < 7 * day)  return Math.round(diff / day) + "d ago";
    const d = new Date(iso);
    return d.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" });
  }

  global.HOLO_HOME = { render: render, setTab: setTab };
})(window);
