// ════════════════════════════════════════════════════════════════
//  PALMATA <-> CONTENTFUL BRIDGE. Loaded only when BOTH layers are on the page.
//  Adds CX.actions.sendRec (an AEO recommendation becomes a Contentful draft).
//  Rec targets are entry ids (hero, promo, product-N, nav-N, ...).
// ════════════════════════════════════════════════════════════════
(function () {
  "use strict";
  var CX = window.CX;
  if (!CX || !CX.store) return;
  CX.actions.sendRec = function (recId, actor) {
    var store = CX.store, rec = CX.recById(recId);
    if (!rec) throw new Error("Unknown recommendation " + recId);
    var id = CX.recEntryId(rec);
    if (rec.newEntry) {
      store.upsertEntry({ id: id, type: rec.type, label: rec.newEntry.label, fields: rec.after, actor: actor || "Palmata" });
    } else {
      if (!store.getEntry(id)) throw new Error("No matching entry for this recommendation.");
      store.upsertEntry({ id: id, type: rec.type, fields: rec.after, actor: actor || "Palmata" });
    }
    CX.state.sent[recId] = id;
    CX.toast("Draft created in Contentful: " + store.titleOf(store.getEntry(id)));
    CX.actions.focusEntry(id);
    return store.getEntry(id);
  };
  CX.refresh();
})();
