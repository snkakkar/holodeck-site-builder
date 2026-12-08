// ════════════════════════════════════════════════════════════════
//  AEO STANDALONE  — boot shim for the exported AEO_REPORT.html.
//  Plain script (file:// safe, no fetch, no modules). Reads the inline
//  window.CX_LAYER_DATA = { aeo, meta: { brandName, entries } } and boots the
//  read-only Palmata report through CX.boot({ mode: "report" }).
//  See LAYER_CONTRACT.md section 5.2.
// ════════════════════════════════════════════════════════════════
(function () {
  "use strict";
  var d = window.CX_LAYER_DATA || {};
  var nm = document.getElementById("cx-brandname");
  if (nm && d.aeo && d.aeo.brand) nm.textContent = d.aeo.brand;
  try {
    window.CX.boot({ mode: "report", layers: { aeo: d.aeo }, meta: d.meta });
  } catch (e) {
    var root = document.getElementById("palmata-root");
    if (root) root.textContent = "This report could not be displayed.";
    if (window.console) console.error("[cx] report boot failed", e);
  }
})();
