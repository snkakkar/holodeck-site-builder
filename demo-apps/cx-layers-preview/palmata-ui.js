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
      '<div class="pm-logo"><span class="pm-word">palmata</span><span class="pm-simtag">Simulated</span></div>' +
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
