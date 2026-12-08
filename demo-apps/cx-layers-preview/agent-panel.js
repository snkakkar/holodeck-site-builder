// ════════════════════════════════════════════════════════════════
//  AGENT PANEL  (window.HOLO_AGENT_PANEL)
//  Slack-style chat, SIMULATED. Scripted intents call the same actions the
//  UI buttons call and print a tool-call trace (palmata.* / contentful.*).
//  No model, no Slack, no MCP server is involved.
// ════════════════════════════════════════════════════════════════
(function (global) {
  "use strict";

  function esc(s) { return String(s == null ? "" : s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"); }

  function mount(root, cx) {
    var store = cx.store, A = cx.actions;
    var SUGGEST = [
      "What are the top AEO recommendations?",
      "Send rec 1 to Contentful and schedule it",
      "Run the release now",
      "Translate the hero to Spanish",
      "What's pending review?",
    ];
    root.innerHTML =
      '<div class="ag-wrap"><div class="ag-chat">' +
      '<div class="ag-head">#cx-content-ops <span class="cx-chip is-sim">Simulated Slack · Contentful MCP + Palmata MCP</span></div>' +
      '<div class="ag-msgs" id="ag-msgs"></div>' +
      '<form class="ag-in" id="ag-form"><input id="ag-input" autocomplete="off" placeholder="Ask the content agent…" aria-label="Message" /><button class="cx-btn is-primary" type="submit" aria-label="Send message">Send</button></form></div>' +
      '<aside class="ag-side cx-card"><h3>Try asking</h3><div class="cx-sub">Same actions as the buttons in the other tabs — shown with the tool calls behind them.</div>' +
      '<div class="ag-sug">' + SUGGEST.map(function (s) { return '<button type="button" aria-label="' + esc(s) + '" data-s="' + esc(s) + '">' + esc(s) + "</button>"; }).join("") + "</div></aside></div>";

    var msgs = root.querySelector("#ag-msgs"), input = root.querySelector("#ag-input"), busy = false;
    function say(cls, who, text) {
      var d = document.createElement("div"); d.className = "ag-msg " + cls;
      d.innerHTML = '<span class="who">' + esc(who) + "</span>" + esc(text);
      msgs.appendChild(d); msgs.scrollTop = msgs.scrollHeight;
    }
    var trace;
    function openTrace() {
      trace = document.createElement("div"); trace.className = "ag-trace";
      msgs.appendChild(trace);
    }
    function tool(name, args) {
      if (!trace) openTrace();
      var d = document.createElement("span");
      d.className = "tc" + (name.indexOf("palmata") === 0 ? " pal" : "");
      d.innerHTML = "<b>" + esc(name) + "</b>(" + esc(args || "") + ")";
      trace.appendChild(d); msgs.scrollTop = msgs.scrollHeight;
    }
    function done() { trace = null; }

    function recNo(text) { var m = text.match(/\b(?:rec(?:ommendation)?\s*#?|#)\s*([1-6])\b/i) || text.match(/\b([1-6])(?:st|nd|rd|th)?\b/); return m ? "r" + m[1] : null; }

    function handle(text) {
      var t = text.toLowerCase();
      var rep = cx.report();
      if (!rep) { say("a", "Agent", "The storefront is still loading — try again in a moment."); return Promise.resolve(); }

      if (/recommend|aeo|quick win|top/.test(t) && !/send|schedule|draft/.test(t)) {
        tool("palmata.getRecommendations", '{ sort: "impact/effort" }');
        var rs = rep.recommendations.slice().sort(function (a, b) { return b.impact - a.impact || a.effort - b.effort; }).slice(0, 4);
        done();
        say("a", "Agent", "Top recommendations (simulated data):\n" + rs.map(function (r) { return r.id.replace("r", "") + ". " + r.title + " — impact " + r.impact + ", effort " + r.effort; }).join("\n"));
        return Promise.resolve();
      }
      if (/send|schedule|draft|push/.test(t) && !/release now|run/.test(t)) {
        var id = recNo(text) || "r1", rec = rep.recommendations.filter(function (r) { return r.id === id; })[0];
        if (!rec) { say("a", "Agent", "I couldn't find that recommendation."); return Promise.resolve(); }
        var entryId, steps = [];
        tool("palmata.getRecommendation", '{ id: "' + id + '" }');
        tool("contentful.upsertEntry", '{ type: "' + rec.type + '", status: "draft" }');
        var e = A.sendRec(id, "Agent"); entryId = e.id;
        if (/schedule|release/.test(t)) {
          tool("contentful.requestReview", '{ id: "' + entryId + '" }'); A.review(entryId, "Agent");
          tool("contentful.approve", '{ id: "' + entryId + '" }'); A.approve(entryId, "Agent");
          var r = A.addToRelease(entryId, "Agent");
          tool("contentful.addToRelease", '{ release: "' + r.name + '" }');
          steps.push("sent it for review, approved it (demo shortcut — a human would normally approve), and added it to “" + r.name + "” for " + new Date(r.date).toDateString());
          cx.go("agent");
        } else { steps.push("left it as a draft for review"); }
        done();
        say("a", "Agent", "Created a draft for “" + rec.title + "” and " + steps.join("") + ". Nothing is live until the release runs.");
        return Promise.resolve();
      }
      if (/run|publish|go live|release now/.test(t)) {
        tool("contentful.runRelease", "{ clock: \"demo\" }");
        try {
          var rr = A.runRelease("Agent"); done();
          say("a", "Agent", "Release “" + rr.name + "” ran — " + rr.entryIds.length + " entr" + (rr.entryIds.length === 1 ? "y" : "ies") + " published. The storefront now shows the new copy.");
        } catch (err) { done(); say("a", "Agent", err.message); }
        return Promise.resolve();
      }
      if (/translat|spanish|\bes\b/.test(t)) {
        tool("contentful.translate", '{ entry: "hero", locale: "es" }');
        return A.translate("hero", "es", "Agent").then(function (res) {
          done();
          say("a", "Agent", res.changed.length ? "Translated the hero (" + res.changed.join(", ") + ") to Spanish as a draft. Promo and nav still fall back to en-US — switch the locale to es to see it." : "The hero already has Spanish values.");
        }).catch(function (err) { done(); say("a", "Agent", err.message); });
      }
      if (/pending|review|waiting/.test(t)) {
        tool("contentful.listEntries", '{ status: ["draft","inReview","approved","scheduled"] }');
        var ps = store.listEntries().filter(function (x) { return x.status !== "published"; });
        done();
        say("a", "Agent", ps.length ? ps.map(function (x) { return "• " + store.titleOf(x) + " — " + require_label(x); }).join("\n") : "Nothing pending — everything is published.");
        return Promise.resolve();
      }
      say("a", "Agent", "I can list AEO recommendations, send one to Contentful (and schedule it), run the release, translate the hero, or show what's pending.");
      return Promise.resolve();
    }
    function require_label(x) { return window.HOLO_CONTENT_MOCK.STATUS_LABEL[x.status]; }

    function submit(text) {
      text = (text || "").trim(); if (!text || busy) return;
      busy = true; say("u", "You", text); input.value = "";
      Promise.resolve().then(function () { return handle(text); }).catch(function (e) { done(); say("a", "Agent", e && e.message ? e.message : String(e)); }).then(function () { busy = false; });
    }
    root.querySelector("#ag-form").addEventListener("submit", function (e) { e.preventDefault(); submit(input.value); });
    root.querySelector(".ag-sug").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) submit(b.dataset.s); });
    say("a", "Agent", "Hi — I'm the simulated content agent. I can read the Palmata-style report and work the Contentful-style workflow. Try a suggestion on the right.");
  }

  global.HOLO_AGENT_PANEL = { mount: mount };
})(window);
