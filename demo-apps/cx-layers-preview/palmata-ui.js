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
