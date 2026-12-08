// ════════════════════════════════════════════════════════════════
//  PALMATA SKIN (SIMULATED) — answer-engine analytics UI modelled on the real
//  product's layout. Every number comes from window.CX.report() (aeo-core.js);
//  nothing here talks to a real Palmata account. Registers as "palmata".
//  Sub-routes (CX.state.ui.palmata.route): brand | strategic | topics | topic |
//  prompt | sources | actions.
// ════════════════════════════════════════════════════════════════
(function () {
  "use strict";
  var CX = window.CX, e = CX.esc;
  var F = window.HOLO_AEO, M = window.HOLO_CONTENT_MOCK;   // M is absent when only the AEO layer is present
  var root = document.getElementById("palmata-root");
  if (!CX || !F || !root) return;
  var FOOT = "Investigation and content by AI agents - verify before taking action";
  var orig = {};   // recId -> pristine copy of rec.after (for Reset)

  function ui() {
    var u = CX.state.ui.palmata;
    if (!u) {
      u = CX.state.ui.palmata = { route: "brand", topicId: null, promptId: null, tab: "topics", filter: "", showAll: false, collapsed: false,
        date: "Jun 26", actTab: "all", actFilter: "", actSort: "impact", open: {}, consOpen: false, sim: {}, srcFilter: "", srcSort: "priority", srcType: "all",
        pSort: "low", scroll: {}, srcScope: "all", srcDomain: "", newOpen: false, steer: null };
    }
    return u;
  }
  function A(act, id, extra) { return ' data-act="' + act + '" data-id="' + e(id == null ? "" : id) + '" data-focus-id="' + act + ":" + e(id == null ? "" : id) + '"' + (extra || ""); }
  function sgn(n) { return (n > 0 ? "+" : n < 0 ? "-" : "") + Math.abs(n) + "%"; }
  function cls(n) { return n > 0 ? "pos" : n < 0 ? "neg" : "neu"; }
  function plural(n, w) { return n + " " + w + (n === 1 ? "" : "s"); }

  // ── icons (static markup, no interpolation) ──
  var IC = {
    eye: '<path d="M1.5 8s2.5-4.5 6.5-4.5S14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z"/><circle cx="8" cy="8" r="2"/>',
    strat: '<path d="M3 13V6l5-3 5 3v7M6 13V9h4v4"/>',
    topics: '<rect x="2.5" y="2.5" width="11" height="9" rx="1.5"/><path d="M5 5.5h6M5 8h4M6 14l2-2.5 2 2.5"/>',
    globe: '<circle cx="8" cy="8" r="6"/><path d="M2 8h12M8 2c2 2 2 10 0 12M8 2c-2 2-2 10 0 12"/>',
    list: '<path d="M3 4h1M3 8h1M3 12h1M6.5 4H13M6.5 8H13M6.5 12H13"/>',
    map: '<path d="M2 4l4-1.5 4 1.5 4-1.5v9.5L10 13.5 6 12 2 13.5z M6 2.5V12 M10 4v9.5"/>',
    book: '<path d="M3 3h4a2 2 0 012 2v8a2 2 0 00-2-2H3zM13 3H9"/>',
    life: '<circle cx="8" cy="8" r="5.5"/><circle cx="8" cy="8" r="2"/>',
    msg: '<path d="M2.5 3.5h11v7h-6L4 13v-2.5H2.5z"/>',
    ext: '<path d="M6 4h6v6M12 4L5 11"/>',
    chev: '<path d="M4 6l4 4 4-4"/>',
    search: '<circle cx="7" cy="7" r="4.5"/><path d="M10.5 10.5L14 14"/>',
    info: '<circle cx="8" cy="8" r="6"/><path d="M8 7.2V11M8 5.2v.1"/>',
    plus: '<path d="M8 3v10M3 8h10"/>',
    filter: '<path d="M2.5 4h11M5 8h6M7 12h2"/>',
    link: '<path d="M7 9a3 3 0 004 0l2-2a3 3 0 00-4-4l-1 1M9 7a3 3 0 00-4 0L3 9a3 3 0 004 4l1-1"/>',
    bolt: '<path d="M9 2L4 9h4l-1 5 5-7H8z"/>',
    target: '<circle cx="8" cy="8" r="5.5"/><circle cx="8" cy="8" r="2.5"/>',
    alert: '<path d="M8 2.5L14 13H2z M8 7v3M8 11.5v.1"/>',
    check: '<circle cx="8" cy="8" r="5.5"/><path d="M5.5 8l2 2 3-3.5"/>',
    edit: '<path d="M10.5 3.5l2 2L6 12l-3 1 1-3z"/>',
    panel: '<rect x="2" y="3" width="12" height="10" rx="1.5"/><path d="M6 3v10"/>',
    eyeo: '<path d="M1.5 8s2.5-4.5 6.5-4.5S14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8z"/><circle cx="8" cy="8" r="2"/>',
  };
  // Real Palmata logo, inlined (base64) so the single-file export works from file://.
  var PM_LOGO = "data:image/png;base64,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";
  function ic(n, sz) { return '<svg viewBox="0 0 16 16" aria-hidden="true" width="' + (sz || 16) + '" height="' + (sz || 16) + '" stroke="currentColor" fill="none" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' + IC[n] + "</svg>"; }

  // ── data helpers ──
  function rep() { return CX.report(); }
  function promptById(id) { var r = rep(); return r && r.prompts.filter(function (p) { return p.id === id; })[0]; }
  function topicById(id) { var r = rep(); return r && r.topicList.filter(function (t) { return t.id === id; })[0]; }
  function tileFor(p) {
    if (p.score == null) return { c: "neu", l: "Not mentioned", v: "—", arrow: "" };
    var b = F.band(p.score);
    return { c: b === "positive" ? "pos" : b === "negative" ? "neg" : "neu", l: b === "positive" ? "Positive" : b === "negative" ? "Negative" : "Neutral", v: sgn(p.score), arrow: b === "positive" ? "↑ " : b === "negative" ? "↓ " : "" };
  }
  function topicOf(p) { return topicById(p.topic); }

  // ── charts ──
  function donut(segs, total, midBig, midSmall, label) {
    var R = 54, C = 2 * Math.PI * R, off = 0, out = "";
    out += '<circle class="t" cx="66" cy="66" r="' + R + '"/>';
    segs.forEach(function (s) {
      if (!s.v || !total) return;
      var len = (s.v / total) * C;
      out += '<circle class="' + s.c + '" cx="66" cy="66" r="' + R + '" stroke-dasharray="' + len.toFixed(2) + " " + (C - len).toFixed(2) + '" stroke-dashoffset="' + (-off).toFixed(2) + '"/>';
      off += len;
    });
    return '<div class="pm-donut" role="img" aria-label="' + e(label) + '"><svg viewBox="0 0 132 132" aria-hidden="true">' + out + '</svg><div class="mid"><b>' + e(midBig) + "</b><span>" + e(midSmall) + "</span></div></div>";
  }
  function track(parts) {
    return '<div class="pm-track">' + parts.map(function (p) { return '<i class="' + p.c + '" style="width:' + Math.max(0, Math.min(100, p.w)).toFixed(1) + '%"></i>'; }).join("") + "</div>";
  }
  function spark(rec) {
    var a = rec.perception[0], b = rec.perception[1], pts = [], i;
    for (i = 0; i < 6; i++) { var t = i / 5; pts.push(a + (b - a) * (1 - Math.pow(1 - t, 2)) + (((rec.id.charCodeAt(1) + i * 7) % 5) - 2) * 0.6); }
    var lo = Math.min.apply(null, pts), hi = Math.max.apply(null, pts), rng = (hi - lo) || 1;
    var xy = pts.map(function (v, k) { return [2 + k * 12, 17 - ((v - lo) / rng) * 13]; });
    var d = xy.map(function (p, k) { return (k ? "L" : "M") + p[0].toFixed(1) + " " + p[1].toFixed(1); }).join(" ");
    return '<svg class="pm-spark" viewBox="0 0 64 20" aria-hidden="true"><path class="a" d="' + d + ' L62 19 L2 19 Z" opacity="0.7"/><path class="l" d="' + d + '"/><circle class="s" cx="' + xy[0][0] + '" cy="' + xy[0][1].toFixed(1) + '" r="1.6"/><circle class="e" cx="' + xy[5][0] + '" cy="' + xy[5][1].toFixed(1) + '" r="1.6"/></svg>';
  }
  function metrics(a, b, imp) {
    return '<span class="pm-metrics"><small>Perception</small><span class="pm-pill ' + cls(a) + '">' + sgn(a) + "</span>" + spark({ id: "r" + Math.abs(a), perception: [a, b] }) + '<span class="pm-pill ' + cls(b) + '">' + sgn(b) + '</span><span class="pm-imp">Improvement: ' + sgn(imp) + "</span></span>";
  }

  // ── shell ──
  var NAV = [["brand", "Brand Perception", "eye"], ["strategic", "Strategic Analysis", "strat"], ["topics", "Topics & Prompts", "topics"], ["sources", "Sources", "globe"], ["actions", "Actions", "list"]];
  function activeNav(route) { return route === "topic" || route === "prompt" ? "topics" : route; }
  function sidebar(u, r) {
    var cnt = { topics: r.topicList.length, sources: r.sources.length, actions: r.recommendations.length };
    var a = activeNav(u.route);
    return '<aside class="pm-side' + (u.collapsed ? " is-collapsed" : "") + '" aria-label="Palmata navigation (simulated)">' +
      '<div class="pm-logo"><img class="pm-logo-img" src="' + PM_LOGO + '" alt="palmata from Salesforce"><span class="pm-simtag">Simulated</span></div>' +
      '<nav aria-label="Sections">' + NAV.map(function (n) {
        return '<button type="button" class="pm-nav' + (a === n[0] ? " is-on" : "") + '"' + A("nav", n[0]) + (a === n[0] ? ' aria-current="page"' : "") + ">" + ic(n[2]) + "<span>" + e(n[1]) + "</span>" +
          (cnt[n[0]] ? '<span class="pm-count">' + cnt[n[0]] + "</span>" : "") + "</button>";
      }).join("") + "</nav>" +
      '<div class="pm-spacer"></div>' +
      '<button type="button" class="pm-sidebtn"' + A("deco", "tour", ' data-msg="The product tour is not part of this simulation"') + ">" + ic("map", 15) + "Take the Tour</button>" +
      '<button type="button" class="pm-sidebtn"' + A("deco", "docs", ' data-msg="Documentation is not available in this simulation"') + ">" + ic("book", 15) + 'Documentation<span class="pm-ext">' + ic("ext", 13) + "</span></button>" +
      '<button type="button" class="pm-sidebtn"' + A("deco", "support", ' data-msg="Support is not available in this simulation"') + ">" + ic("life", 15) + 'Support<span class="pm-ext">' + ic("ext", 13) + "</span></button>" +
      '<button type="button" class="pm-sidebtn"' + A("deco", "fb", ' data-msg="Feedback is not collected in this simulation"') + ">" + ic("msg", 15) + "Feedback</button>" +
      '<button type="button" class="pm-org" aria-label="Organization switcher (decorative)"' + A("deco", "org", ' data-msg="Organization switching is decorative"') + '><span class="pm-grow"><b>Demo workspace</b><small>simulated.user@example.test</small></span>' + ic("chev", 14) + "</button>" +
      "</aside>";
  }
  function crumbs(u, r) {
    var c = [{ t: "Reports" }, { t: r.brand }];
    var tl = { brand: "Brand Perception", strategic: "Strategic Analysis", topics: "Topics & Prompts", sources: "Sources", actions: "Actions" };
    var top = u.route === "topic" || u.route === "prompt" ? "topics" : u.route;
    var cur = [];
    if (u.route === "topic") { c.push({ t: "Topics & Prompts", route: "topics" }); cur.push(topicById(u.topicId).name); }
    else if (u.route === "prompt") {
      var p = promptById(u.promptId), t = topicOf(p);
      c.push({ t: "Topics & Prompts", route: "topics" }); c.push({ t: t.name, topic: t.id }); cur.push(p.q);
    } else cur.push(tl[top]);
    var html = c.map(function (x) {
      var inner = x.route ? '<button type="button"' + A("nav", x.route) + ">" + e(x.t) + "</button>" : x.topic ? '<button type="button"' + A("topic", x.topic) + ">" + e(x.t) + "</button>" : x.t === "Reports" || x.t === r.brand ? '<button type="button"' + A("nav", "brand") + ">" + e(x.t) + "</button>" : "<span>" + e(x.t) + "</span>";
      return inner + '<span class="pm-sl" aria-hidden="true">/</span>';
    }).join("");
    return '<nav class="pm-crumbs" aria-label="Breadcrumb">' + html + '<span class="pm-cur" aria-current="page">' + e(cur[0]) + "</span></nav>";
  }
  function topbar(u, r) {
    return '<div class="pm-top"><button type="button" class="pm-iconbtn" aria-label="' + (u.collapsed ? "Show" : "Hide") + ' sidebar"' + A("collapse", "") + ">" + ic("panel") + "</button>" + crumbs(u, r) +
      '<select class="pm-date" aria-label="Report date (decorative)"' + A("date", "") + ">" + ["Jun 26", "Jun 25", "Jun 24"].map(function (d) { return '<option' + (d === u.date ? " selected" : "") + ">" + e(d) + "</option>"; }).join("") + "</select>" +
      '<button type="button" class="pm-primary"' + A("newreport", "") + ' aria-haspopup="dialog"' + ">" + ic("plus", 14) + "New Report</button></div>";
  }

  // ── Brand Perception ──
  function viewBrand(u, r) {
    var p = r.perception, shown = u.showAll ? r.brandTable : r.brandTable.slice(0, 10);
    var maxM = r.brandTable.reduce(function (a, b) { return Math.max(a, b.mentions); }, 1), maxC = r.brandTable.reduce(function (a, b) { return Math.max(a, b.considered); }, 1);
    var h = '<h1 class="pm-headline">' + r.headline.map(function (s) { return s.tone ? '<span class="pm-hl-' + (s.tone === "good" ? "good" : "bad") + '">' + e(s.t) + "</span>" : e(s.t); }).join("") + "</h1>";
    var me = r.brandTable.filter(function (b) { return b.isB; })[0], st = u.steer;
    if (st) h += '<div class="pm-steer" role="status"><b>Steering applied (simulated)</b> ' + e(st.text || "No focus note") + (st.topics.length ? " · Topics: " + e(st.topics.join(", ")) : "") + (st.comps.length ? " · Competitors: " + e(st.comps.join(", ")) : "") + "</div>";
    h += '<div class="pm-rank" aria-label="Rank"><span class="pm-rank-n">#' + me.rank + '</span><span>Rank <b>' + me.rank + "</b> of " + r.brandTable.length + " brands in share of voice, named in " + me.prompts + " of " + r.prompts.length + " prompts.</span></div>";
    h += '<div class="pm-cards">' +
      '<div class="pm-card"><div><h3>Mentioned</h3><div class="pm-leg"><span class="pm-dot purple"></span>Mentioned <b>' + p.mentioned.yes + '</b></div><div class="pm-leg"><span class="pm-dot grey"></span>Not mentioned <b>' + p.mentioned.no + "</b></div></div>" +
      donut([{ c: "purple", v: p.mentioned.yes }], p.runs, p.mentioned.pct + "%", "mentioned", p.mentioned.pct + "% of simulated answers mention " + r.brand) + "</div>" +
      '<div class="pm-card"><div><h3>Cited as Source</h3><div class="pm-leg"><span class="pm-dot blue"></span>Cited <b>' + p.cited.cited + '</b></div><div class="pm-leg"><span class="pm-dot orange"></span>Considered <b>' + p.cited.considered + '</b></div><div class="pm-leg"><span class="pm-dot grey"></span>Not considered <b>' + p.cited.notConsidered + "</b></div></div>" +
      donut([{ c: "blue", v: p.cited.cited }, { c: "orange", v: p.cited.considered }], p.runs, p.cited.pct + "%", "cited", p.cited.pct + "% of simulated answers cite the brand's site") + "</div>" +
      '<div class="pm-card"><div><h3>AI Perception</h3><div class="pm-leg"><span class="pm-dot green"></span>Positive <b>' + p.sentiment.pos + '</b></div><div class="pm-leg"><span class="pm-dot grey"></span>Neutral <b>' + p.sentiment.neu + '</b></div><div class="pm-leg"><span class="pm-dot red"></span>Negative <b>' + p.sentiment.neg + "</b></div></div>" +
      donut([{ c: "green", v: p.sentiment.pos }, { c: "red", v: p.sentiment.neg }], p.sentiment.pos + p.sentiment.neu + p.sentiment.neg, p.sentiment.posPct + "%", "positive", p.sentiment.posPct + "% of mentions are positive") + "</div></div>";
    h += '<h2 class="pm-h2">Brand Positioning</h2><p class="pm-sub">Brands ranked by a combination of AI perception (positive mentions prioritized) and visibility (mentions), with citations used as a secondary tie-breaker.</p>' +
      '<table class="pm-table"><thead><tr><th scope="col">#</th><th scope="col">Brand</th><th scope="col">Mentioned</th><th scope="col">Cited or considered as source</th><th scope="col">AI perception</th></tr></thead><tbody>' +
      shown.map(function (b) {
        return '<tr class="' + (b.isB ? "is-me" : "") + '"><td>' + b.rank + "</td><td>" + (b.isB ? "→ " : "") + e(b.name) + "</td>" +
          '<td><div class="pm-bar">' + track([{ c: "purple", w: (b.mentions / maxM) * 100 }]) + '<span class="pm-num">' + b.mentions + "</span></div></td>" +
          '<td><div class="pm-bar">' + track([{ c: "blue", w: (b.cited / maxC) * 100 }, { c: "orange", w: ((b.considered - b.cited) / maxC) * 100 }]) + '<span class="pm-num">' + b.cited + " (" + b.considered + ")</span></div></td>" +
          '<td><div class="pm-bar">' + track([{ c: "green", w: b.posPct }, { c: "grey", w: b.neuPct }, { c: "red", w: b.negPct }]) + '<span class="pm-num">' + b.posPct + "%</span></div></td></tr>";
      }).join("") + "</tbody></table>" +
      '<div class="pm-tr"><button type="button" class="pm-link"' + A("showall", "") + ' aria-expanded="' + !!u.showAll + '">' + (u.showAll ? "Show Less" : "Show All") + "</button></div>";
    return '<div class="pm-page">' + h + "</div>";
  }

  // ── Strategic Analysis ──
  function viewStrategic(u, r) {
    function run(s) { return s.tone ? '<span class="pm-hl-' + (s.tone === "good" ? "good" : "bad") + '">' + e(s.t) + "</span>" : e(s.t); }
    return '<div class="pm-page pm-strat">' + r.strategic.map(function (s) {
      return '<section class="pm-sec"><div><h2>' + e(s.heading) + "</h2>" + s.paras.map(function (pp) { return "<p>" + pp.map(run).join("") + "</p>"; }).join("") + "</div>" +
        (s.note ? '<aside class="pm-note">' + e(s.note) + "</aside>" : "<div></div>") + "</section>";
    }).join("") + "</div>";
  }

  // ── Topics & Prompts ──
  function matchesFilter(q, text) { return !q || String(text).toLowerCase().indexOf(q.toLowerCase()) !== -1; }
  function pcard(p, showTrail) {
    var t = tileFor(p), tp = topicOf(p), own = p.sourceItems.filter(function (s) { return s.own; }).length;
    return '<div class="pm-pcard"><div class="pm-tile ' + t.c + '"><small>Perception</small><b>' + e(t.v) + "</b><span>" + e(t.arrow + t.l) + "</span></div>" +
      '<div class="pm-grow"><button type="button" class="pm-ptitle"' + A("prompt", p.id) + ">" + e(p.q) + '</button><div class="pm-chips pm-pmeta"><span class="pm-chip">' + e(p.tags[0]) + "</span>" +
      '<span class="pm-chip ' + (p.brandInAnswer ? "good" : "") + '">' + ic(p.brandInAnswer ? "check" : "eyeo", 13) + (p.brandInAnswer ? "Mentioned" : "Not mentioned") + "</span>" +
      (own ? '<span class="pm-chip good">' + ic("check", 13) + "Cited (" + own + ")</span>" : "") + "</div>" +
      (showTrail ? '<div class="pm-sm">' + (tp.group === "trailing" ? '<b class="neg">Trailing</b>' : '<b class="pos">Leading</b>') + " in topic: " + e(tp.name) + "</div>" : "") + "</div>" +
      '<button type="button" class="pm-iconbtn" aria-label="Open prompt: ' + e(p.q) + '"' + A("prompt", p.id) + ">" + ic("link") + "</button></div>";
  }
  function viewTopics(u, r) {
    var q = u.filter;
    var h = '<div class="pm-info">' + ic("info") + "Topics shows how your brand appears across AI-generated answers — topic by topic, prompt by prompt.</div>" +
      '<div class="pm-row"><div class="pm-tabs pm-grow" role="tablist" style="margin-bottom:0;border:0">' +
      ["topics", "prompts"].map(function (t) { return '<button type="button" role="tab" aria-selected="' + (u.tab === t) + '" class="pm-tab' + (u.tab === t ? " is-on" : "") + '"' + A("tab", t) + ">" + (t === "topics" ? "Topics" : "Prompts") + "</button>"; }).join("") + "</div>" +
      '<label class="pm-search" style="max-width:23.75rem">' + ic("search", 15) + '<input type="search" aria-label="Filter by brand, topic, prompt or keyword" placeholder="Filter by brand, topic, prompt or keyword..." value="' + e(q) + '"' + A("filter", "main", " data-input=\"1\"") + "></label></div>" +
      '<div style="border-bottom:1px solid var(--pm-line);margin-bottom:.375rem"></div>';
    if (u.tab === "topics") {
      h += '<h2 class="pm-grp lead" style="margin-top:1rem">Coverage map</h2><div class="pm-cmap" role="table" aria-label="Topic coverage map"><div class="pm-cmap-k"><span><i class="g"></i>Positive</span><span><i class="n"></i>Neutral</span><span><i class="r"></i>Negative</span><span><i class="x"></i>Not mentioned</span></div>' +
        r.coverage.map(function (c) {
          var t = c.total || 1;
          function seg(k, n) { return n ? '<i class="' + k + '" style="width:' + (n / t * 100).toFixed(1) + '%" title="' + n + '"></i>' : ""; }
          return '<div class="pm-cmap-r" role="row"><button type="button" class="pm-link"' + A("topic", c.topic.id) + ">" + e(c.topic.name) + '</button><div class="pm-cmap-b">' + seg("g", c.counts.positive) + seg("n", c.counts.neutral) + seg("r", c.counts.negative) + seg("x", c.counts.none) + '</div><span class="pm-sm">' + (c.total - c.counts.none) + " of " + c.total + " named</span></div>";
        }).join("") + "</div>";
      var list = r.topicList.filter(function (t) {
        return matchesFilter(q, t.name + " " + t.note + " " + t.prompts.map(function (id) { var p = promptById(id); return p.q + " " + p.positioning.map(function (x) { return x.name; }).join(" "); }).join(" "));
      });
      [["trailing", "Trailing Competitors", "trail"], ["leading", "Leading Competitors", "lead"]].forEach(function (g) {
        var ts = list.filter(function (t) { return t.group === g[0]; });
        h += '<h2 class="pm-grp ' + g[2] + '">' + g[1] + " <small>(" + ts.length + ")</small></h2>";
        if (!ts.length) h += '<div class="pm-empty">No topics.</div>';
        ts.forEach(function (t) {
          h += '<div class="pm-tcard"><button type="button" class="pm-tcard-t"' + A("topic", t.id) + ">" + e(t.name) + "</button><p>" + e(t.note) + '</p><div class="pm-chips"><span class="pm-chip ' + (t.opportunity === "Low" ? "warn" : "bad") + '">' + ic("alert", 13) + e(t.opportunity) + " Opportunity</span>" +
            (t.actionsN ? '<button type="button" class="pm-chip"' + A("nav", "actions") + ">Actions (" + t.actionsN + ")</button>" : "") +
            '<button type="button" class="pm-chip"' + A("topic", t.id) + ">Prompts (" + t.promptsN + ")</button></div></div>";
        });
      });
    } else {
      var ps = r.prompts.filter(function (p) { return matchesFilter(q, p.q + " " + p.keywords + " " + p.positioning.map(function (x) { return x.name; }).join(" ")); });
      h += '<h2 class="pm-grp lead" style="margin-top:1rem">All prompts <small>(' + ps.length + ")</small></h2>" + (ps.length ? ps.map(function (p) { return pcard(p, true); }).join("") : '<div class="pm-empty">No prompts match.</div>');
    }
    return '<div class="pm-page">' + h + "</div>";
  }
  function cellClass(s) { return s == null ? "none" : s <= -40 ? "r2" : s < -10 ? "r1" : s <= 10 ? "n" : s < 45 ? "g1" : "g2"; }
  function viewTopic(u, r) {
    var t = topicById(u.topicId), ps = t.prompts.map(promptById);
    ps.sort(function (a, b) { var x = a.score == null ? -999 : a.score, y = b.score == null ? -999 : b.score; return u.pSort === "low" ? x - y : y - x; });
    var h = '<div class="pm-hd"><div><div class="pm-eyebrow">Topic</div><h1 class="pm-tname">' + e(t.name) + '</h1></div><span class="pm-chip ' + (t.group === "trailing" ? "bad" : "blue") + '">' + ic("alert", 13) + (t.group === "trailing" ? "Trailing Competitors" : "Leading Competitors") + "</span></div>" +
      '<p class="pm-sub">' + e(t.note) + "</p>" +
      '<div class="pm-chips">' +
      '<span class="pm-chip good">' + ic("check", 13) + "Mentioned (" + t.mentionedPct + "%)</span>" +
      '<span class="pm-chip good">' + ic("check", 13) + "Sourced (" + t.sourcedPct + "%)</span>" +
      '<span class="pm-chip">Perception rank (#' + t.perceptionRank + ")</span>" +
      '<span class="pm-chip">Visibility rank (#' + t.visibilityRank + ")</span>" +
      '<span class="pm-chip blue">' + ic("eye", 13) + "Visible in (" + t.visibleIn + ")</span>" +
      '<span class="pm-chip bad">' + ic("alert", 13) + "Invisible in (" + t.invisibleIn + ")</span></div>" +
      '<div class="pm-hd" style="margin-top:1.25rem"><div class="pm-eyebrow" style="margin:0">Insight</div><div class="pm-chips">' + (t.group === "trailing" ? '<span class="pm-chip warn">' + ic("alert", 13) + "Gap</span>" : "") +
      (t.actionsN ? '<button type="button" class="pm-chip"' + A("nav", "actions") + ">" + ic("list", 13) + "Actions (" + t.actionsN + ")</button>" : "") + "</div></div>" +
      '<p style="margin:0 0 1.25rem;color:var(--pm-mute)">' + e(t.insight) + "</p>" +
      '<div class="pm-eyebrow">How often brands show up in prompts</div><div class="pm-heat"><div class="pm-heat-top"><span class="pm-key"><i class="pm-cell none" style="display:inline-block"></i> Not mentioned</span><span class="pm-key">Worse ' +
      ["r2", "r1", "n", "g1", "g2"].map(function (c) { return '<i class="pm-cell ' + c + '" style="display:inline-block"></i>'; }).join("") + " Better</span></div>" +
      '<div class="pm-hrow hd"><div>Brand</div><div>Influence per prompt</div><div class="r">Mentions</div><div class="r">Coverage</div></div>' +
      t.grid.map(function (g) {
        return '<div class="pm-hrow' + (g.isB ? " is-me" : "") + '"><div>' + (g.isB ? "→ " : "") + e(g.name) + '</div><div class="pm-cells">' + g.cells.map(function (c) {
          var tip = (c.score == null ? "Not mentioned" : "Perception " + sgn(c.score)) + " — " + c.q;
          return '<button type="button" class="pm-cell ' + cellClass(c.score) + '" data-tip="' + e(tip) + '" aria-label="' + e(g.name + ": " + tip) + '"' + A("prompt", c.pid) + "></button>";
        }).join("") + '</div><div class="r">' + g.mentions + '</div><div class="r">' + g.coverage + "%</div></div>";
      }).join("") + "</div>" +
      '<div class="pm-hd" style="margin-top:1.5rem"><div class="pm-eyebrow" style="margin:0">Prompts (' + ps.length + ')</div><select class="pm-select" aria-label="Sort prompts"' + A("psort", "") + '><option value="low"' + (u.pSort === "low" ? " selected" : "") + '>Perception low → high</option><option value="high"' + (u.pSort === "high" ? " selected" : "") + ">Perception high → low</option></select></div>" +
      ps.map(function (p) { return pcard(p, true); }).join("");
    return '<div class="pm-page">' + h + "</div>";
  }

  // ── Prompt detail ──
  function viewPrompt(u, r) {
    var p = promptById(u.promptId), tp = topicOf(p);
    var sents = p.answer.match(/[^.!?]+[.!?]+\s*/g) || [p.answer], mid = Math.ceil(sents.length / 2);
    var paras = [sents.slice(0, mid).join("").trim(), sents.slice(mid).join("").trim()].filter(Boolean);
    function boldBrands(txt) {
      var s = e(txt);
      p.positioning.forEach(function (x) { var n = e(x.name); s = s.split(n).join("<strong>" + n + "</strong>"); });
      return s;
    }
    var left = "<h1>" + e(p.q) + '</h1><div class="pm-kw"><b>KEYWORDS</b>' + e(p.keywords) + '</div><div class="pm-chips">' + p.tags.map(function (t) { return '<span class="pm-chip">' + e(t) + "</span>"; }).join("") + "</div>" +
      '<div class="pm-ans"><div class="pm-kw" style="font-size:.875rem">Answer-Engine Response <span class="pm-chip" style="margin-left:.375rem">Simulated</span></div><h3>' + e(tp.name) + ": what buyers are told</h3>" + paras.map(function (x) { return "<p>" + boldBrands(x) + "</p>"; }).join("") + "</div>";
    var others = p.consideredItems || [], shownCons = others.slice(0, 8);
    var consider = others.length ? '<div class="pm-panel-h pm-cons-h" style="border-top:1px solid var(--pm-line)"><button type="button" class="pm-link"' + A("consopen", "") + ' aria-expanded="' + !!u.consOpen + '">' + ic("chev", 13) + " Considered Sources (" + others.length + ")</button></div>" +
      (u.consOpen ? '<div class="pm-srcs">' + shownCons.map(function (x) { return '<div class="pm-src"><span>' + e(x.title) + "</span> " + (x.own ? '<span class="pm-pill owned">Owned</span>' : "") + '<span class="ln">' + e(x.domain + x.path) + " ↗</span></div>"; }).join("") +
        (others.length > shownCons.length ? '<div class="pm-sm pm-more">+ ' + (others.length - shownCons.length) + " more considered sources</div>" : "") + "</div>" : "") : "";
    var right = '<div class="pm-panel"><div class="pm-panel-h">Brand Positioning</div><div class="pm-bp">' + p.positioning.map(function (x) {
      return '<div class="pm-bp-r"><span class="nm' + (x.isB ? " me" : "") + '">' + e(x.name) + '</span><span class="pm-pill ' + cls(F.band(x.score) === "neutral" ? 0 : x.score) + '">' + sgn(x.score) + "</span>" + (x.note ? "<small>" + e(x.note) + "</small>" : "") + "</div>";
    }).join("") + "</div>" +
      '<div class="pm-panel-h" style="border-top:1px solid var(--pm-line)">Sources Cited (' + p.sourceItems.length + " of " + p.sourcesOf + ')</div><div class="pm-srcs">' + p.sourceItems.map(function (s) {
        return '<div class="pm-src"><span>' + e(s.title) + "</span> " + (s.own ? '<span class="pm-pill owned">Owned</span> ' : "") + (s.delta != null ? '<span class="pm-pill ' + cls(s.delta) + '">' + sgn(s.delta) + "</span>" : "") +
          '<button type="button" class="pm-iconbtn pm-src-edit" aria-label="Edit ' + e(s.title) + ' (decorative)"' + A("deco", "edit" + s.id, ' data-msg="Opening the page editor is not available in this simulation"') + ">" + ic("edit", 13) + "</button>" +
          '<span class="ln">' + e(s.domain + s.path) + " ↗</span>" + (s.insight ? '<div class="ins">Insight: ' + e(s.insight) + "</div>" : "") + "</div>";
      }).join("") + "</div>" + consider + "</div>";
    return '<div class="pm-page" style="max-width:78.75rem"><div class="pm-two"><div>' + left + "</div><div>" + right + "</div></div></div>";
  }

  // ── Sources ──
  function viewSources(u, r) {
    var g = r.sourceGroups, q = u.srcFilter;
    function filt(a) { return a.filter(function (s) { return (u.srcScope === "all" || (u.srcScope === "own" ? s.own : !s.own)) && (!u.srcDomain || s.domain === u.srcDomain) && (!q || (s.domain + s.path + s.title).toLowerCase().indexOf(q.toLowerCase()) !== -1) && (u.srcType === "all" || s.type === u.srcType); }); }
    function srt(a) {
      a = a.slice();
      if (u.srcSort === "domain") a.sort(function (x, y) { return x.domain < y.domain ? -1 : 1; });
      else if (u.srcSort === "prompts") a.sort(function (x, y) { return y.prompts - x.prompts; });
      return a;
    }
    function card(s, kind) {
      var first = r.prompts.filter(function (p) { return p.sources.indexOf(s.id) !== -1; })[0];
      return '<div class="pm-scard"><div class="pm-scard-b"><div><div class="tt">' + e(s.title) + '</div><div class="ln">' + e(s.domain + s.path) + " ↗</div></div>" +
        '<button type="button" class="pm-chip"' + A("prompt", first ? first.id : "", ' aria-label="Prompts citing ' + e(s.title) + ": " + s.prompts + '"') + ">" + ic("list", 13) + "Prompts (" + s.prompts + ")</button></div>" +
        (kind === "neutral" ? "" : '<div class="pm-prog"><i class="' + kind + '" style="width:' + s.barPct + '%"></i></div>') + "</div>";
    }
    var gb = srt(filt(g.boosting)), gh = srt(filt(g.hurting)), gc = srt(filt(g.considered));
    var types = ["all"]; r.sources.forEach(function (s) { if (types.indexOf(s.type) === -1) types.push(s.type); });
    var scopes = [["all", "All sources"], ["own", "Own site (cited)"], ["ext", "External"]];
    var chips = '<div class="pm-fchips" role="group" aria-label="Source filters">' + scopes.map(function (o) { return '<button type="button" class="pm-chip' + (u.srcScope === o[0] ? " is-on" : "") + '" aria-pressed="' + (u.srcScope === o[0]) + '"' + A("srcscope", o[0]) + ">" + e(o[1]) + "</button>"; }).join("") +
      '<span class="pm-fsep" aria-hidden="true"></span><span class="pm-fl">Top domains</span>' + r.topDomains.map(function (d) { var on = u.srcDomain === d.domain; return '<button type="button" class="pm-chip' + (on ? " is-on" : "") + '" aria-pressed="' + on + '"' + A("srcdomain", d.domain) + ">" + e(d.domain) + " (" + d.prompts + ")</button>"; }).join("") + "</div>";
    return '<div class="pm-page"><div class="pm-info">' + ic("info") + "Which web sources are shaping what AI says about your brand, and whether they're helping or hurting.</div>" +
      '<div class="pm-row"><label class="pm-search">' + ic("search", 15) + '<input type="search" aria-label="Filter by domain" placeholder="Filter by domain..." value="' + e(q) + '"' + A("srcfilter", "", ' data-input="1"') + "></label>" +
      '<label class="pm-row" style="gap:.375rem;font-size:.8125rem">Sort by: <select class="pm-select" aria-label="Sort sources"' + A("srcsort", "") + ">" + [["priority", "Priority"], ["prompts", "Prompts"], ["domain", "Domain"]].map(function (o) { return '<option value="' + o[0] + '"' + (u.srcSort === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") + "</select></label></div>" +
      chips + '<div class="pm-cols"><div><div class="pm-colh good">Sources Boosting You <span>' + gb.length + "</span></div>" + gb.map(function (s) { return card(s, "good"); }).join("") + (gb.length ? "" : '<div class="pm-empty">None</div>') + "</div>" +
      '<div><div class="pm-colh bad">Sources Working Against You <span>' + gh.length + "</span></div>" + gh.map(function (s) { return card(s, "bad"); }).join("") + (gh.length ? "" : '<div class="pm-empty">None</div>') + "</div></div>" +
      '<div class="pm-row" style="justify-content:space-between;margin-top:1.25rem"><div class="pm-colh" style="margin:0;flex:1">Sources Considered <span>' + gc.length + '</span></div><select class="pm-select" style="margin-left:.75rem" aria-label="Filter by source type"' + A("srctype", "") + ">" + types.map(function (t) { return '<option value="' + e(t) + '"' + (u.srcType === t ? " selected" : "") + ">" + (t === "all" ? "All" : e(t)) + "</option>"; }).join("") + "</select></div>" +
      '<div style="margin-top:.75rem">' + gc.map(function (s) { return card(s, "neutral"); }).join("") + "</div></div>";
  }

  // ── Actions ──
  function tokens(s) { return String(s || "").match(/\s+|\S+/g) || []; }
  function diffHtml(a, b) {
    var x = tokens(a), y = tokens(b), n = x.length, m = y.length, i, j, L = [];
    for (i = 0; i <= n; i++) { L.push(new Array(m + 1)); for (j = 0; j <= m; j++) L[i][j] = 0; }
    for (i = n - 1; i >= 0; i--) for (j = m - 1; j >= 0; j--) L[i][j] = x[i] === y[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    var out = "", dl = "", ins = "";
    function flush() { if (dl) { out += "<del>" + e(dl) + "</del>"; dl = ""; } if (ins) { out += "<ins>" + e(ins) + "</ins>"; ins = ""; } }
    i = 0; j = 0;
    while (i < n && j < m) {
      if (x[i] === y[j]) { flush(); out += e(x[i]); i++; j++; }
      else if (L[i + 1][j] >= L[i][j + 1]) { dl += x[i++]; } else { ins += y[j++]; }
    }
    while (i < n) dl += x[i++];
    while (j < m) ins += y[j++];
    flush();
    return out;
  }
  var FIELD = { heading: "Heading", body: "Body", ctaLabel: "Button label", marketingCopy: "Product copy", badge: "Badge", message: "Message", title: "Title", label: "Label", tone: "Tone", name: "Internal name", slug: "Slug", summary: "Summary" };
  function beforeOf(rec, key) {
    if (rec.newEntry) return "";
    var id = CX.recEntryId && CX.recEntryId(rec), en = id && M && CX.has("contentful") && CX.store.getEntry(id);
    if (en) { var rv = CX.store.resolve(en, key, "published", M.DEFAULT_LOCALE); if (rv && rv.value != null) return String(rv.value); }
    return rec.before && rec.before[key] != null ? String(rec.before[key]) : "";
  }
  function simOf(u, rec) {
    var s = u.sim[rec.id];
    if (!s) {
      if (!orig[rec.id]) orig[rec.id] = JSON.parse(JSON.stringify(rec.after));
      s = u.sim[rec.id] = { open: false, page: 0, ver: "ai", showEdits: true, edits: {}, base: {}, hist: [], running: false, done: false, saved: false };
    }
    return s;
  }
  function valueOf(rec, s, key) { return s.edits[key] != null ? s.edits[key] : String(rec.after[key] == null ? "" : rec.after[key]); }
  var GROUPS = [["update", "Update Existing Content", "upd", "Edits to pages that already exist."], ["create", "Create New Content", "cre", "New pages that fill content gaps."], ["counter", "Counter Narratives", "cnt", "Content that answers a negative or limiting narrative."]];
  function simPanel(u, rec, r) {
    var s = simOf(u, rec), keys = Object.keys(rec.after);
    var shared = r.recommendations.filter(function (x) { return x.pages.indexOf(rec.pages[s.page]) !== -1; }).length;
    var h = '<button type="button" class="pm-simh" aria-expanded="' + s.open + '"' + A("simtoggle", rec.id) + ">VIEW SIMULATED CHANGES" + ic("chev", 14) + "</button>";
    if (!s.open) return h;
    h += '<div class="pm-sim"><div class="pm-pagebar"><label for="pm-page-' + e(rec.id) + '">Page</label><select class="pm-select" id="pm-page-' + e(rec.id) + '"' + A("simpage", rec.id) + ">" +
      rec.pages.map(function (pg, k) { return '<option value="' + k + '"' + (k === s.page ? " selected" : "") + ">" + e(pg) + "</option>"; }).join("") + '</select><span class="pm-chip">' + plural(rec.pages.length, "page") + "</span></div>" +
      (shared > 1 ? '<div class="pm-shared">This page is shared across multiple actions — edits here will apply to all.</div>' : "") +
      '<div class="pm-verbar"><label for="pm-ver-' + e(rec.id) + '">Version</label><select class="pm-select" id="pm-ver-' + e(rec.id) + '"' + A("simver", rec.id) + '><option value="ai"' + (s.ver === "ai" ? " selected" : "") + '>AI Suggestion</option><option value="orig"' + (s.ver === "orig" ? " selected" : "") + ">Original</option></select>" +
      '<button type="button" class="pm-ghost"' + A("simundo", rec.id) + (s.hist.length ? "" : " disabled") + ">Undo</button>" +
      '<button type="button" class="pm-ghost"' + A("simshow", rec.id) + ' aria-pressed="' + s.showEdits + '">' + (s.showEdits ? "Hide edits" : "Show edits") + "</button>" +
      '<button type="button" class="pm-ghost"' + A("simreset", rec.id) + ">Reset</button><span class=\"pm-grow\"></span>" +
      '<button type="button" class="pm-ghost"' + A("simsave", rec.id) + ">Save</button>" +
      '<button type="button" class="pm-primary"' + A("simulate", rec.id) + (s.running ? " disabled" : "") + ">" + (s.running ? '<span class="pm-spin" aria-hidden="true"></span>Simulating' : "Simulate") + '<span class="pm-credits">0.2 credits</span></button></div>' +
      '<div class="pm-doc">' + keys.map(function (k) {
        var before = beforeOf(rec, k), val = valueOf(rec, s, k), body;
        if (s.ver === "orig") body = '<div class="fv">' + e(before || "(empty — new page)") + "</div>";
        else if (s.showEdits) body = '<div class="fv">' + diffHtml(before, val) + "</div>";
        else body = '<textarea aria-label="' + e((FIELD[k] || k) + " (" + rec.id + ")") + '"' + A("simedit", rec.id + ":" + k, ' data-input="1"') + ">" + e(val) + "</textarea>";
        return '<div class="fl">' + e(FIELD[k] || k) + "</div>" + body;
      }).join("") + "</div></div>";
    if (s.done) {
      h += '<div class="pm-lift" role="status"><b>Simulated result (illustrative, not a prediction)</b><div class="pm-chips"><span class="pm-chip">Appears in answers +' + rec.lift.appears + ' pts</span><span class="pm-chip">Cited +' + rec.lift.cited + ' pts</span><span class="pm-chip">Positive mentions +' + rec.lift.positive + ' pts</span><span class="pm-chip">Perception ' + sgn(rec.perception[0]) + " → " + sgn(rec.perception[1]) + "</span></div></div>";
    }
    return h;
  }
  function actionCard(u, rec, r) {
    var open = !!u.open[rec.id], sent = CX.state.sent[rec.id], canSend = CX.has("sendRec");
    var qw = rec.kind === "quickWin";
    var h = '<div class="pm-acard' + (open ? " is-open" : "") + '"><div class="pm-ahead"><span class="pm-radio' + (sent ? " on" : "") + '" aria-hidden="true"></span><div class="pm-amain">' +
      '<button type="button" class="pm-atitle"' + A("aopen", rec.id) + ' aria-expanded="' + open + '">' + e(rec.title) + "</button>" +
      '<div class="pm-abar"><span class="pm-badge ' + (qw ? "qw" : "") + '">' + ic(qw ? "bolt" : "target", 13) + (qw ? "Quick Win" : "Strategic") + "</span>" + metrics(rec.perception[0], rec.perception[1], rec.improvement) + "</div></div>" +
      '<button type="button" class="pm-iconbtn" aria-label="Copy link to action (decorative)"' + A("deco", "link" + rec.id, ' data-msg="Link copied (simulated)"') + ">" + ic("link") + "</button></div>";
    if (open) {
      var imp = rec.impactedPrompts.map(promptById).filter(Boolean);
      var neg = imp.filter(function (p) { return p.score != null && p.score < 0; }), rest = imp.filter(function (p) { return !(p.score != null && p.score < 0); });
      function prow(p) {
        var a = p.score == null ? 0 : p.score, b = Math.max(-100, Math.min(100, a + rec.improvement));
        return '<div class="pm-iprompt"><button type="button" class="q"' + A("prompt", p.id) + ">" + e(p.q) + "</button>" + metrics(a, b, rec.improvement) + "</div>";
      }
      h += '<div class="pm-abody"><div class="pm-lab">Pages</div><div class="pm-chips">' + rec.pages.map(function (pg) { return '<span class="pm-chip">' + ic("globe", 13) + e(pg) + "</span>"; }).join("") + "</div>" +
        '<div class="pm-lab">Why</div><p class="pm-why">' + e(rec.whyText) + '</p><div class="pm-sugg"><div class="pm-lab" style="margin-top:.75rem">Suggested approach</div><p>' + e(rec.suggestedApproach) + "</p></div>" +
        '<div class="pm-lab">Impacted prompts</div>' +
        (neg.length ? '<div class="pm-neginf">Negative Influence (' + neg.length + ")</div>" + neg.map(prow).join("") : "") +
        (rest.length ? '<div class="pm-neginf neu">Other prompts (' + rest.length + ")</div>" + rest.map(prow).join("") : "") +
        '<div class="pm-lab">Competitors</div><div class="pm-chips">' + rec.competitors.map(function (c) { return '<span class="pm-chip purple">' + e(c) + "</span>"; }).join("") + "</div></div>" +
        simPanel(u, rec, r) +
        (canSend ? '<div class="pm-cta">' + (sent ? '<span class="pm-draft">' + ic("check", 15) + 'Draft created - <button type="button"' + A("viewdraft", rec.id) + ">View in Contentful</button></span>" :
          '<button type="button" class="pm-primary"' + A("send", rec.id) + ">Send to Contentful</button>") +
        '<span class="pm-simnote">Simulated action — creates a draft in the mock Contentful space only.</span></div>' : '<div class="pm-cta"><span class="pm-simnote">Simulated, illustrative data. Recommended copy only; nothing is applied to a site.</span></div>');
    }
    return h + "</div>";
  }
  function viewActions(u, r) {
    var recs = r.recommendations, qw = recs.filter(function (x) { return x.kind === "quickWin"; }).length, st = recs.length - qw;
    var improved = recs.filter(function (x) { return x.improvement > 0; }).length;
    var avgB = Math.round(recs.reduce(function (a, x) { return a + x.perception[0]; }, 0) / recs.length), avgA = Math.round(recs.reduce(function (a, x) { return a + x.perception[1]; }, 0) / recs.length);
    var sentN = recs.filter(function (x) { return CX.state.sent[x.id]; }).length;
    var list = recs.filter(function (x) { return (u.actTab === "all" || (u.actTab === "qw" ? x.kind === "quickWin" : x.kind === "strategic")) && matchesFilter(u.actFilter, x.title + " " + x.pages.join(" ")); });
    list.sort(function (a, b) { return u.actSort === "effort" ? a.effort - b.effort : b.impact - a.impact || a.effort - b.effort; });
    var h = '<p class="pm-sub" style="margin-top:0">Prioritized actions to improve how AI perceives your brand, grounded in audit evidence. Sorted by simulated impact or effort.</p>' +
      '<div class="pm-eyelab">Overview</div><div class="pm-over"><span>' + r.prompts.length + " prompts run</span><span class=\"sep\"></span><span>" + improved + " improved</span>" + (CX.has("sendRec") ? "<span class=\"sep\"></span><span>" + sentN + "/" + recs.length + " sent to Contentful</span>" : "") + "<span class=\"sep\"></span>" + metrics(avgB, avgA, avgA - avgB) + "</div>" +
      '<div class="pm-tabs" role="tablist">' + [["all", "All"], ["qw", "Quick Wins (" + qw + ")"], ["st", "Strategic (" + st + ")"]].map(function (t) { return '<button type="button" role="tab" aria-selected="' + (u.actTab === t[0]) + '" class="pm-tab' + (u.actTab === t[0] ? " is-on" : "") + '"' + A("acttab", t[0]) + ">" + e(t[1]) + "</button>"; }).join("") + "</div>" +
      '<div class="pm-row"><label class="pm-search">' + ic("search", 15) + '<input type="search" aria-label="Filter actions" placeholder="Filter..." value="' + e(u.actFilter) + '"' + A("actfilter", "", ' data-input="1"') + "></label>" +
      '<label class="pm-row" style="gap:.375rem;font-size:.8125rem;white-space:nowrap">Sort by: <select class="pm-select" aria-label="Sort actions"' + A("actsort", "") + '><option value="impact"' + (u.actSort === "impact" ? " selected" : "") + '>Simulated Impact</option><option value="effort"' + (u.actSort === "effort" ? " selected" : "") + ">Effort</option></select></label></div>";
    GROUPS.forEach(function (g) {
      var items = list.filter(function (x) { return x.group === g[0]; });
      if (!items.length) return;
      h += '<h2 class="pm-grp ' + g[2] + '">' + g[1] + " <small>(" + items.length + ')</small> <span title="' + e(g[3]) + '">' + ic("info", 13) + "</span></h2>" + items.map(function (x) { return actionCard(u, x, r); }).join("");
    });
    if (!list.length) h += '<div class="pm-empty">No actions match.</div>';
    return '<div class="pm-page">' + h + "</div>";
  }

  // ── New report / steering dialog (simulated) ──
  function newDialog(u, r) {
    if (!u.newOpen) return "";
    var d = u.newDraft || (u.newDraft = { text: "", topics: {}, comps: {} });
    function cb(kind, name) { return '<label class="pm-cb"><input type="checkbox"' + (d[kind][name] ? " checked" : "") + A("newcb", kind + ":" + name) + "> " + e(name) + "</label>"; }
    return '<div class="pm-modal-bg"><div class="pm-modal" role="dialog" aria-modal="true" aria-labelledby="pm-new-t"><h2 id="pm-new-t">New report</h2>' +
      '<p class="pm-sub">Steer the next simulated run. Nothing is sent anywhere; the focus is applied to this preview.</p>' +
      '<label class="pm-lab" for="pm-new-text">Focus (optional)</label><textarea id="pm-new-text" rows="3" placeholder="e.g. Focus on a product line or audience"' + A("newtext", "", ' data-input="1"') + ">" + e(d.text) + "</textarea>" +
      '<div class="pm-lab">Topics</div><div class="pm-cbs">' + r.topicList.map(function (t) { return cb("topics", t.name); }).join("") + "</div>" +
      '<div class="pm-lab">Competitors</div><div class="pm-cbs">' + r.competitors.slice(0, 6).map(function (c) { return cb("comps", c); }).join("") + "</div>" +
      '<div class="pm-modal-f"><button type="button" class="pm-ghost"' + A("newclose", "") + '>Cancel</button><button type="button" class="pm-primary"' + A("newrun", "") + (u.newRunning ? " disabled" : "") + ">" + (u.newRunning ? '<span class="pm-spin" aria-hidden="true"></span>Running' : "Run report") + "</button></div></div></div>";
  }

  // ── render (idempotent; preserves scroll + focus) ──
  // Always-visible honesty label (and the template-defaults notice when no AI built the data).
  function simBanner(r) {
    return '<div class="pm-simbanner" role="note"><b>' + e(F.SIMULATED_LABEL) + "</b>" + (r.usingTemplate ? " · Template defaults — generated without AI." : "") + "</div>";
  }
  var lastKey = "";
  function render() {
    var r = rep();
    if (!r) { root.innerHTML = '<div class="pm-main" style="margin:.625rem"><div class="pm-page">Loading simulated report…</div></div>'; return; }
    var u = ui();
    if (u.route === "topic" && !topicById(u.topicId)) u.route = "topics";
    if (u.route === "prompt" && !promptById(u.promptId)) u.route = "topics";
    var key = u.route + ":" + (u.topicId || "") + ":" + (u.promptId || "") + ":" + u.tab;
    var sc = root.querySelector(".pm-scroll");
    if (sc && root.offsetParent !== null && key === lastKey) u.scroll[key] = sc.scrollTop;
    var ae = document.activeElement, fid = ae && root.contains(ae) ? ae.getAttribute("data-focus-id") : null, ss = null, se = null;
    if (fid && ae.selectionStart != null) { try { ss = ae.selectionStart; se = ae.selectionEnd; } catch (x) { ss = null; } }
    var body = { brand: viewBrand, strategic: viewStrategic, topics: viewTopics, topic: viewTopic, prompt: viewPrompt, sources: viewSources, actions: viewActions }[u.route](u, r);
    root.innerHTML = sidebar(u, r) + '<div class="pm-main">' + topbar(u, r) + '<div class="pm-scroll" tabindex="-1">' + simBanner(r) + body +
      '<button type="button" class="pm-primary pm-float"' + A("deco", "filter", ' data-msg="Report filters are decorative in this simulation"') + ">" + ic("filter", 14) + "Filter</button></div>" +
      '<div class="pm-foot">' + e(FOOT) + "</div>" + newDialog(u, r) + "</div>";
    sc = root.querySelector(".pm-scroll");
    sc.scrollTop = key === lastKey || u.scroll[key] ? (u.scroll[key] || 0) : 0;
    lastKey = key;
    if (fid) {
      var el = null, all = root.querySelectorAll("[data-focus-id]"), i;
      for (i = 0; i < all.length; i++) if (all[i].getAttribute("data-focus-id") === fid) { el = all[i]; break; }
      if (el && !el.disabled) { try { el.focus({ preventScroll: true }); if (ss != null && el.setSelectionRange) el.setSelectionRange(ss, se); } catch (x2) { /* ignore */ } }
    }
  }

  // ── events ──
  function go(route, extra) {
    var u = ui(); u.route = route; if (extra) Object.keys(extra).forEach(function (k) { u[k] = extra[k]; });
    delete u.scroll[route + ":" + (u.topicId || "") + ":" + (u.promptId || "") + ":" + u.tab];
    CX.refresh();
  }
  root.addEventListener("scroll", function (ev) {
    if (ev.target && ev.target.classList && ev.target.classList.contains("pm-scroll")) { var u = ui(); u.scroll[lastKey] = ev.target.scrollTop; }
  }, true);
  root.addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-act]"); if (!b || !root.contains(b) || b.disabled) return;
    var act = b.getAttribute("data-act"), id = b.getAttribute("data-id"), u = ui(), r = rep(), rec;
    if (b.tagName === "SELECT" || b.tagName === "INPUT" || b.tagName === "TEXTAREA" || b.tagName === "OPTION") return;
    switch (act) {
      case "nav": go(id, id === "topics" ? { tab: u.tab } : null); break;
      case "topic": go("topic", { topicId: id }); break;
      case "prompt": { var p = promptById(id); if (p) go("prompt", { promptId: id, topicId: p.topic }); break; }
      case "collapse": u.collapsed = !u.collapsed; CX.refresh(); break;
      case "newreport": u.newOpen = true; CX.refresh(); setTimeout(function () { var t = root.querySelector("#pm-new-text"); if (t) t.focus(); }, 0); break;
      case "newclose": u.newOpen = false; CX.refresh(); break;
      case "newrun": {
        var d = u.newDraft || { text: "", topics: {}, comps: {} };
        u.newRunning = true; CX.refresh();
        setTimeout(function () {
          u.newRunning = false; u.newOpen = false;
          u.steer = { text: d.text, topics: Object.keys(d.topics).filter(function (k) { return d.topics[k]; }), comps: Object.keys(d.comps).filter(function (k) { return d.comps[k]; }) };
          u.newDraft = null; u.route = "brand"; CX.refresh(); CX.toast("Report re-run with your steering (simulated)");
        }, 900);
        break;
      }
      case "srcscope": u.srcScope = id; CX.refresh(); break;
      case "srcdomain": u.srcDomain = u.srcDomain === id ? "" : id; CX.refresh(); break;
      case "consopen": u.consOpen = !u.consOpen; CX.refresh(); break;
      case "showall": u.showAll = !u.showAll; CX.refresh(); break;
      case "tab": u.tab = id; CX.refresh(); break;
      case "acttab": u.actTab = id; CX.refresh(); break;
      case "aopen": u.open[id] = !u.open[id]; CX.refresh(); break;
      case "simtoggle": simOf(u, CX.recById(id)).open = !simOf(u, CX.recById(id)).open; CX.refresh(); break;
      case "simshow": { var s1 = simOf(u, CX.recById(id)); s1.showEdits = !s1.showEdits; CX.refresh(); break; }
      case "simundo": { var s2 = simOf(u, CX.recById(id)); if (s2.hist.length) { s2.edits = s2.hist.pop(); s2.base = JSON.parse(JSON.stringify(s2.edits)); } CX.refresh(); break; }
      case "simreset": { rec = CX.recById(id); var s3 = simOf(u, rec); s3.hist.push(JSON.parse(JSON.stringify(s3.edits))); s3.edits = {}; s3.base = {}; rec.after = JSON.parse(JSON.stringify(orig[rec.id])); s3.done = false; CX.refresh(); CX.toast("Reset to the AI suggestion"); break; }
      case "simsave": { rec = CX.recById(id); var s4 = simOf(u, rec); Object.keys(s4.edits).forEach(function (k) { rec.after[k] = s4.edits[k]; }); s4.edits = {}; s4.base = {}; s4.hist = []; CX.refresh(); CX.toast("Saved (simulated) — will be used when you send to Contentful"); break; }
      case "simulate": {
        rec = CX.recById(id); var s5 = simOf(u, rec); if (s5.running) break;
        s5.running = true; s5.done = false; CX.refresh();
        setTimeout(function () { s5.running = false; s5.done = true; CX.refresh(); }, 1100);
        break;
      }
      case "send": {
        rec = CX.recById(id); var s6 = simOf(u, rec);
        Object.keys(s6.edits).forEach(function (k) { rec.after[k] = s6.edits[k]; }); s6.edits = {}; s6.base = {}; s6.hist = [];
        try { CX.actions.sendRec(rec.id, "Palmata"); } catch (err) { CX.fail(err); }
        break;
      }
      case "viewdraft": if (CX.state.sent[id]) CX.actions.focusEntry(CX.state.sent[id]); break;
      case "deco": CX.toast(b.getAttribute("data-msg") || "Decorative in this simulation"); break;
      default: break;
    }
  });
  root.addEventListener("change", function (ev) {
    var t = ev.target, act = t.getAttribute && t.getAttribute("data-act"); if (!act) return;
    var id = t.getAttribute("data-id"), u = ui(), v = t.value, s;
    switch (act) {
      case "newcb": { var kk = id.split(":"), dr = u.newDraft || (u.newDraft = { text: "", topics: {}, comps: {} }); dr[kk[0]][kk.slice(1).join(":")] = t.checked; break; }
      case "date": u.date = v; CX.refresh(); break;
      case "psort": u.pSort = v; CX.refresh(); break;
      case "srcsort": u.srcSort = v; CX.refresh(); break;
      case "srctype": u.srcType = v; CX.refresh(); break;
      case "actsort": u.actSort = v; CX.refresh(); break;
      case "simpage": simOf(u, CX.recById(id)).page = parseInt(v, 10) || 0; CX.refresh(); break;
      case "simver": simOf(u, CX.recById(id)).ver = v; CX.refresh(); break;
      case "simedit": { s = simOf(u, CX.recById(id.split(":")[0])); s.hist.push(s.base); s.base = JSON.parse(JSON.stringify(s.edits)); CX.refresh(); break; }
      default: break;
    }
  });
  root.addEventListener("input", function (ev) {
    var t = ev.target, act = t.getAttribute && t.getAttribute("data-act"); if (!act || !t.hasAttribute("data-input")) return;
    var u = ui(), id = t.getAttribute("data-id");
    if (act === "filter") u.filter = t.value;
    else if (act === "srcfilter") u.srcFilter = t.value;
    else if (act === "actfilter") u.actFilter = t.value;
    else if (act === "newtext") { (u.newDraft || (u.newDraft = { text: "", topics: {}, comps: {} })).text = t.value; return; }
    else if (act === "simedit") { var pr = id.split(":"), s = simOf(u, CX.recById(pr[0])); s.edits[pr.slice(1).join(":")] = t.value; s.done = false; return; }
    CX.refresh();
  });
  root.addEventListener("keydown", function (ev) { var u = ui(); if (ev.key === "Escape" && u.newOpen && !u.newRunning) { u.newOpen = false; CX.refresh(); } });
  if (window.ResizeObserver) {
    // Browsers drop scrollTop while a pane is display:none; restore when it reappears.
    new window.ResizeObserver(function () { var sc = root.querySelector(".pm-scroll"), u = ui(); if (sc && root.offsetParent !== null && u.scroll[lastKey] != null && Math.abs(sc.scrollTop - u.scroll[lastKey]) > 1) sc.scrollTop = u.scroll[lastKey]; }).observe(root);
  }

  CX.register("palmata", { label: "Palmata", order: 20, rootId: "palmata-root", layer: "aeo", render: render });
})();
