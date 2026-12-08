// ════════════════════════════════════════════════════════════════
//  LAUNCH PATHS — what the Home screen offers, in what order.
//  This is the extension point for new demo types. It only describes
//  CARDS; it is deliberately separate from HOLO_SIMPLE_EXP (the generator
//  catalog) so a "coming soon" entry can never reach a generator.
//
//  Home shows 3 build boxes (hero + 2 alts) and a Team Gallery link
//  (tier "link"). Every box enters the ONE wizard (Step 1 "Choose
//  experiences") with experiences pre-selected. Legacy entries (tier
//  "hidden": guided, script, aubrey, contentful, palmata) are NOT shown on
//  Home but stay resolvable via byId / PATH_ACTIONS.
//
//  Contentful / Palmata are layers of retailCab, offered as checkboxes in
//  Step 1 (HOLO_SIMPLE_EXP.layers -> simple.answers.general.cxContent /
//  cxAeo = "yes"). Do NOT add experience ids, APP_CATALOG or generator
//  branches for them (see demo-apps/cx-layers-preview/LAYER_CONTRACT.md).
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
    { id: "holistic", tier: "alt", status: "live", action: "holistic", art: "holistic", eyebrow: "HOLISTIC HOLODECK",
      title: "Holistic Holodeck", badges: ["Multi-experience"],
      blurb: "The multi-experience path: unified profile, help agent conversation, storefront and clienteling in one demo. Options open up in the next step." },
    { id: "clientelingApp", tier: "alt", status: "live", action: "clienteling", art: "clienteling", eyebrow: "CLIENTELING",
      title: "Clienteling application", badges: [],
      blurb: "A store-associate app: customer 360, walk-ins, guided selling and next-best actions. Can be built alongside the storefront." },
    { id: "guided", tier: "hidden", status: "live", action: "guided", art: "guided", eyebrow: "GUIDED",
      title: "Simple / Guided", badges: ["Multi-experience"],
      blurb: "Pick a few prebuilt experiences, add the customer, and let AI assemble a slim, runnable demo." },
    { id: "script", tier: "hidden", status: "live", action: "script", art: "script", eyebrow: "SCRIPT & STORY",
      title: "Script & Story", badges: ["Advanced"],
      blurb: "Start from a demo script. The 9-step builder reads it into foundations, slides and exports." },
    { id: "aubrey", tier: "hidden", status: "live", action: "aubrey", art: "aubrey", eyebrow: "AUBREY",
      title: "Aubrey script", badges: [],
      blurb: "Pull a ready-made Aubrey script to auto-fill customer, brand, persona and story." },
    { id: "gallery", tier: "link", status: "live", action: "gallery", art: "gallery", eyebrow: "TEAM GALLERY",
      title: "Team Gallery", badges: [],
      blurb: "Start from a demo a teammate already published. Duplicate it and make it yours." },
    { id: "contentful", tier: "hidden", status: "live", action: "addContentful", art: "contentful", eyebrow: "CONTENTFUL",
      title: "Contentful", badges: ["Add-on"],
      blurb: "Build a storefront with a simulated Contentful editor and a Slack content bot layered on top." },
    { id: "palmata", tier: "hidden", status: "live", action: "addPalmata", art: "palmata", eyebrow: "PALMATA",
      title: "Palmata", badges: ["Add-on"],
      blurb: "Build a storefront with a simulated Palmata AI-search visibility report and recommended fixes." },
  ];

  global.HOLO_PATHS = {
    all:   function () { return PATHS.slice(); },
    hero:  function () { return PATHS.filter(function (p) { return p.tier === "hero"; })[0]; },
    alts:  function () { return PATHS.filter(function (p) { return p.tier === "alt"; }); },
    links: function () { return PATHS.filter(function (p) { return p.tier === "link"; }); },
    hidden: function () { return PATHS.filter(function (p) { return p.tier === "hidden"; }); },
    home:  function () { return PATHS.filter(function (p) { return p.tier !== "hidden"; }); },
    byId:  function (id) { return PATHS.filter(function (p) { return p.id === id; })[0] || null; },
  };
})(window);
