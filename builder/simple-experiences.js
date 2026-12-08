// ════════════════════════════════════════════════════════════════
//  SIMPLE MODE — experience + question catalog
//  ──────────────────────────────────────────
//  Data-driven config for the guided "Simple / Guided" builder path
//  (state.mode === "simple"). The wizard in builder.js renders this
//  verbatim: one selectable card per experience, and for each selected
//  experience its OPTIONAL follow-up questions.
//
//  Adding or editing an experience/question is pure config here — no
//  wizard code change. Each question declares a `targetPath` the wizard
//  writes the answer into via setByPath(state, path, value); the app
//  generators + prompt builders read those paths back.
//
//  kind:
//    "app"   → an iframe demo-app (clienteling/retailCab). Generated via
//              HOLO_APPFOUND.generate + generateProductPhotos, surfaced as
//              a cx_app_<id> component and an appConsoleIframe slide.
//    "slide" → an in-DOM slide layout (unifiedProfile/agentConversation).
//              No app slice, no cxComponent — just an authored demo slide
//              plus the state fields its renderer reads.
//
//  question.type: "text" | "textarea" | "list" (comma / newline split,
//  capped at `max`) | "select" (dropdown; needs `options` — an array of
//  {value,label} — and usually a `default`).
// ════════════════════════════════════════════════════════════════
(function () {
  "use strict";

  window.HOLO_SIMPLE_EXP = {
    // Questions here aren't tied to one experience — each declares which
    // experience ids it applies to via `appliesTo`. The wizard renders one
    // "General" group (if any selected experience is in some question's
    // appliesTo list), asked once, answered once, instead of duplicating
    // the same question under every app that happens to read it.
    generalQuestions: [
      {
        id: "searchTerms",
        label: "Search terms a shopper would type",
        hint: "1–2 (up to 4). One per line or comma-separated.",
        type: "list",
        max: 4,
        targetPath: "simple.answers.general.searchTerms",
        appliesTo: ["retailCab"],
      },
      {
        id: "chatChips",
        label: "Things to ask the AI agent",
        hint: "1–2 (up to 6). One per line or comma-separated.",
        type: "list",
        max: 6,
        targetPath: "simple.answers.general.chatChips",
        appliesTo: ["retailCab"],
      },
      {
        id: "cxContent",
        hidden: true, // chosen in Step 1 via HOLO_SIMPLE_EXP.layers
        label: "Content editing layer (Contentful + Slack)",
        hint: "Adds a simulated Contentful editor and a Slack bot on top of the storefront, so you can show how marketers change the site. Off by default; you can also add it later.",
        type: "select",
        options: [
          { value: "no", label: "Storefront only" },
          { value: "yes", label: "Add Contentful + Slack layer" },
        ],
        default: "no",
        targetPath: "simple.answers.general.cxContent",
        appliesTo: ["retailCab"],
      },
      {
        id: "cxAeo",
        hidden: true,
        label: "AI-search visibility report (Palmata)",
        hint: "Adds a simulated report on how the brand shows up in AI answer engines, with recommended fixes. All data is illustrative. Off by default; you can also add it later.",
        type: "select",
        options: [
          { value: "no", label: "Storefront only" },
          { value: "yes", label: "Add Palmata AEO report" },
        ],
        default: "no",
        targetPath: "simple.answers.general.cxAeo",
        appliesTo: ["retailCab"],
      },
      {
        id: "personName",
        label: "Person name",
        hint: "Whose profile/persona is this? (optional)",
        type: "text",
        targetPath: "personas.0.name",
        appliesTo: ["unifiedProfile", "clienteling", "retailCab"],
      },
      {
        id: "genderLean",
        label: "Catalog & persona gender lean",
        hint: "Skews the generated catalog mix and persona; keeps some cross-gender coverage either way.",
        type: "select",
        options: [
          { value: "unisex", label: "Unisex (balanced)" },
          { value: "male", label: "Men" },
          { value: "female", label: "Women" },
        ],
        default: "unisex",
        targetPath: "simple.answers.general.genderLean",
        appliesTo: ["retailCab"],
      },
    ],
    // Add-ons of retailCab shown as their own checkboxes in Step 1. NOT
    // experiences: they never enter `selected` or any generator; they read /
    // write simple.answers.general[answerKey] ("yes" | "no").
    layers: [
      {
        id: "contentful", answerKey: "cxContent", requires: "retailCab", icon: "📝", logo: "assets/logos/contentful-mark.png",
        label: "Contentful",
        blurb: "A simulated Contentful editor on top of the storefront so you can show marketers changing the site. Includes a mock Slack org (content bot) that will also be built.",
      },
      {
        id: "palmata", answerKey: "cxAeo", requires: "retailCab", icon: "🌴", logo: "assets/logos/palmata.png",
        label: "Palmata",
        blurb: "A simulated AI-search visibility report on how the brand shows up in AI answer engines, with recommended fixes. All data is illustrative.",
      },
    ],
    experiences: [
      {
        id: "clienteling",
        label: "Clienteling app",
        blurb: "Store-associate tool — customer 360, walk-ins, guided selling, next-best actions.",
        icon: "🛍️",
        kind: "app",
        generatorId: "clienteling",
        questions: [
          {
            id: "memberPromos",
            label: "Promos for members",
            hint: "Offers or perks to feature for loyalty members.",
            type: "textarea",
            targetPath: "simple.answers.clienteling.memberPromos",
          },
          {
            id: "recProducts",
            label: "Recommended products",
            hint: "Products to spotlight in guided selling.",
            type: "textarea",
            targetPath: "simple.answers.clienteling.recProducts",
          },
        ],
      },
      {
        id: "retailCab",
        label: "Connected Storefront",
        blurb: "AI-generated retail storefront, branded to the customer — full catalog, styled looks, and an AI shopping stylist. Covers intent-aware search, D360 (Data 360) unified profile, Agentforce, personalization, and Commerce Cloud-style cart and checkout.",
        icon: "🛒",
        kind: "app",
        generatorId: "retailCab",
        // Follow-up questions live in the shared generalQuestions list
        // above (search terms, chat chips, person name, gender lean) —
        // this app doesn't have anything uniquely its own to ask.
        questions: [],
      },
      {
        id: "unifiedProfile",
        label: "Unified profile (Data Cloud)",
        blurb: "A live customer 360 profile assembled from unified Data Cloud signals.",
        icon: "🧬",
        kind: "slide",
        layout: "unifiedProfile",
        questions: [],
      },
      {
        id: "helpAgent",
        label: "Help agent conversation",
        blurb: "A live agent conversation resolving a customer-service inquiry end to end.",
        icon: "💬",
        kind: "slide",
        layout: "agentConversation",
        questions: [
          {
            id: "serviceInquiry",
            label: "Customer-service inquiry to solve",
            hint: "What is the customer trying to resolve? (optional)",
            type: "textarea",
            targetPath: "simple.answers.helpAgent.serviceInquiry",
          },
        ],
      },
    ],
  };
})();
