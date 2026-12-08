// ════════════════════════════════════════════════════════════════
//  SLACK SKIN (SIMULATED)  — module "slack", root #slack-root (.sl-root)
//  A Slack-desktop look-alike with a "ContentfulBot" app that drives the
//  Contentful + Palmata loop through chat. No workspace, no model, no MCP
//  server: intents are scripted and call the same CX.actions the buttons use,
//  printing the tool calls behind them as Slack-style attachment blocks.
//  Slack agent panel.
//  Chat state persists in CX.state.ui.slack so shell re-renders keep it.
// ════════════════════════════════════════════════════════════════
(function () {
  "use strict";

  var CX = window.CX;
  var esc = CX.esc;
  var root = document.getElementById("slack-root");
  if (!root) return;

  // Bot, channel, suggested prompts, translate target and the "new item" defaults come from the
  // content layer data (CX.layers.content.data). These are the neutral fallbacks; the Western
  // sample (standalone demo) supplies its own via contentful layer data.
  var DEFAULT_PROMPTS = ["Add a new product to the homepage collection as a draft", "What are the top AEO recommendations?", "Send rec 1 to Contentful and schedule it", "Run the release now", "Translate the hero to Spanish", "What's pending review?"];
  function cfg() {
    var d = (CX.layers && CX.layers.content && CX.layers.content.data) || {}, sl = d.slack || {}, ni = d.newItem || {}, lc = d.locale || {};
    return {
      bot: sl.botName || "ContentfulBot", channel: sl.channel || "cx-content-ops",
      prompts: Array.isArray(sl.suggestedPrompts) && sl.suggestedPrompts.length ? sl.suggestedPrompts : null,
      item: { name: ni.name || "New arrival", copy: ni.marketingCopy || "Just in: a new addition to the range.", badge: ni.badge || "New" },
      loc: { id: lc.id || "es", label: lc.label || "Spanish" }
    };
  }
  function mentionRe(f) { return new RegExp("@" + cfg().bot.replace(/[^A-Za-z0-9]/g, "\\s*") , f); }
  // Short language name for chat text ("Español" -> keep as given).
  function locName() { return cfg().loc.label; }

  // ── icons (inline SVG, 24px grid) ──
  var ICONS = {
    home: "M3 11l9-8 9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z",
    dm: "M21 11.5a8.4 8.4 0 0 1-12.2 7.5L3 21l2-5.6A8.4 8.4 0 1 1 21 11.5z",
    bell: "M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0",
    files: "M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5",
    apps: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM17 14v6M14 17h6",
    search: "M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.3-4.3",
    back: "M19 12H5M12 19l-7-7 7-7",
    fwd: "M5 12h14M12 5l7 7-7 7",
    history: "M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2",
    star: "M12 3l2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.2l-5.5 3 1-6.2L3 9.6l6.2-.9z",
    compose: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z",
    gear: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 0 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 0 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 0 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 0 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
    chev: "M6 9l6 6 6-6",
    headphones: "M3 14v-2a9 9 0 0 1 18 0v2M3 14a2 2 0 0 1 2-2h1v6H5a2 2 0 0 1-2-2zM21 14a2 2 0 0 0-2-2h-1v6h1a2 2 0 0 0 2-2z",
    threads: "M4 5h16v11H9l-5 4zM8 9h8M8 12h5",
    send: "M22 2L11 13M22 2l-7 20-4-9-9-4z",
    dir: "M4 4h16v16H4zM4 9h16M9 9v11",
    task: "M5 13l4 4L19 7",
    channels: "M9 3L7 21M17 3l-2 18M4 9h17M3 15h17",
    plus: "M12 5v14M5 12h14",
    forward: "M15 4l6 6-6 6M21 10H9a6 6 0 0 0-6 6v4",
    bookmark: "M6 3h12v18l-6-4-6 4z",
    reply: "M21 15a2 2 0 0 1-2 2H8l-5 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z",
    emoji: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM8 14a5 5 0 0 0 8 0M9 9.5h.01M15 9.5h.01",
    video: "M3 7h11a2 2 0 0 1 2 2v6a2 2 0 0 1-2 2H3zM16 11l5-3v8l-5-3",
    mic: "M12 3a3 3 0 0 0-3 3v6a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM5 11a7 7 0 0 0 14 0M12 18v3",
    slash: "M4 4h16v16H4zM15 8l-6 8",
    at: "M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM16 8v5a3 3 0 0 0 6 0v-1a10 10 0 1 0-4 8",
    link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
    ol: "M10 6h11M10 12h11M10 18h11M4 6h1v4M4 10h2M4 14h2l-2 3h2",
    ul: "M9 6h12M9 12h12M9 18h12M4 6h.01M4 12h.01M4 18h.01",
    bq: "M4 5v14M9 8h11M9 12h11M9 16h7",
    code: "M16 18l6-6-6-6M8 6l-6 6 6 6",
    codeblock: "M4 4h16v16H4zM9 10l-2 2 2 2M15 10l2 2-2 2",
    canvas: "M4 4h16v16H4zM8 9h8M8 13h5",
    trash: "M3 6h18M8 6V4h8v2M6 6l1 15h10l1-15",
    close: "M6 6l12 12M18 6L6 18",
    moon: "M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z",
    help: "M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.4-1 .9-1 1.7M12 17h.01",
    external: "M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5",
    more: '<circle cx="12" cy="5" r="1.7"/><circle cx="12" cy="12" r="1.7"/><circle cx="12" cy="19" r="1.7"/>',
  };
  function ic(name, size) {
    var d = ICONS[name] || "", raw = d.charAt(0) === "<";
    return '<svg class="sl-i' + (raw ? " is-fill" : "") + '" viewBox="0 0 24 24" aria-hidden="true"' + (size ? ' style="width:' + size + "px;height:" + size + 'px"' : "") + ">" + (raw ? d : '<path d="' + d + '"/>') + "</svg>";
  }

  // ── people (fictional) ──
  var PEOPLE = {
    jr: { name: "Jordan Reyes", ini: "JR", c: 1 },
    pri: { name: "Priya Nair", ini: "PN", c: 2 },
    marco: { name: "Marco Bellini", ini: "MB", c: 3 },
    tessa: { name: "Tessa Okafor", ini: "TO", c: 4 },
    dana: { name: "Dana Whitlock", ini: "DW", c: 5 },
    bot: { name: cfg().bot, ini: cfg().bot.charAt(0).toUpperCase(), c: "bot", app: true },
  };
  function avatar(who, extra) {
    PEOPLE.bot.name = cfg().bot; PEOPLE.bot.ini = cfg().bot.charAt(0).toUpperCase();
    var p = PEOPLE[who] || PEOPLE.jr;
    return '<span class="sl-av sl-av-' + p.c + (extra ? " " + extra : "") + '" aria-hidden="true">' + esc(p.ini) + "</span>";
  }

  // ── state ──
  function ui() {
    var u = CX.state.ui;
    if (!u.slack) {
      var d = new Date(), y = new Date(d.getTime() - 864e5);
      function at(base, h, m) { var x = new Date(base.getTime()); x.setHours(h, m, 0, 0); return x.getTime(); }
      u.slack = {
        seq: 100, busy: false, thread: null, draft: "", tdraft: "", stick: true, stickT: true,
        msgs: [
          { id: "m1", who: "pri", type: "join", ts: at(y, 13, 11), text: "joined #" + cfg().channel + ". Also, Marco Bellini and Tessa Okafor joined." },
          { id: "m2", who: "pri", type: "deleted", ts: at(d, 9, 5), reacts: [] },
        ],
        replies: [
          { id: "r-a", parent: "m2", who: "bot", ts: at(d, 9, 6), text: CX.has && CX.has("palmata") ? "Weekly AEO snapshot refreshed in Palmata (simulated data)." : "Weekly content digest ready for review." },
          { id: "r-b", parent: "m2", who: "dana", ts: at(d, 9, 9), text: "Thanks, I'll pick up the quick wins this afternoon." },
        ],
      };
    }
    return u.slack;
  }
  function nid() { var s = ui(); return "s" + (++s.seq); }
  function find(id) {
    var s = ui(), i;
    for (i = 0; i < s.msgs.length; i++) if (s.msgs[i].id === id) return s.msgs[i];
    for (i = 0; i < s.replies.length; i++) if (s.replies[i].id === id) return s.replies[i];
    return null;
  }
  function repliesOf(id) { return ui().replies.filter(function (r) { return r.parent === id; }); }
  function clock(ts) { return new Date(ts).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }); }
  function dayLabel(ts) {
    var d = new Date(ts), n = new Date();
    if (d.toDateString() === n.toDateString()) return "Today";
    if (d.toDateString() === new Date(n.getTime() - 864e5).toDateString()) return "Yesterday";
    return d.toLocaleDateString([], { weekday: "long", month: "long", day: "numeric" });
  }

  // ── text formatting (escape first, then light Slack markup) ──
  function fmt(s) {
    return esc(s)
      .replace(/`([^`\n]+)`/g, "<code>$1</code>")
      .replace(/\*([^*\n]+)\*/g, "<b>$1</b>")
      .replace(/@([A-Za-z][A-Za-z0-9_]*)/g, '<span class="sl-mention">@$1</span>');
  }

  // ── builders ──
  function reactHtml(m) {
    if (!m.reacts || !m.reacts.length) return "";
    return '<div class="sl-reacts">' + m.reacts.map(function (r) {
      return '<button type="button" class="sl-react' + (r.mine ? " is-mine" : "") + '" data-act="react" data-mid="' + esc(m.id) + '" data-em="' + esc(r.em) + '" aria-pressed="' + (r.mine ? "true" : "false") + '" aria-label="' + esc(r.em + " reaction, " + r.n + (r.mine ? ", you reacted" : "")) + '"><span class="sl-em">' + esc(r.em) + "</span>" + r.n + "</button>";
    }).join("") + "</div>";
  }
  function summaryHtml(m) {
    var rs = repliesOf(m.id);
    if (!rs.length) return "";
    var seen = {}, avs = "";
    rs.forEach(function (r) { if (!seen[r.who]) { seen[r.who] = 1; avs += avatar(r.who); } });
    var last = rs[rs.length - 1];
    var when = dayLabel(last.ts) === "Today" ? "today at " + clock(last.ts) : dayLabel(last.ts) + " at " + clock(last.ts);
    return '<button type="button" class="sl-tsum" data-act="thread" data-mid="' + esc(m.id) + '" aria-label="Open thread, ' + rs.length + " repl" + (rs.length === 1 ? "y" : "ies") + '">' +
      avs + "<b>" + rs.length + " repl" + (rs.length === 1 ? "y" : "ies") + "</b><span>Last reply " + esc(when) + "</span></button>";
  }
  function typingHtml(m) {
    if (!m.typing) return "";
    return '<div class="sl-typing" role="status">' + avatar("bot") + "<span><i></i><i></i><i></i>Typing…</span></div>";
  }
  function toolsHtml(tools) {
    return '<div class="sl-tools">' + tools.map(function (t) {
      var pal = t.name.indexOf("palmata") === 0;
      return '<div class="sl-tool' + (pal ? " is-pal" : "") + '"><div class="sl-tool-h"><code>' + esc(t.name) + '</code><span class="sl-tag">' + (pal ? "Palmata MCP · simulated" : "Contentful MCP · mock") + "</span></div>" +
        "<pre>" + esc(t.args || "{}") + "</pre>" +
        (t.err ? '<div class="sl-res" style="color:var(--sl-badge)">Error: ' + esc(t.err) + "</div>" : (t.res ? '<div class="sl-res">✓ ' + esc(t.res) + "</div>" : "")) + "</div>";
    }).join("") + "</div>";
  }
  function barHtml(m, top) {
    function b(label, icon, act, em, glyph) {
      return '<button type="button" aria-label="' + esc(label) + '" data-act="' + act + '" data-mid="' + esc(m.id) + '"' + (em ? ' data-em="' + em + '"' : "") + (act === "sim" ? ' data-what="' + esc(label) + '"' : "") + ">" + (glyph || ic(icon, 16)) + "</button>";
    }
    return '<div class="sl-bar" role="toolbar" aria-label="Message actions">' +
      '<button type="button" class="sl-chk" aria-label="Mark complete" data-act="react" data-mid="' + esc(m.id) + '" data-em="✅">✓</button>' +
      b("Add reaction: quote", "", "react", "❝", "❝") + b("Add reaction: raised hands", "", "react", "🙌", "🙌") + b("Add reaction", "emoji", "sim") +
      (top ? b("Reply in thread", "reply", "thread") : "") + b("Forward message", "forward", "sim") + b("Save for later", "bookmark", "sim") + b("More actions", "more", "sim") + "</div>";
  }
  function planHtml(m) {
    return '<div class="sl-plan"><ol style="margin:0;padding-left:18px">' + m.plan.map(function (p) { return "<li>" + fmt(p) + "</li>"; }).join("") + "</ol></div>";
  }
  function chipsHtml(m) {
    if (!m.chips || !m.chips.length) return "";
    return '<div class="sl-chips">' + m.chips.map(function (c) {
      return '<button type="button" class="sl-linkchip" data-act="open" data-entry="' + esc(c.entry || "") + '" data-to="' + esc(c.to || "contentful") + '">' + esc(c.label) + " " + ic("external", 14) + "</button>";
    }).join("") + "</div>";
  }
  function cardHtml(m) {
    var c = m.card;
    if (!c) return "";
    return '<div class="sl-card" role="group" aria-label="' + esc(c.title) + '"><div class="sl-card-h">' + ic("task", 16) + "<b>" + esc(c.title) + "</b></div>" +
      '<dl class="sl-card-rows">' + c.rows.map(function (r) { return "<dt>" + esc(r[0]) + "</dt><dd>" + esc(r[1]) + "</dd>"; }).join("") + "</dl>" +
      (c.note ? '<div class="sl-card-note">' + esc(c.note) + "</div>" : "") + "</div>";
  }
  function msgHtml(m, inThread) {
    var top = !inThread || m.parent == null ? !m.parent : false;
    var p = PEOPLE[m.who] || PEOPLE.jr;
    if (m.type === "deleted") {
      return '<div class="sl-msg" data-mid="' + esc(m.id) + '"><span class="sl-av" style="background:var(--sl-chip-bg);color:var(--sl-text-dim)" aria-hidden="true">' + ic("trash", 18) + '</span><div class="sl-body"><div class="sl-text" style="color:var(--sl-text-dim)">This message was deleted.</div>' +
        (inThread ? "" : summaryHtml(m) + typingHtml(m)) + "</div></div>";
    }
    var body;
    if (m.type === "join") body = '<div class="sl-text is-join">' + fmt(m.text) + "</div>";
    else body = (m.text ? '<div class="sl-text">' + fmt(m.text) + "</div>" : "") + (m.plan ? planHtml(m) : "") + (m.tools ? toolsHtml(m.tools) : "") + cardHtml(m) + chipsHtml(m);
    return '<div class="sl-msg" data-mid="' + esc(m.id) + '">' + avatar(m.who) +
      '<div class="sl-body"><div class="sl-mhead"><b>' + esc(p.name) + "</b>" + (p.app ? '<span class="sl-app">APP</span>' : "") + "<time>" + esc(clock(m.ts)) + "</time></div>" +
      body + reactHtml(m) + (inThread ? "" : summaryHtml(m) + typingHtml(m)) + "</div>" +
      (m.type === "join" ? "" : barHtml(m, top && !inThread)) + "</div>";
  }

  function composerHtml(fid, placeholder, draft) {
    function tb(label, icon, cls, glyph) { return '<button type="button" class="sl-ib ' + (cls || "") + '" data-act="sim" data-what="' + esc(label) + '" aria-label="' + esc(label) + '">' + (glyph || ic(icon, 16)) + "</button>"; }
    return '<form class="sl-comp" data-form="' + fid + '"><div class="sl-tool-row">' +
      tb("Bold", "", "is-b", "B") + tb("Italic", "", "is-i", "I") + tb("Underline", "", "is-u", "U") + tb("Strikethrough", "", "is-s", "S") + '<span class="sl-ib-sep"></span>' +
      tb("Link", "link") + tb("Numbered list", "ol") + tb("Bulleted list", "ul") + '<span class="sl-ib-sep"></span>' + tb("Quote", "bq") + tb("Code", "code") + tb("Code block", "codeblock") + "</div>" +
      '<textarea rows="1" data-focus-id="' + fid + '" aria-label="' + esc(placeholder) + '" placeholder="' + esc(placeholder) + '">' + esc(draft) + "</textarea>" +
      '<div class="sl-foot-row">' + tb("Attach", "plus") + tb("Formatting", "", "", "Aa") + tb("Emoji", "emoji") +
      '<button type="button" class="sl-ib" data-act="at" data-form="' + fid + '" aria-label="Mention ' + esc(cfg().bot) + '">' + ic("at", 16) + "</button>" +
      '<span class="sl-ib-sep"></span>' + tb("Video clip", "video") + tb("Audio clip", "mic") + '<span class="sl-ib-sep"></span>' + tb("Shortcuts", "slash") +
      '<span class="sl-fill"></span><button type="submit" class="sl-send' + (draft.trim() ? " is-ready" : "") + '" aria-label="Send message">' + ic("send", 16) + "</button></div></form>";
  }

  function suggestions(rep) {
    var c = cfg(), s = (c.prompts || DEFAULT_PROMPTS).slice();
    if (!c.prompts) s[4] = "Translate the hero to " + c.loc.label;
    if (rep) {
      var cr = rep.recommendations.filter(function (r) { return r.newEntry; })[0];
      s.push("Draft a new page from rec " + (cr ? cr.id.replace(/\D/g, "") : "7"));
      s.push("Create a plan first, then send rec 2 and schedule it");
    } else s = s.filter(function (q) { return !isRecIntent(q); });   // no AEO report: hide rec prompts
    return s.slice(0, 8);
  }

  function sidebarHtml(brand) {
    function ch(name, on, bold) { return '<button type="button" class="sl-sb-row' + (on ? " is-on" : "") + (bold ? " is-bold" : "") + '" data-act="sim" data-what="Channel #' + esc(name) + '"' + (on ? ' aria-current="page"' : "") + '><span class="sl-hash">#</span><span class="sl-t">' + esc(name) + "</span></button>"; }
    function dm(who, note) { var p = PEOPLE[who]; return '<button type="button" class="sl-sb-row" data-act="sim" data-what="Direct message"><span class="sl-mini-av sl-av-' + p.c + '" aria-hidden="true">' + esc(p.ini.charAt(0)) + '</span><span class="sl-t">' + esc(p.name) + "</span>" + (note ? '<span class="sl-you">' + esc(note) + "</span>" : "") + "</button>"; }
    function row(icon, label) { return '<button type="button" class="sl-sb-row" data-act="sim" data-what="' + esc(label) + '">' + ic(icon, 16) + '<span class="sl-t">' + esc(label) + "</span></button>"; }
    function sec(label) { return '<div class="sl-sb-sec">' + ic("chev", 14) + "<span>" + esc(label) + "</span></div>"; }
    return '<aside class="sl-sidebar" aria-label="Sidebar"><div class="sl-sb-head"><button type="button" class="sl-sb-ws" data-act="sim" data-what="Workspace menu" aria-label="Workspace menu"><span>' + esc(brand) + " Dev</span>" + ic("chev", 14) + "</button>" +
      '<button type="button" class="sl-sb-ic" data-act="sim" data-what="Workspace settings" aria-label="Workspace settings">' + ic("gear", 16) + '</button><button type="button" class="sl-sb-ic" data-act="sim" data-what="New message" aria-label="New message">' + ic("compose", 16) + "</button></div>" +
      '<button type="button" class="sl-find" data-act="sim" data-what="Find a conversation">' + ic("search", 14) + "Find a conversation…</button>" +
      '<div class="sl-sb-scroll">' + row("threads", "Threads") + row("headphones", "Huddles") + row("send", "Drafts & sent") + row("dir", "Directories") + row("task", "2 tasks left") +
      '<div class="sl-sb-sep"></div>' + sec("Starred") + '<div class="sl-sb-hint">Drag and drop important stuff here</div>' +
      sec("Channels") + ch("all-contentbot-dev") + ch("campaigns") + ch(cfg().channel, true) + ch("merch-launches") + ch("new-channel") + ch("seo-watch", false, true) +
      '<button type="button" class="sl-sb-row" data-act="sim" data-what="Add channels"><span class="sl-hash">+</span><span class="sl-t">Add channels</span></button>' +
      sec("Direct messages") + dm("marco", "invited you") + dm("tessa") + dm("dana") + dm("pri") + dm("jr", "you") +
      '<button type="button" class="sl-sb-row is-bold" data-act="sim" data-what="Invite people"><span class="sl-hash">+</span><span class="sl-t">Invite people</span></button>' +
      sec("Agents & apps") + '<button type="button" class="sl-sb-row" data-act="sim" data-what="' + esc(cfg().bot) + ' app"><span class="sl-mini-av sl-av-bot" aria-hidden="true">' + esc(cfg().bot.charAt(0).toUpperCase()) + '</span><span class="sl-t">' + esc(cfg().bot) + "</span></button>" +
      "</div></aside>";
  }

  function render() {
    var s = ui(), rep = CX.report();
    var brand = (rep && rep.brand) || CX.state.brandName || "Storefront";

    // snapshot focus + scroll so a re-render never loses what the user is doing
    var a = document.activeElement, focusId = null, selS = 0, selE = 0;
    if (a && root.contains(a) && a.getAttribute) { focusId = a.getAttribute("data-focus-id"); try { selS = a.selectionStart; selE = a.selectionEnd; } catch (e) { /* not a text field */ } }
    var mainEl = root.querySelector(".sl-msgs"), thEl = root.querySelector(".sl-th-body");
    var mTop = mainEl ? mainEl.scrollTop : 0, tTop = thEl ? thEl.scrollTop : 0;
    var hidden = root.offsetParent === null;

    var out = "", lastDay = "";
    s.msgs.forEach(function (m) {
      var d = dayLabel(m.ts);
      if (d !== lastDay) { lastDay = d; out += '<div class="sl-day"><span>' + esc(d) + "</span></div>"; }
      out += msgHtml(m, false);
    });

    var thread = s.thread ? find(s.thread) : null, th = "";
    if (thread) {
      var rs = repliesOf(thread.id);
      th = '<aside class="sl-thread" aria-label="Thread"><div class="sl-th-head"><b>Thread</b><small>#' + esc(cfg().channel) + '</small><span class="sl-fill"></span><button type="button" class="sl-hbtn" data-act="close-thread" aria-label="Close thread">' + ic("close", 18) + "</button></div>" +
        '<div class="sl-th-body">' + msgHtml(thread, true) + '<div class="sl-th-div">' + rs.length + " repl" + (rs.length === 1 ? "y" : "ies") + "</div>" +
        rs.map(function (r) { return msgHtml(r, true); }).join("") + typingHtml(thread) + "</div>" +
        composerHtml("thread", "Reply…", s.tdraft) + "</aside>";
    }

    root.innerHTML =
      '<div class="sl-titlebar"><span class="sl-lights" aria-hidden="true"><i></i><i></i><i></i></span>' +
      '<button type="button" class="sl-tb-btn" data-act="sim" data-what="Back" aria-label="Back">' + ic("back", 16) + '</button><button type="button" class="sl-tb-btn" data-act="sim" data-what="Forward" aria-label="Forward">' + ic("fwd", 16) + '</button><button type="button" class="sl-tb-btn" data-act="sim" data-what="History" aria-label="History">' + ic("history", 16) + "</button>" +
      '<button type="button" class="sl-search" data-act="sim" data-what="Search" aria-label="Search workspace">' + ic("search", 14) + "Search " + esc(brand) + " Dev</button>" +
      '<span class="sl-tb-spacer"><button type="button" class="sl-tb-btn" data-act="sim" data-what="Help" aria-label="Help">' + ic("help", 16) + "</button></span></div>" +
      '<div class="sl-window">' +
      '<nav class="sl-navrail" aria-label="Workspace and sections"><span class="sl-ws is-on" role="img" aria-label="' + esc(brand) + ' Dev workspace, 3 unread" title="' + esc(brand) + ' Dev (3 unread)">' + esc(String(brand || "C").charAt(0).toUpperCase()) + '<span class="sl-dot" aria-hidden="true">3</span></span>' +
      [["home", "Home", 1], ["dm", "DMs"], ["bell", "Activity"], ["files", "Files"], ["apps", "Agents & tools"]].map(function (n) {
        return '<button type="button" class="sl-nav-i' + (n[2] ? " is-on" : "") + '" data-act="sim" data-what="' + esc(n[1]) + '"><span class="sl-ico">' + ic(n[0], 18) + "</span>" + esc(n[1]) + "</button>";
      }).join("") + '<span class="sl-fill"></span>' +
      '<button type="button" class="sl-roundbtn" data-act="sim" data-what="Create" aria-label="Create">' + ic("plus", 16) + '</button><button type="button" class="sl-roundbtn" data-act="sim" data-what="Do not disturb" aria-label="Pause notifications">' + ic("moon", 16) + "</button>" + avatar("jr") + "</nav>" +
      sidebarHtml(brand) +
      '<section class="sl-main" aria-label="#' + esc(cfg().channel) + '"><div class="sl-chead"><button type="button" class="sl-star" data-act="sim" data-what="Star channel" aria-label="Star channel">' + ic("star", 18) + '</button><h2 class="sl-cname" style=margin:0"># ' + esc(cfg().channel) + "</h2><span class=\"sl-fill\"></span>" +
      '<span class="sl-members" aria-label="4 members">' + avatar("jr") + avatar("pri") + avatar("marco") + "4</span>" +
      '<button type="button" class="sl-hbtn is-bordered" data-act="sim" data-what="Huddle">' + ic("headphones", 16) + 'Huddle</button><button type="button" class="sl-hbtn" data-act="sim" data-what="Notifications" aria-label="Notifications">' + ic("bell", 18) + '</button><button type="button" class="sl-hbtn" data-act="sim" data-what="Search channel" aria-label="Search channel">' + ic("search", 18) + '</button><button type="button" class="sl-hbtn" data-act="sim" data-what="Channel menu" aria-label="Channel menu">' + ic("more", 18) + "</button></div>" +
      '<div class="sl-sim" role="note">Simulated Slack - no workspace is connected; Contentful MCP + Palmata MCP tool calls are mocked</div>' +
      '<div class="sl-ctabs"><span class="sl-ctab is-on">' + ic("dm", 14) + 'Messages</span><button type="button" class="sl-ctab" data-act="sim" data-what="Canvas">' + ic("canvas", 14) + 'Add canvas</button><button type="button" class="sl-ctab" data-act="sim" data-what="Add tab" aria-label="Add tab">' + ic("plus", 14) + "</button></div>" +
      '<div class="sl-msgs" role="log" aria-live="polite">' + out + "</div>" +
      '<div class="sl-sugs" role="group" aria-label="Suggested prompts">' + suggestions(rep).map(function (q) { return '<button type="button" class="sl-sug" data-act="suggest" data-q="' + esc(q) + '">' + esc(q) + "</button>"; }).join("") + "</div>" +
      composerHtml("main", "Message #" + cfg().channel, s.draft) + "</section>" + th + "</div>";

    // restore scroll
    var m2 = root.querySelector(".sl-msgs"), t2 = root.querySelector(".sl-th-body");
    if (m2) m2.scrollTop = s.stick ? m2.scrollHeight : mTop;
    if (t2) t2.scrollTop = s.stickT ? t2.scrollHeight : tTop;
    if (hidden) s.needsBottom = true;
    s.stick = false; s.stickT = false;
    // restore focus + caret
    if (focusId) {
      var f = root.querySelector('[data-focus-id="' + focusId + '"]');
      if (f) { f.focus(); try { f.setSelectionRange(selS, selE); } catch (e2) { /* ignore */ } }
    }
  }

  // ── intent logic ──
  function groupOf(r) { return r.newEntry ? "create" : (r.kind === "counter" || r.counter ? "counter" : "update"); }
  var GROUP_LABEL = { update: "Update existing content", create: "Create new content", counter: "Counter-narrative / defend" };
  function recNum(id) { return id.replace(/\D/g, ""); }
  function fmtRec(r) { return "• rec " + recNum(r.id) + " — " + r.title + " (impact " + r.impact + ", effort " + r.effort + ")"; }

  // "Create a new item and put it in the homepage collection as a draft."
  function itemSpec(text) {
    var raw = String(text).replace(mentionRe("ig"), " "), nm = null, mm;
    if ((mm = raw.match(/["\u201c]([^"\u201d]{2,60})["\u201d]/))) nm = mm[1];
    else if ((mm = raw.match(/\b(?:called|named|titled)\s+(.+?)(?:\s+(?:and|to|in|on|as|with|for|at)\b|[.,!?;]|$)/i))) nm = mm[1];
    var sku = (raw.match(/\bsku\s*[:#]?\s*([A-Za-z0-9-]{3,24})/i) || [])[1];
    return { name: (nm || cfg().item.name).replace(/\s+/g, " ").trim().slice(0, 60), sku: sku || "", position: /\b(end|bottom|last)\b/i.test(raw) ? "end" : "start" };
  }

  // Pure intent classifier (also exported as HOLO_CX_SLACK.matchIntent so the generators can
  // vet suggested prompts). Returns newItem | translate | send | recommend | run | pending | unknown.
  function classify(text) {
    var t = String(text || "").toLowerCase().replace(mentionRe("ig"), " ");
    var isTranslate = /translat|spanish|\bes\b/.test(t);
    var isSend = /\b(send|schedule|draft|push|create|write)\b/.test(t);
    var m = t.match(/\b(?:rec(?:ommendation)?s?\s*#?\s*|#|r)(\d{1,2})\b/) || (isSend ? t.match(/\b(\d{1,2})(?:st|nd|rd|th)?\b/) : null);
    var recId = m ? "r" + parseInt(m[1], 10) : null, kind = "unknown";
    if (!recId && /\b(new|add|create|make|draft)\b/.test(t) && /\b(menu|product|item|dish|sku)\b/.test(t) && !isTranslate) kind = "newItem";
    else if (isTranslate) kind = "translate";
    else if (isSend && !(recId === null && /release now|run the release/.test(t))) kind = "send";
    else if (/recommend|aeo|quick win|\btop\b|what should/.test(t)) kind = "recommend";
    else if (/\b(run|publish|go live)\b|release now/.test(t)) kind = "run";
    else if (/pending|review|waiting|status/.test(t)) kind = "pending";
    return { kind: kind, t: t, recId: recId, isTranslate: isTranslate, isSend: isSend };
  }
  // Intents that need the AEO report (rec N, top recommendations, plans built from recs).
  function isRecIntent(text) {
    var c = classify(text);
    return c.kind === "send" || c.kind === "recommend";
  }

  function buildJob(text, rep) {
    var cl = classify(text), t = cl.t, recId = cl.recId, isTranslate = cl.isTranslate, isSend = cl.isSend;
    var wantPlan = /\bplan\b/.test(t);
    var recs = rep ? rep.recommendations : [];
    var job, L10 = cfg().loc;
    if ((cl.kind === "send" || cl.kind === "recommend") && !rep) return { say: "No AEO report in this build, so I can't work from recommendations. I can still create a draft item, translate, show what's pending review or run the release." };

    if (cl.kind === "newItem") {
      var sp = itemSpec(text), consult = !!rep && /palmata|aeo|report|insight/.test(t);
      var iplan = ["Create a new `ProductRef` draft: " + sp.name, "Add it to the homepage collection (" + (sp.position === "end" ? "last" : "first") + "), as a draft"];
      var isteps = [];
      if (consult) {
        iplan.unshift("Check the Palmata report for context");
        isteps.push({ name: "palmata.getReport", args: "{ view: \"summary\" }", run: function () { return rep.recommendations.length + " recommendations on file (simulated)"; } });
      }
      isteps.push({ name: "contentful.createDraftProduct", args: '{ name: "' + sp.name + '", collectionId: "collection", position: "' + sp.position + '"' + (sp.sku ? ', sku: "' + sp.sku + '"' : "") + ", status: \"draft\" }", run: function (c) {
        var r = CX.actions.createDraftProduct({ name: sp.name, marketingCopy: cfg().item.copy, badge: cfg().item.badge, sku: sp.sku || undefined, collectionId: "collection", position: sp.position }, cfg().bot);
        c.prod = r.product; c.coll = r.collection;
        return "draft saved: " + CX.store.titleOf(r.product) + ", added to " + CX.store.titleOf(r.collection);
      } });
      job = { plan: iplan, steps: isteps, finish: function (c) {
        var L = window.HOLO_CONTENT_MOCK.STATUS_LABEL, ct = CX.store.titleOf(c.coll), ptitle = CX.store.titleOf(c.prod);
        return {
          text: "Done. I created *" + ptitle + "* as an unpublished draft and added it " + (sp.position === "end" ? "to the end of" : "to the top of") + " the homepage collection (" + ct + "). Nothing is live on the storefront until it is approved and published.",
          card: { title: "Draft created", rows: [["Item", ptitle], ["Status", L[c.prod.status] || "Draft"], ["Collection", ct + " (draft)"], ["Position", sp.position === "end" ? "Last" : "First"], ["SKU", sp.sku || "Not bound yet"], ["On storefront", "Not live"]], note: "Created as " + cfg().bot + " using your permissions. Review, then publish from Contentful." },
          chips: [{ label: "Open draft in Contentful", entry: c.prod.id }]
        };
      } };
    } else if (cl.kind === "translate") {
      job = { plan: ["Read the hero entry from Contentful", "Translate its localized fields to " + L10.label + " (" + L10.id + ") as a draft"], steps: [
        { name: "contentful.translate", args: '{ entry: "hero", locale: "' + L10.id + '" }', run: function (c) {
          return CX.actions.translate("hero", L10.id, cfg().bot).then(function (res) { c.changed = res.changed || []; return c.changed.length ? c.changed.length + " field(s) translated: " + c.changed.join(", ") : "already has " + L10.label + " values"; });
        } }],
        finish: function (c) {
          return { text: c.changed.length ? "Translated the hero (" + c.changed.join(", ") + ") to " + L10.label + " as a draft. Promo and nav still fall back to en-US. Switch the locale to `" + L10.id + "` to see it." : "The hero already has " + L10.label + " values.", chips: [{ label: "Open in Contentful", entry: "hero" }] };
        } };
    } else if (cl.kind === "send") {
      var id = recId || "r1", rec = CX.recById(id);
      if (!rec) return { say: "I couldn't find recommendation " + (recId ? recNum(recId) : "") + ". Available: " + recs.map(function (r) { return recNum(r.id); }).join(", ") + "." };
      var sched = /schedule|release|publish|go live/.test(t), runNow = /run (the )?release|release now|publish|go live/.test(t) && sched;
      var grp = groupOf(rec), n = recNum(id);
      var plan = ["Fetch rec " + n + " (" + GROUP_LABEL[grp].toLowerCase() + ") from Palmata", (rec.newEntry ? "Create a new `" + rec.type + "` draft" : "Update the existing `" + rec.type + "` entry as a draft") + " in Contentful"];
      var steps = [
        { name: "palmata.getRecommendation", args: '{ id: "' + id + '" }', run: function () { return "“" + rec.title + "”"; } },
        { name: "contentful.upsertEntry", args: '{ type: "' + rec.type + '", status: "draft"' + (rec.newEntry ? ", create: true" : "") + " }", run: function (c) { var e = CX.actions.sendRec(id, cfg().bot); c.entryId = e.id; return "draft saved: " + CX.store.titleOf(e); } }];
      if (sched) {
        plan.push("Request review", "Approve (demo shortcut; a human would normally approve)", "Add it to the open release");
        steps.push(
          { name: "contentful.requestReview", args: function (c) { return '{ id: "' + c.entryId + '" }'; }, run: function (c) { CX.actions.review(c.entryId, cfg().bot); return "status: Needs review"; } },
          { name: "contentful.approve", args: function (c) { return '{ id: "' + c.entryId + '" }'; }, run: function (c) { CX.actions.approve(c.entryId, cfg().bot); return "status: Ready to publish"; } },
          { name: "contentful.addToRelease", args: function (c) { return '{ id: "' + c.entryId + '" }'; }, run: function (c) { c.release = CX.actions.addToRelease(c.entryId, cfg().bot); return "added to “" + c.release.name + "”"; } });
        if (runNow) {
          plan.push("Run the release");
          steps.push({ name: "contentful.runRelease", args: '{ clock: "demo" }', run: function (c) { var r = CX.actions.runRelease(cfg().bot); c.ran = r; return r.entryIds.length + " entr" + (r.entryIds.length === 1 ? "y" : "ies") + " published"; } });
        }
      }
      job = { plan: plan, steps: steps, finish: function (c) {
        var tail = c.ran ? "Release “" + c.ran.name + "” ran, so it is live on the storefront." : c.release ? "Added it to “" + c.release.name + "” for " + new Date(c.release.date).toDateString() + ". Nothing is live until the release runs." : "I left it as a draft for review. Nothing is live yet.";
        return { text: (rec.newEntry ? "Created a new draft, *" : "Updated the draft for *") + rec.title + "*. " + tail, chips: [{ label: "Open in Contentful", entry: c.entryId }] };
      } };
    } else if (cl.kind === "recommend") {
      var top = /\btop\b|quick win/.test(t);
      job = { plan: ["Read the AEO recommendations from Palmata", "Group them: update / create / counter, ranked by impact over effort"], steps: [
        { name: "palmata.getRecommendations", args: '{ sort: "impact/effort", groupBy: "action" }', run: function () { return recs.length + " recommendations"; } }],
        finish: function () {
          var by = { update: [], create: [], counter: [] };
          recs.slice().sort(function (a, b) { return b.impact - a.impact || a.effort - b.effort; }).forEach(function (r) { by[groupOf(r)].push(r); });
          var out = ["Here are the AEO recommendations (simulated data). Say `send rec N` to draft one in Contentful."];
          ["update", "create", "counter"].forEach(function (g) {
            if (!by[g].length) return;
            out.push("", "*" + GROUP_LABEL[g] + "*");
            by[g].slice(0, top ? 3 : 99).forEach(function (r) { out.push(fmtRec(r)); });
          });
          return { text: out.join("\n") };
        } };
    } else if (cl.kind === "run") {
      job = { plan: ["Find the scheduled release", "Run it (demo clock) and publish its entries"], steps: [
        { name: "contentful.runRelease", args: '{ clock: "demo" }', run: function (c) { var r = CX.actions.runRelease(cfg().bot); c.ran = r; return r.entryIds.length + " entr" + (r.entryIds.length === 1 ? "y" : "ies") + " published"; } }],
        finish: function (c) { return { text: "Release “" + c.ran.name + "” ran, with " + c.ran.entryIds.length + " entr" + (c.ran.entryIds.length === 1 ? "y" : "ies") + " published. The storefront now shows the new copy.", chips: [{ label: "Open in Contentful" }, { label: "View storefront", to: "storefront" }] }; } };
    } else if (cl.kind === "pending") {
      job = { plan: ["List entries that are not published yet"], steps: [
        { name: "contentful.listEntries", args: '{ status: ["draft","inReview","approved","scheduled"] }', run: function (c) { c.items = CX.store.listEntries().filter(function (x) { return x.status !== "published"; }); return c.items.length + " entries"; } }],
        finish: function (c) {
          var L = window.HOLO_CONTENT_MOCK.STATUS_LABEL;
          return { text: c.items.length ? c.items.map(function (x) { return "• " + CX.store.titleOf(x) + " — " + L[x.status]; }).join("\n") : "Nothing pending. Everything is published.", chips: c.items.length ? [{ label: "Open in Contentful", entry: c.items[0].id }] : null };
        } };
    } else {
      return { say: "I can create a new product as a draft in the homepage collection, " + (rep ? "list AEO recommendations (update / create / counter), send any `rec N` to Contentful and schedule it, draft a new page from a create-type rec, " : "") + "run the release, translate the hero to " + L10.label + ", or show what's pending review. Add \"plan first\" and I'll outline the steps before running them." };
    }
    if (!wantPlan) job.plan = null;
    return job;
  }

  function delay(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  function post(top, m) {
    var s = ui();
    m.id = nid(); m.parent = top.id; m.who = "bot"; m.ts = Date.now();
    s.replies.push(m); s.stick = true; s.stickT = true; render();
    return m;
  }
  function addReact(m, em, mine) {
    m.reacts = m.reacts || [];
    var r = m.reacts.filter(function (x) { return x.em === em; })[0];
    if (r) { if (mine && !r.mine) { r.n++; r.mine = true; } } else m.reacts.push({ em: em, n: 1, mine: !!mine });
  }

  function execute(top, ackMsg, text) {
    var s = ui(), rep = CX.report();
    if (!rep && !CX.state.ready) {
      s.busy = true; top.typing = true; render();
      delay(700).then(function () { top.typing = false; s.busy = false; post(top, { text: "The storefront is still loading. Try again in a moment." }); });
      return;
    }
    var job;
    try { job = buildJob(text, rep); } catch (e) { job = { say: e && e.message ? e.message : String(e) }; }
    var onSlack = CX.state.tab === "slack", ctx = {}, trace = null;
    s.busy = true; top.typing = true; addReact(ackMsg, "👀", false); s.stick = true; render();

    function keepTab() { if (onSlack && CX.state.tab !== "slack") CX.go("slack"); }
    function pushTool(step, res, err) {
      var args = typeof step.args === "function" ? step.args(ctx) : step.args;
      if (!trace) trace = post(top, { text: "", tools: [] });
      trace.tools.push({ name: step.name, args: args, res: err ? "" : res, err: err || "" });
      s.stick = true; s.stickT = true; render();
    }
    var p = delay(700);
    if (job.say) {
      p = p.then(function () { post(top, { text: job.say }); });
    } else {
      if (job.plan) p = p.then(function () { post(top, { text: "Here's my plan:", plan: job.plan }); return delay(800); });
      job.steps.forEach(function (step) {
        p = p.then(function () { return delay(650); }).then(function () {
          var out;
          try { out = step.run(ctx); } catch (e) { keepTab(); pushTool(step, "", e.message || String(e)); throw e; }
          return Promise.resolve(out).then(function (res) { keepTab(); pushTool(step, res); }, function (e) { keepTab(); pushTool(step, "", e.message || String(e)); throw e; });
        });
      });
      p = p.then(function () { return delay(600); }).then(function () { var f = job.finish(ctx); post(top, { text: f.text, chips: f.chips || null, card: f.card || null }); });
    }
    p.then(null, function (e) { post(top, { text: "I couldn't finish that: " + (e && e.message ? e.message : String(e)) }); })
      .then(function () { top.typing = false; s.busy = false; addReact(ackMsg, "✅", false); render(); });
  }

  function submit(text, parentId) {
    var s = ui();
    text = String(text || "").trim();
    if (!text) return;
    if (s.busy) { CX.toast(cfg().bot + " is still working on the last request."); return; }
    var top, msg;
    if (parentId) {
      top = find(parentId);
      msg = { id: nid(), parent: top.id, who: "jr", ts: Date.now(), text: text };
      s.replies.push(msg); s.tdraft = "";
    } else {
      if (!mentionRe("i").test(text)) text = "@" + cfg().bot + " " + text;
      top = { id: nid(), who: "jr", ts: Date.now(), text: text, reacts: [] };
      s.msgs.push(top); msg = top; s.draft = "";
    }
    s.stick = true; s.stickT = true;
    execute(top, msg, text);
  }

  // ── events (delegated, attached once) ──
  function toggleReact(m, em) {
    m.reacts = m.reacts || [];
    var r = m.reacts.filter(function (x) { return x.em === em; })[0];
    if (!r) m.reacts.push({ em: em, n: 1, mine: true });
    else if (r.mine) { r.n--; r.mine = false; if (r.n <= 0) m.reacts.splice(m.reacts.indexOf(r), 1); }
    else { r.n++; r.mine = true; }
  }
  root.addEventListener("click", function (e) {
    var b = e.target.closest ? e.target.closest("[data-act]") : null;
    if (!b || !root.contains(b)) return;
    var s = ui(), act = b.getAttribute("data-act"), mid = b.getAttribute("data-mid");
    if (act === "thread") { s.thread = mid; s.stickT = true; render(); }
    else if (act === "close-thread") { s.thread = null; render(); }
    else if (act === "react") { var m = find(mid); if (m) { toggleReact(m, b.getAttribute("data-em")); render(); } }
    else if (act === "suggest") submit(b.getAttribute("data-q"), null);
    else if (act === "at") {
      var main = b.getAttribute("data-form") === "main", key = main ? "draft" : "tdraft";
      if (!mentionRe("i").test(s[key])) s[key] = "@" + cfg().bot + " " + s[key];
      render();
      var ta = root.querySelector('[data-focus-id="' + (main ? "main" : "thread") + '"]');
      if (ta) { ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }
    } else if (act === "open") {
      var entry = b.getAttribute("data-entry"), to = b.getAttribute("data-to");
      if (entry) CX.actions.focusEntry(entry); else CX.go(to || "contentful");
    } else if (act === "sim") CX.toast("Simulated Slack: " + (b.getAttribute("data-what") || "this control") + " isn't wired up.");
  });
  root.addEventListener("submit", function (e) {
    e.preventDefault();
    var s = ui(), f = e.target.getAttribute("data-form"), ta = e.target.querySelector("textarea");
    submit(ta.value, f === "thread" ? s.thread : null);
  });
  root.addEventListener("input", function (e) {
    var ta = e.target;
    if (!ta.matches || !ta.matches("textarea")) return;
    var s = ui(), id = ta.getAttribute("data-focus-id");
    if (id === "thread") s.tdraft = ta.value; else s.draft = ta.value;
    var send = ta.form && ta.form.querySelector(".sl-send");
    if (send) send.classList.toggle("is-ready", !!ta.value.trim());
  });
  root.addEventListener("keydown", function (e) {
    if (e.key === "Enter" && !e.shiftKey && !e.isComposing && e.target.matches && e.target.matches("textarea")) {
      e.preventDefault();
      var s = ui(), id = e.target.getAttribute("data-focus-id");
      submit(e.target.value, id === "thread" ? s.thread : null);
    }
  });

  // When the pane becomes visible after a hidden render, land at the newest message.
  if (window.MutationObserver && root.parentNode) {
    if (window.__slackVisObs) window.__slackVisObs.disconnect();
    window.__slackVisObs = new MutationObserver(function () {
      var s = ui();
      if (s.needsBottom && root.offsetParent !== null) {
        s.needsBottom = false;
        var m = root.querySelector(".sl-msgs"), t = root.querySelector(".sl-th-body");
        if (m) m.scrollTop = m.scrollHeight;
        if (t) t.scrollTop = t.scrollHeight;
      }
    });
    window.__slackVisObs.observe(root.parentNode, { attributes: true, attributeFilter: ["class"] });
  }

  window.HOLO_CX_SLACK = { matchIntent: function (text) { return classify(text).kind; }, isRecIntent: isRecIntent };
  CX.register("slack", { label: "Slack", order: 30, rootId: "slack-root", layer: "content", render: render });
})();
