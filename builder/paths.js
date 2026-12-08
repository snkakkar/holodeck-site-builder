// ════════════════════════════════════════════════════════════════
//  LAUNCH PATHS — what the Home screen offers, in what order.
//  This is the extension point for new demo types. It only describes
//  CARDS; it is deliberately separate from HOLO_SIMPLE_EXP (the generator
//  catalog) so a "coming soon" entry can never reach a generator.
//
//  Contentful / Palmata are ADD-ON cards, not experiences: they start the
//  Connected Storefront flow with the matching layer pre-ticked
//  (simple.answers.general.cxContent / cxAeo = "yes"). Do NOT add experience
//  ids, APP_CATALOG or generator branches for them; layers are add-ons of
//  retailCab (see demo-apps/cx-layers-preview/LAYER_CONTRACT.md).
// ════════════════════════════════════════════════════════════════
(function (global) {
  "use strict";

  const PATHS = [
    {
      id: "connectedStorefront", tier: "hero", status: "live", action: "storefront",
      title: "Connected Storefront",
      blurb: "A branded, AI-built retail storefront with a shopping stylist, personalised search and a runnable demo. Add a customer and their website — we do the rest.",
      badges: ["Flagship", "New"], art: "storefront", eyebrow: "CONNECTED STOREFRONT",
      steps: [
        { title: "Basics",  body: "Customer name and website. Analyze pulls the logo, colors and industry." },
        { title: "Details", body: "Search terms, chat chips and persona. Pre-filled, edit what you like." },
        { title: "Build",   body: "AI builds the catalog, imagery and stylist. Takes up to ~10 minutes." },
        { title: "Done",    body: "Live preview and a ZIP you can run by double-clicking." },
      ],
    },
    { id: "guided", tier: "alt", status: "live", action: "guided", art: "guided", eyebrow: "GUIDED",
      title: "Simple / Guided", badges: ["Multi-experience"],
      blurb: "Pick a few prebuilt experiences, add the customer, and let AI assemble a slim, runnable demo." },
    { id: "script", tier: "alt", status: "live", action: "script", art: "script", eyebrow: "SCRIPT & STORY",
      title: "Script & Story", badges: ["Advanced"],
      blurb: "Start from a demo script. The 9-step builder reads it into foundations, slides and exports." },
    { id: "aubrey", tier: "alt", status: "live", action: "aubrey", art: "aubrey", eyebrow: "AUBREY",
      title: "Aubrey script", badges: [],
      blurb: "Pull a ready-made Aubrey script to auto-fill customer, brand, persona and story." },
    { id: "gallery", tier: "alt", status: "live", action: "gallery", art: "gallery", eyebrow: "TEAM GALLERY",
      title: "Team Gallery", badges: [],
      blurb: "Start from a demo a teammate already published. Duplicate it and make it yours." },
    { id: "contentful", tier: "alt", status: "live", action: "addContentful", art: "contentful", eyebrow: "CONTENTFUL",
      title: "Contentful", badges: ["Add-on"],
      blurb: "Build a storefront with a simulated Contentful editor and a Slack content bot layered on top." },
    { id: "palmata", tier: "alt", status: "live", action: "addPalmata", art: "palmata", eyebrow: "PALMATA",
      title: "Palmata", badges: ["Add-on"],
      blurb: "Build a storefront with a simulated Palmata AI-search visibility report and recommended fixes." },
  ];

  global.HOLO_PATHS = {
    all:   function () { return PATHS.slice(); },
    hero:  function () { return PATHS.filter(function (p) { return p.tier === "hero"; })[0]; },
    alts:  function () { return PATHS.filter(function (p) { return p.tier === "alt"; }); },
    byId:  function (id) { return PATHS.filter(function (p) { return p.id === id; })[0] || null; },
  };
})(window);
