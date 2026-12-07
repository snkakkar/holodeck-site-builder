// ════════════════════════════════════════════════════════════════
//  LAUNCH PATHS — what the Home screen offers, in what order.
//  This is the extension point for new demo types. It only describes
//  CARDS; it is deliberately separate from HOLO_SIMPLE_EXP (the generator
//  catalog) so a "coming soon" entry can never reach a generator.
//
//  To take Contentful / Palmata live:
//   1. Build demo-apps/<id>/
//   2. Add the experience to HOLO_SIMPLE_EXP.experiences (+ generalQuestions.appliesTo)
//   3. Add an explicit branch in app-foundations.js generate() — an unknown id
//      otherwise falls into the cimulate prompt
//   4. Add the id to APP_TEMPLATE_FILES / APP_META in zip-exporter.js
//   5. Add it to APP_CATALOG, SIMPLE_SLIDE_ORDER and the id lists in builder.js
//   6. Flip status to "live" here and give it an action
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
    { id: "contentful", tier: "alt", status: "comingSoon", action: null, art: "contentful", eyebrow: "CONTENTFUL",
      title: "Contentful", badges: ["Coming soon"],
      blurb: "Salesforce alongside Contentful's content platform." },
    { id: "palmata", tier: "alt", status: "comingSoon", action: null, art: "palmata", eyebrow: "PALMATA",
      title: "Palmata", badges: ["Coming soon"],
      blurb: "Salesforce alongside Palmata." },
  ];

  global.HOLO_PATHS = {
    all:   function () { return PATHS.slice(); },
    hero:  function () { return PATHS.filter(function (p) { return p.tier === "hero"; })[0]; },
    alts:  function () { return PATHS.filter(function (p) { return p.tier === "alt"; }); },
    byId:  function (id) { return PATHS.filter(function (p) { return p.id === id; })[0] || null; },
  };
})(window);
