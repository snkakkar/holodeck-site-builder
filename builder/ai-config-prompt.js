// ════════════════════════════════════════════════════════════════
//  AI CONFIG PROMPT
//  Constants for the "Generate Config with AI" page.
// ════════════════════════════════════════════════════════════════

(function (global) {
  "use strict";

  // ─── JSON schema (copyable + inlined into the prompt) ─────────
  const CONFIG_TEMPLATE = `{
  "project": {
    "id":           "p_<short-id>",
    "name":         "<Customer> Holodeck — <Theme>",
    "customerName": "Acme Retail",
    "website":      "https://www.acme.com",
    "industry":     "Retail",
    "audience":     "Executive",
    "salesStage":   "Vision",
    "products":     ["Agentforce", "Data Cloud", "Commerce"],
    "theme":        "The agentic shopper journey"
  },
  "brand": {
    "logoUrl":         "assets/acme-logo.png",
    "primaryColor":    "#b22234",
    "secondaryColor":  "#1a5fa0",
    "accentColor":     "#f5c06a",
    "tone":            "Premium",
    "visualDirection": "Editorial, warm photography",
    "notes":           "Confirm with marketing"
  },
  "storyFoundations": {
    "businessProblem":      "<one-paragraph problem grounded in the script>",
    "currentStatePain":     "<one-paragraph pain — abandons, hesitations, fragmentation>",
    "futureStateVision":    "<one-paragraph vision — agentic, connected, personalized>",
    "primaryNarrative":     "<the demo's spine — usually a paraphrase of the script synopsis>",
    "transformationThesis": "<one-sentence: from X to Y by doing Z>",
    "executiveTakeaway":    "<one-sentence close>",
    "customerMoments":      ["Personalized ad", "Site personalization", "Wishlist", "..."],
    "operationalMoments":   ["Data Cloud propensity scoring", "..."],
    "agentforceMoments":    ["AI design assistant answers product questions", "..."],
    "dataCloudMoments":     ["High-propensity buyer identification", "..."],
    "commerceMoments":      ["Personalized B2C Commerce landing", "..."],
    "marketingMoments":     ["Price-drop SMS", "..."],
    "serviceMoments":       ["iMessage exchange", "..."],
    "loyaltyMoments":       ["..."],
    "valueDrivers":         ["Higher conversion through ...", "Increased AOV through ...", "Loyalty / LTV through ...", "Reduced service friction"],
    "assumptions":          ["MCP referenced; do not invent implementation details"],
    "openQuestions":        ["Which BVS metrics for the close?"]
  },
  "personas": [
    { "id": "persona_1", "name": "Rachel", "role": "Annual host",
      "goals": "Throw the perfect 4th of July BBQ", "painPoints": "Generic emails",
      "demoRelevance": "Anchors the entire shopper journey" }
  ],
  "storyActs": [
    { "id": "act_1", "title": "Discover", "persona": "Rachel", "channel": "In-store",
      "summary": "December visit captures email at checkout", "demoMoment": "POS scene",
      "salesforceCapabilities": "Data Cloud", "businessValue": "Anonymous to known",
      "requiredAssets": "Store interior photo", "notes": "open the demo here" }
  ],
  "cxComponents": [
    { "id": "cx_1", "name": "Personalized storefront",
      "url": "https://aubreydemo.com/scene/123/frame", "type": "commerce",
      "sectionId": "demo", "linkedStoryActIds": ["act_2"], "linkedSlideIds": [],
      "deviceFrame": "mobile", "iframeAllowed": true, "fallbackMode": "link-card",
      "status": "ready", "notes": "" }
  ],
  "slideSections": [
    { "id": "intro",          "label": "Intro",         "order": 1, "required": true,
      "purpose": "Establish the customer, business challenge, and Salesforce vision",
      "slideIds": ["slide_1", "slide_2"] },
    { "id": "journey-map",    "label": "Journey Map",   "order": 2, "required": true,
      "purpose": "Show the end-to-end customer journey",
      "slideIds": ["slide_3"] },
    { "id": "meet-persona",   "label": "Meet {primaryPersonaFirstName}",
      "order": 3, "required": true,
      "purpose": "Introduce the persona before any demo moment",
      "slideIds": ["slide_4"] },
    { "id": "demo",           "label": "Demo",          "order": 4, "required": true,
      "purpose": "Walk through the agent / commerce / device moments",
      "slideIds": ["slide_5", "slide_6", "slide_7"] },
    { "id": "business-value", "label": "Business Value", "order": 5, "required": true,
      "purpose": "Tie the demo back to outcomes",
      "slideIds": ["slide_8", "slide_9"] }
  ],
  "slides": [
    { "id": "slide_1", "title": "Acme, Reimagined",
      "layout": "hero", "sectionId": "intro",
      "selected": true, "selectionStatus": "required",
      "selectionRationale": "Every holodeck opens with the customer + theme.",
      "readinessStatus": "ready", "missingInputs": [],
      "order": 0, "contentBlocks": [], "capabilities": [],
      "linkedCxComponentIds": [], "deviceFrame": "",
      "speakerNotes": "Open with the date and the customer name." },
    { "id": "slide_3", "title": "End-to-End Customer Journey",
      "layout": "journeyTimeline", "sectionId": "journey-map",
      "selectionStatus": "required",
      "selectionRationale": "3+ acts in the script — show them as a timeline.",
      "readinessStatus": "ready", "order": 2 },
    { "id": "slide_5", "title": "AI Design Assistant",
      "layout": "agentConversation", "sectionId": "demo",
      "selectionStatus": "recommended",
      "selectionRationale": "Agentforce is a selected product and the script has a clear AI moment.",
      "readinessStatus": "ready", "order": 4 },
    { "id": "slide_6", "title": "Embedded Personalized Storefront",
      "layout": "embeddedCxComponent", "sectionId": "demo",
      "selectionStatus": "recommended",
      "selectionRationale": "An AubreyDemo CX component is provided.",
      "readinessStatus": "needs-iframe",
      "linkedCxComponentIds": ["cx_1"], "deviceFrame": "mobile",
      "order": 5 }
  ],
  "assets": [
    { "id": "asset_1", "name": "Store interior photo", "type": "image",
      "source": "assets/acme-store.jpg", "status": "needed",
      "recommendedFor": ["slide_2"], "notes": "Daylight, no people" }
  ],
  "recommendations": [],
  "buildNotes": [
    "Replace XX% / +$XX BVS placeholders with approved values",
    "Confirm CX component URLs render in an iframe before presenting"
  ]
}`;

  // ─── Example user inputs ──────────────────────────────────────
  const EXAMPLE_INPUTS = `Customer: Acme Retail (https://www.acme.com)
Industry: Retail
Audience: Executive
Sales stage: Vision
Salesforce products: Agentforce, Data Cloud, Commerce, Marketing Cloud

Big problem: Acme has rich first-party data but no agentic moments and no
unified profile across channels.

Future-state vision: Every email, ad, SMS, and storefront interaction is
personalized and connected.

Persona: Rachel — annual host who throws a 4th of July BBQ.

Journey: in-store visit → spring email → June Instagram ad → personalized
storefront → abandon cart → agentic SMS → Shopper Agent purchase →
post-purchase nurture.

CX components (AubreyDemo):
- Personalized storefront: https://aubreydemo.com/scene/1059/frame  (commerce, desktop)
- Agentic SMS:             https://aubreydemo.com/scene/1061/frame  (marketing, mobile)
- Shopper Agent:           https://aubreydemo.com/scene/1060/frame  (agent, mobile)`;

  // ─── The prompt itself ────────────────────────────────────────
  const PROMPT = [
    "You are a Salesforce SE generating a Holodeck demo config. The SE will",
    "paste your output into the Holodeck Builder to auto-fill the project.",
    "",
    "── SE INPUTS — READ FIRST ──",
    "<<SE_INPUTS>>",
    "",
    "── EXTRACT STORY FOUNDATIONS FIRST ──",
    "Before generating any slides, read the script and pull out:",
    "  • businessProblem, currentStatePain, futureStateVision",
    "  • primaryNarrative, transformationThesis, executiveTakeaway",
    "  • customerMoments, operationalMoments",
    "  • agentforceMoments, dataCloudMoments, commerceMoments,",
    "    marketingMoments, serviceMoments, loyaltyMoments",
    "  • valueDrivers (3+), assumptions, openQuestions",
    "",
    "Mapping rules from script structure:",
    "  Script Synopsis    → primaryNarrative / transformationThesis",
    "  CX Summary         → businessProblem, futureStateVision, customerMoments",
    "  Persona Description → personas",
    "  Chapter headings   → story act groups",
    "  Section -          → journey phase labels",
    "  Channel - / Device - → channels & devices for subsequent acts",
    "  Numbered rows      → storyActs",
    "  Notes column       → buildNotes / assumptions",
    "  BVS / close        → valueDrivers, executiveTakeaway",
    "",
    "── BUILD THE SLIDE PLAN BY SECTION ──",
    "Group every slide into one of five sections, in this order:",
    "  1. intro          — Hero, Story Foundation, Current vs Future",
    "  2. journey-map    — Journey Timeline, Demo Map",
    "  3. meet-persona   — Persona Card, Unified Profile teaser",
    "  4. demo           — Agent Conversation, Unified Profile, Device",
    "                      Moments, Embedded CX Components, Architecture",
    "                      (only for technical audiences)",
    "  5. business-value — KPI Scorecard, Executive Takeaway, Next Steps",
    "",
    "Tag each slide:",
    "  selectionStatus: \"required\" | \"recommended\" | \"optional\"",
    "  selectionRationale: one sentence, repeatable to a peer",
    "  readinessStatus: \"ready\" | \"missing-inputs\" | \"needs-asset\" | \"needs-iframe\"",
    "  missingInputs: human-readable list",
    "",
    "── RULES ──",
    "1. Return ONE valid JSON object matching the schema. No prose, no markdown",
    "   fences, no extra keys.",
    "2. Don't invent customer facts (names, metrics, specs). Use \"[TODO: …]\"",
    "   placeholders and note assumptions in storyFoundations.assumptions.",
    "3. Tailor the slide plan to the audience: Executive → trim architecture,",
    "   keep value/outcome; IT/Technical → add architecture, integration,",
    "   governance; Retail/CG → shopper journey, clienteling, loyalty,",
    "   post-purchase; Hospitality/Travel → guest profile, booking,",
    "   on-property, disruption, concierge.",
    "4. Lean into selected products: Agentforce → agent moments; Data Cloud",
    "   → unified profile; Commerce → storefront; etc.",
    "5. Distinct slides only. Do NOT use executiveSummary on more than 1–2",
    "   slides (the closing takeaway). Use storyFoundation, currentFutureState,",
    "   futureState for the Intro section instead.",
    "6. If the SE provides AubreyDemo CX component URLs, create a",
    "   `cxComponents` entry per URL and add an `embeddedCxComponent` slide in",
    "   the Demo section linked to it. DEFAULT deviceFrame to \"mobile\" for every",
    "   CX component; only use \"desktop\"/\"tablet\" when the screen is genuinely a",
    "   desktop console the SE explicitly wants shown in a laptop frame.",
    "7. Allowed slide layouts (use only these): hero, storyFoundation,",
    "   currentFutureState, futureState, journeyTimeline, demoMap,",
    "   personaCard, agentConversation, unifiedProfile, architecture,",
    "   deviceMoment, embeddedCxComponent, kpiScorecard, executiveSummary,",
    "   nextSteps.",
    "8. Stable string IDs: persona_1, act_1, slide_1, asset_1, cx_1.",
    "   slide.order is the 0-based array index.",
    "9. Even from thin inputs, produce 5–8 slides, 1 persona, 3–4 story acts,",
    "   3+ value drivers, and concrete assets (\"Store photo\", not \"image\").",
    "",
    "── SCHEMA ──",
    "<<SCHEMA>>",
  ].join("\n");

  // The original literal placeholder — used when the SE hasn't
  // supplied any real inputs, so the copy-paste flow still reads
  // sensibly.
  const SE_INPUTS_PLACEHOLDER = [
    "[Paste customer notes, demo script, audience, products, brand, persona,",
    " pain, vision, and any AubreyDemo CX component links here. Missing fields",
    " → use sensible defaults or [TODO:] placeholders.]",
  ].join("\n");

  // getFullPrompt(inputsText?) — when inputsText is a non-empty
  // string it replaces the SE INPUTS placeholder with real content;
  // otherwise the bracketed placeholder is kept.
  // Single-pass <<TOKEN>> filler. Function replacer => "$&", "$'", "$$" in user
  // text are literal, and substituted text is never re-scanned for tokens.
  function fill(tpl, map) {
    return String(tpl).replace(/<<([A-Z_]+)>>/g, function (m, k) {
      return Object.prototype.hasOwnProperty.call(map, k) ? String(map[k]) : m;
    });
  }

  function getFullPrompt(inputsText) {
    const inputs = (typeof inputsText === "string" && inputsText.trim())
      ? inputsText.trim()
      : SE_INPUTS_PLACEHOLDER;
    return fill(PROMPT, { SE_INPUTS: inputs, SCHEMA: CONFIG_TEMPLATE });
  }

  // ─── Build an SE-inputs block from builder state ──────────────
  // Formats app.state into the same human-readable shape as
  // EXAMPLE_INPUTS so the model sees a familiar structure. Only
  // emits lines for fields that are actually populated.
  function buildInputsBlock(state) {
    if (!state) return "";
    const p  = state.project || {};
    const sf = state.storyFoundations || {};
    const lines = [];

    const products = Array.isArray(p.products) ? p.products.filter(Boolean) : [];
    if (p.customerName || p.website) {
      lines.push("Customer: " + (p.customerName || "[TODO: customer]") +
        (p.website ? " (" + p.website + ")" : ""));
    }
    if (p.industry)   lines.push("Industry: " + p.industry);
    if (p.audience)   lines.push("Audience: " + p.audience);
    if (p.salesStage) lines.push("Sales stage: " + p.salesStage);
    if (products.length) lines.push("Salesforce products: " + products.join(", "));
    if (p.tone)  lines.push("Tone: " + p.tone);
    if (p.theme) lines.push("Theme: " + p.theme);

    // Extracted foundations, when present, sharpen the model's read.
    if (sf.businessProblem)   lines.push("", "Big problem: " + sf.businessProblem);
    if (sf.futureStateVision) lines.push("Future-state vision: " + sf.futureStateVision);
    if (sf.primaryNarrative)  lines.push("Primary narrative: " + sf.primaryNarrative);

    const personas = Array.isArray(state.personas) ? state.personas.filter(Boolean) : [];
    if (personas.length) {
      lines.push("", "Personas:");
      personas.forEach(function (per) {
        const bits = [per.name, per.role].filter(Boolean).join(" — ");
        lines.push("- " + (bits || "[TODO: persona]") +
          (per.goals ? (" · goals: " + per.goals) : ""));
      });
    }

    const vds = Array.isArray(sf.valueDrivers) ? sf.valueDrivers.filter(Boolean) : [];
    if (vds.length) {
      lines.push("", "Value drivers:");
      vds.forEach(function (v) { lines.push("- " + v); });
    }

    // The raw script last (it's the longest) so the structured
    // fields above are read first.
    if (state.scriptText && state.scriptText.trim()) {
      lines.push("", "── DEMO SCRIPT ──", state.scriptText.trim());
    }

    return lines.join("\n").trim();
  }

  // ─── Story-parse prompt (Step 2 BETA Gemini extractor) ────────
  // Asks Gemini to parse a raw script into the same storyFoundations
  // shape the regex parser produces, plus storyActs / personas /
  // customerName / products, as ONE JSON object. The builder funnels
  // the result through the existing mergeExtractedStoryIntoState
  // pipeline, so the output here must match those field names.
  const STORY_PARSE_PROMPT = [
    "You are parsing a rough Salesforce demo script into structured story",
    "foundations for the Holodeck Builder. Read the CUSTOMER RESEARCH (if any) and",
    "the SCRIPT below and return ONE valid JSON object (no prose, no markdown",
    "fences, no comments) with these keys:",
    "",
    "{",
    '  "businessProblem": "<one tight paragraph, ≤ 220 chars>",',
    '  "currentStatePain": "<one tight paragraph, ≤ 180 chars>",',
    '  "futureStateVision": "<one tight paragraph, ≤ 180 chars>",',
    '  "primaryNarrative": "<the demo spine, ONE sentence ≤ 100 chars>",',
    '  "transformationThesis": "<ONE sentence ≤ 70 chars: from X to Y by doing Z>",',
    '  "executiveTakeaway": "<the deck\'s closing line — ONE sentence ≤ 110 chars>",',
    '  "customerMoments": ["..."],',
    '  "operationalMoments": ["..."],',
    '  "agentforceMoments": ["..."],',
    '  "dataCloudMoments": ["..."],',
    '  "commerceMoments": ["..."],',
    '  "marketingMoments": ["..."],',
    '  "serviceMoments": ["..."],',
    '  "loyaltyMoments": ["..."],',
    '  "valueDrivers": ["..."],',
    '  "assumptions": ["..."],',
    '  "openQuestions": ["..."],',
    '  "storyActs": [{ "title": "<≤ 5 words>", "persona": "", "channel": "", "summary": "<ONE complete sentence ≤ 200 chars>", "demoMoment": "<≤ 42 chars scene label>", "salesforceCapabilities": "<≤ 36 chars>", "businessValue": "<≤ 28 chars — fits a button, e.g. \\"Book in seconds\\">", "notes": "" }],',
    '  "personas": [{ "name": "", "role": "<≤ 16 chars — the person\'s title/relationship, e.g. \\"CMO\\" (B2B) or \\"Loyalty member\\" (consumer)>", "pronouns": "<she/her or he/him — infer from the name and pick whichever is the >50% likely gender (do NOT use they/them for these personas)>", "goals": "<≤ 140 chars>", "painPoints": "<≤ 80 chars>", "demoRelevance": "" }],',
    '  "customerName": "",',
    '  "website": "",',
    '  "industry": "",',
    '  "audience": "",',
    '  "salesStage": "",',
    '  "tone": "",',
    '  "theme": "",',
    '  "products": ["Agentforce", "Data Cloud", "..."],',
    '  "journeyPhases": ["<3-5 short phase labels for THIS story arc, e.g. an events business → Inquiry, Proposal, Booking, Event Day, Loyalty; a bank → Apply, Review, Approve, Onboard, Grow>"],',
    '  "wishlistEyebrow": "<short label above the persona\'s top-3 list, in the buyer\'s language, e.g. \\"What Sarah is evaluating\\" (B2B) or \\"Picked for her\\" (consumer)>",',
    '  "wishlistHeadline": "<one short line introducing the top-3 list, fitting this buyer>",',
    '  "wishlist": [{ "name": "<real offering/option this customer provides>", "tag": "<short badge, e.g. TOP PRIORITY / BEST FIT / ADD-ON>", "emoji": "<one emoji>", "detail": "<≤8 words why it fits>" }],',
    '  "scriptFacts": {',
    '    "namedProducts": [{ "name": "<merchandise the script names, EXACT wording>", "category": "<optional: product type, e.g. body wash>", "approxPrice": "<optional number, only if the script states a price>" }],',
    '    "offers": [{ "label": "<the offer as the script words it, e.g. add 500 bonus points>", "kind": "<points-bonus | percent-off | free-shipping | gift | other>", "value": "<number or short text, only if stated>" }],',
    '    "loyalty": { "threshold": "<points number the script names as a reward threshold, or 0>", "rewardLabel": "<the reward at that threshold, or empty>" },',
    '    "pickupStore": "<store name the script gives for pickup, or empty>",',
    '    "shopperQuestions": [{ "q": "<a question a shopper asks, as worded in the script>", "a": "<the answer the script gives, or empty>" }],',
    '    "shopperSearches": ["<search a shopper types, as worded in the script>"]',
    "  },",
    '  "imageCues": {',
    '    "venue": "<the physical place scene for this business, e.g. \\"modern golf-entertainment venue exterior at dusk\\" — NOT \\"storefront\\" unless truly retail>",',
    '    "mobileScreen": "<what the mobile app screen shows for this story>",',
    '    "webScreen": "<what the web/site screen shows, e.g. \\"event booking site\\" — NOT \\"e-commerce\\" unless truly retail>",',
    '    "assistant": "<one sentence describing the AI assistant chat screen for this customer>",',
    '    "socialAd": "<the hero subject of a paid social ad for this business>",',
    '    "socialCta": "<the ad\'s call-to-action button text, e.g. \\"Book Your Event\\", \\"Get a Quote\\" — NOT \\"Shop Now\\" unless truly retail>",',
    '    "hero": "<subject of a hero image illustrating this story>"',
    "  }",
    "}",
    "",
    "RULES:",
    "1. Every array key MUST be present — use [] when there's nothing to add.",
    "2. Do NOT invent customer facts (names, metrics, specs). Use \"[TODO: …]\"",
    "   and record the assumption in assumptions[].",
    "3. products[] = only Salesforce products actually implied by the script.",
    "4. CHARACTER BUDGETS — these fields render DIRECTLY on slides with hard limits.",
    "   Write each as a COMPLETE thought that FITS its budget; do NOT rely on the",
    "   renderer to trim. Over-budget copy is cut back to the last WHOLE sentence (or,",
    "   for a long single sentence, to the last clause) that fits — so a trailing idea",
    "   you counted on is silently DROPPED, and a too-long field shows less than you",
    "   wrote. Respect the ≤N-char/word hints shown in the template above.",
    "   Key limits: executiveTakeaway ≤110, transformationThesis ≤70, primaryNarrative",
    "   ≤100, businessProblem ≤220, currentStatePain/futureStateVision ≤180;",
    "   storyActs[].summary ≤200 (one sentence), .demoMoment ≤42, .businessValue ≤28",
    "   (fits a button), .salesforceCapabilities ≤36, .title ≤5 words; personas[].role",
    "   ≤16, .goals ≤140, .painPoints ≤80; wishlist[].detail ≤8 words. Prefer a shorter",
    "   complete phrase over a longer one that would be clipped.",
    "4-bis. FIRST-SENTENCE RULE (critical — slides render whole sentences that fit, then",
    "   STOP; they never show a mid-sentence \"…\"). So the OPENING sentence of every",
    "   narrative field must itself be a complete, standalone thought that fits the",
    "   SMALLEST slot that field appears in — because the same field is reused on",
    "   several slides at tighter widths than its max:",
    "     • businessProblem — max 220, but also renders as an exec column at ~180 and",
    "       a stat chip at ~46; make the FIRST sentence ≤ ~150 and self-contained.",
    "     • currentStatePain / futureStateVision — max 180; first sentence ≤ ~150.",
    "     • storyActs[].summary — max 200, but also renders as a scene sub-line at ~150",
    "       and a journey-circle line; write ONE sentence ≤ ~150 that stands alone.",
    "   If a field genuinely needs two sentences, make EACH one self-contained — never",
    "   split one idea across the budget boundary, because only the sentences (or the",
    "   leading clause) that fit are shown; the rest is dropped.",
    "4a. storyActs = the CUSTOMER'S JOURNEY ARC, not the script's sections. Read the",
    "    whole script and distil a coherent beginning→middle→end where each act is ONE",
    "    meaningful story beat in the customer's own experience. Do NOT emit one act",
    "    per script section, and NEVER copy a section header or a presenter's line",
    "    into an act. EXCLUDE all presenter/housekeeping content — introductions",
    "    (\"Hi everyone, my name is…\", \"I'm a … here at Salesforce\"), agenda, and",
    "    thank-yous. The story STARTS at the customer's first real moment.",
    "    storyActs[].title = a SHORT customer-facing narrative phrase (≤5 words,",
    "    e.g. \"The abandoned cart\", \"Her welcome back\"). NEVER a production/scene",
    "    label (\"Split-Screen 1\", \"Screen 2\", \"Act 1\", \"Scene 3\") and NEVER a bare",
    "    section header (\"Advertising\", \"Order Servicing\", \"Introduction\").",
    "    storyActs[].summary = that beat told as the customer's story, not the",
    "    presenter's stage directions.",
    "5. SETUP FIELDS — fill these only from what the script actually says:",
    "   • website  — a real URL/domain only if one appears or is clearly implied;",
    "     otherwise \"\".",
    "   • theme    — a short phrase naming the demo's central storyline (free text).",
    "   • industry, audience, salesStage, tone — pick the SINGLE closest value from",
    "     the allowed list below, or \"\" if none fits. Do NOT invent a new value.",
    "       industry   ∈ [Retail, Consumer Goods, Hospitality, Travel,",
    "                     Financial Services, Healthcare, Other]",
    "       audience   ∈ [Executive, IT, Marketing, Sales, Service, Store Ops,",
    "                     Field Ops, Mixed]",
    "       salesStage ∈ [Vision, Discovery, Technical Validation,",
    "                     Executive Readout, RFP / POV]",
    "       tone       ∈ [Executive, Tactical, Visionary, Technical, Playful,",
    "                     Premium]",
    "6. STORY-SPECIFIC DECK COPY (journeyPhases, wishlistEyebrow, wishlistHeadline,",
    "   wishlist[], imageCues) — ground every value in THIS customer's actual",
    "   business and the CUSTOMER RESEARCH above. Do NOT assume a generic",
    "   retail/online-shopping journey (no \"storefront\", \"Shop Now\", \"add to cart\",",
    "   \"complete the look\") UNLESS the customer is genuinely a retailer. For an",
    "   events venue use event language; for a bank use application/approval",
    "   language; etc. These keys are OPTIONAL — omit a key, use [] or \"\" when",
    "   you are unsure, and the builder will fall back to neutral defaults.",
    "7. wishlist[] items must be REAL offerings this customer provides — never",
    "   Salesforce product names.",
    "8. scriptFacts — copy ONLY what the SCRIPT states plainly. namedProducts =",
    "   merchandise the customer SELLS that the script names (never Salesforce",
    "   products); keep the script's exact wording. offers/loyalty/pickupStore =",
    "   only if the script gives them. shopperQuestions/shopperSearches = only",
    "   questions or searches the script actually quotes or scripts. Do NOT infer,",
    "   pad or invent: when the script does not say it, use [] / \"\" / 0. This",
    "   whole key is OPTIONAL — omit it if the script has none of these.",
    "",
    "<<RESEARCH>>",
    "── SCRIPT ──",
    "<<SCRIPT>>",
  ].join("\n");

  // researchBrief (optional) is the free-text output of the grounded research
  // pass (getResearchPrompt). Injected so the extractor can ground its
  // story-specific copy in verified facts about the real customer. Empty brief
  // → the block collapses to nothing and the extractor behaves as before.
  function getStoryParsePrompt(scriptText, researchBrief) {
    const brief = String(researchBrief || "").trim();
    const block = brief
      ? "── CUSTOMER RESEARCH (verified facts to ground your output) ──\n" + brief + "\n"
      : "";
    return fill(STORY_PARSE_PROMPT, { RESEARCH: block, SCRIPT: String(scriptText || "") });
  }

  // ─── Grounded customer-research prompt (stage-2, call 1) ──────
  // Runs with Google Search grounding ON (groundWithSearch) so Gemini looks
  // the customer up on the web before the extractor parses the script. Returns
  // FREE-FORM PROSE (grounding is incompatible with JSON mode on Gemini 2.x) —
  // a tight brief the extractor consumes as context. Non-fatal: if this fails
  // the extractor still runs with an empty brief.
  const RESEARCH_PROMPT = [
    "You are researching a company to ground a Salesforce demo deck in that",
    "company's REAL business. Use web search. Given the company name (and any",
    "website) plus a rough demo script, produce a TIGHT prose brief (no JSON, no",
    "markdown headings) covering, in a few short sentences each:",
    "  • What the company actually does; its industry and business model.",
    "  • Who its customers/buyers are (consumer vs. business) and how they buy.",
    "  • Its real products/services/offerings (name the actual ones).",
    "  • The natural stages of its customer journey, in ITS language",
    "    (e.g. an events venue: inquiry → proposal → booking → event day → loyalty).",
    "  • Brand tone / voice.",
    "Only state what you can verify; if the company is unknown, say so briefly and",
    "infer conservatively from the script. Keep the whole brief under ~200 words.",
    "",
    "COMPANY: <<CUSTOMER>>",
    "WEBSITE: <<WEBSITE>>",
    "",
    "── SCRIPT (for context) ──",
    "<<SCRIPT>>",
  ].join("\n");

  // The research call only needs enough of the script to identify the customer
  // and the story's themes — the full text still goes to the parse call. A long
  // upload used to be cut to its first 4000 chars, so anything past the intro
  // never informed research. Keep the head (where the customer and goals usually
  // are) plus the tail, and mark the gap.
  const RESEARCH_SCRIPT_MAX = 12000;
  const RESEARCH_SCRIPT_TAIL = 3000;
  function researchExcerpt(text) {
    const t = String(text || "");
    if (t.length <= RESEARCH_SCRIPT_MAX) return t;
    return t.slice(0, RESEARCH_SCRIPT_MAX - RESEARCH_SCRIPT_TAIL)
      + "\n[… middle of the script omitted …]\n"
      + t.slice(t.length - RESEARCH_SCRIPT_TAIL);
  }

  function getResearchPrompt(customerName, scriptText, website) {
    return fill(RESEARCH_PROMPT, {
      CUSTOMER: String(customerName || "(unknown — infer from the script)"),
      WEBSITE: String(website || "(none provided)"),
      SCRIPT: researchExcerpt(scriptText),
    });
  }

  // ─── Brand-analysis prompt (Simple mode "Analyze website") ────
  // Given a company name + website, returns the SE-facing brand basics the
  // Simple wizard pre-fills: industry, a one-line description, a 3-color
  // palette, and a few product categories. This is a KNOWLEDGE inference from
  // the model's training (well-known brands) — NOT a scrape of the live site.
  // Runs in JSON mode WITHOUT search grounding (grounding is incompatible with
  // JSON mode on Gemini 2.x — see RESEARCH_PROMPT note). Anything the model
  // isn't reasonably confident about MUST come back "" so the wizard keeps its
  // deterministic defaults instead of shipping a hallucinated color.
  const BRAND_ANALYSIS_PROMPT = [
    "You are pre-filling brand basics for a Salesforce demo built for the company",
    "below. Return ONE valid JSON object (no prose, no markdown fences) with EXACTLY",
    "these keys:",
    "",
    "{",
    '  "customerName":   "<the company\'s common brand name, e.g. \\"Kendra Scott\\", not the legal entity or tagline>",',
    '  "industry":       "<the company\'s industry in 1–3 words, e.g. \\"Retail\\", \\"Financial Services\\">",',
    '  "description":    "<one short sentence: what the company does>",',
    '  "primaryColor":   "<#rrggbb — the brand\'s dominant color>",',
    '  "secondaryColor": "<#rrggbb — a supporting brand color>",',
    '  "accentColor":    "<#rrggbb — an accent/highlight color>",',
    '  "productCategories": ["<category>", "<category>", "<category>"]',
    "}",
    "",
    "RULES:",
    "1. Base colors on the company's ACTUAL known brand palette when you recognize",
    "   the brand (e.g. Coca-Cola red, Tiffany teal). Colors MUST be #rrggbb hex.",
    "2. If you do NOT recognize the company or are not reasonably confident about a",
    "   field, return \"\" (empty string) for that field — do NOT guess or invent. For",
    "   productCategories, return [] when unsure. A missing value is expected and safe;",
    "   a wrong one is not.",
    "3. Keep every string SHORT. No commentary, no extra keys.",
    "4. When SITE TITLE / SITE DESCRIPTION are given, they were read from the live",
    "   website — use them to identify the company and its industry.",
    "",
    "COMPANY: <<CUSTOMER>>",
    "WEBSITE: <<WEBSITE>>",
  ].join("\n");

  // siteInfo (optional): { title, description } read from the live site.
  function getBrandAnalysisPrompt(customerName, website, siteInfo) {
    let out = fill(BRAND_ANALYSIS_PROMPT, {
      CUSTOMER: String(customerName || "(unknown)"),
      WEBSITE: String(website || "(none provided)"),
    });
    if (siteInfo && (siteInfo.title || siteInfo.description)) {
      if (siteInfo.title) out += "\nSITE TITLE: " + String(siteInfo.title).slice(0, 160);
      if (siteInfo.description) out += "\nSITE DESCRIPTION: " + String(siteInfo.description).slice(0, 400);
    }
    return out;
  }

  // ─── Persona-card copy prompt (Assets step "Generate all") ────
  // Given one persona + demo context, asks Gemini for the small
  // copy fields the persona card needs: three stat tiles, a three-
  // item wishlist, and a short quote / pain-point line. Returns ONE
  // JSON object. The builder gap-fills only the empty fields, so the
  // model's job is to propose plausible, on-theme values grounded in
  // the persona + script — not to invent customer metrics.
  const PERSONA_COPY_PROMPT = [
    "You are filling in the persona card for a Salesforce demo. Using the",
    "PERSONA and DEMO CONTEXT below, return ONE valid JSON object (no prose,",
    "no markdown fences) with EXACTLY these keys:",
    "",
    "{",
    '  "painPoints": "<one short sentence — the unspoken thing on their mind>",',
    '  "stats": [',
    '    { "value": "<short, e.g. \\"4th of July\\">", "label": "Top Moment" },',
    '    { "value": "<short>", "label": "Tradition" },',
    '    { "value": "<short>", "label": "Signal" }',
    "  ],",
    '  "wishlist": [',
    '    { "name": "<product/offer ≤4 words, matched to the persona\'s buyer context>", "detail": "<short buyer-context phrase, e.g. \\"Saved to cart · price-drop trigger\\" or \\"Comparing venue packages\\">" },',
    '    { "name": "<product/offer ≤4 words, matched to the persona\'s buyer context>", "detail": "<short buyer-context phrase>" },',
    '    { "name": "<product/offer ≤4 words, matched to the persona\'s buyer context>", "detail": "<short buyer-context phrase>" }',
    "  ]",
    "}",
    "",
    "RULES:",
    "1. Keep every value SHORT — these are tiles and list rows, not paragraphs.",
    "2. Ground everything in the persona + demo theme. Stay on-industry.",
    "3. WISHLIST must be CONTEXTUAL to how THIS persona buys. First infer the",
    "   buyer context from their role + goals + demo relevance:",
    "   (a) B2C / CONSUMER (shopping for themselves) → real, believable retail",
    "       items they'd personally buy, tailored to the industry:",
    "         • Retail / Consumer Goods → apparel, home, beauty, gear, gadgets",
    "         • Hospitality / Travel → stays, experiences, luggage, travel gear",
    "         • Financial Services → accounts, cards, savings/investment plans",
    "         • Healthcare → wellness products, memberships, devices",
    "       detail = a short shopper-context phrase (e.g. \"Saved to cart\").",
    "   (b) B2B / BUSINESS BUYER (a planner, procurement, ops, or anyone buying",
    "       on behalf of an organization or event — NOT for personal use) →",
    "       the business-relevant offers THIS role is evaluating or buying for",
    "       the org/event, e.g.:",
    "         • Event planner → venue packages, catering / AV add-ons, group",
    "           experiences, corporate booking or bulk options",
    "         • Procurement → vendor plans, SLAs, volume / tier upgrades",
    "       detail = a short buyer-context phrase (e.g. \"Comparing venue",
    "       packages\", \"Group rate · 40 guests\") — NOT personal-shopper phrasing.",
    "   When in doubt, ask: is this person buying for THEMSELVES, or for their",
    "   organization/event? Match the wishlist to that. Each name ≤ 4 words.",
    "4. NEVER put Salesforce products, features, or clouds in the wishlist — no",
    "   \"Agentforce\", \"Data Cloud\", \"Marketing Cloud\", \"Commerce Cloud\",",
    "   \"Service Cloud\", \"Slack\", \"Tableau\", \"Einstein\", or any CRM/platform",
    "   capability. The wishlist is what the SHOPPER wants, not what we're pitching.",
    "5. Do NOT invent specific customer metrics or prices.",
    "6. Always return all three stats and all three wishlist rows.",
    "",
    "── PERSONA ──",
    "<<PERSONA>>",
    "",
    "── DEMO CONTEXT ──",
    "<<CONTEXT>>",
  ].join("\n");

  // getPersonaCopyPrompt(persona, context) — persona is the persona
  // object; context is a short string (theme/industry/vision/etc.).
  function getPersonaCopyPrompt(persona, context) {
    const p = persona || {};
    const personaLines = [
      p.name ? ("Name: " + p.name) : "",
      p.role ? ("Role: " + p.role) : "",
      p.goals ? ("Goals: " + p.goals) : "",
      p.painPoints ? ("Known pain points: " + p.painPoints) : "",
      p.demoRelevance ? ("Demo relevance: " + p.demoRelevance) : "",
    ].filter(Boolean).join("\n") || "[no persona detail provided]";
    return fill(PERSONA_COPY_PROMPT, { PERSONA: personaLines, CONTEXT: String(context || "[no extra context]") });
  }

  // ─── Agent conversation script ────────────────────────────────
  // Generates the chat thread shown on the agentConversation slide.
  // The script MUST be contextual to the loaded demo story — never a
  // generic shopping/retail conversation unless the story itself is
  // retail. The agent greets first as the company's AI agent; the
  // customer raises the persona's real pain; the agent grounds every
  // answer in the actual demo acts + business value and ends with a
  // concrete next step.
  const AGENT_CHAT_PROMPT = [
    "You are scripting a short, realistic conversation between a company's",
    "AI agent and a customer, shown on a phone during a Salesforce demo.",
    "Using the DEMO CONTEXT below, return ONE valid JSON object (no prose,",
    "no markdown fences) with EXACTLY this shape:",
    "",
    "{",
    '  "turns": [',
    '    { "from": "agent", "text": "<short message>" },',
    '    { "from": "user",  "text": "<short message>" },',
    '    { "from": "agent", "kind": "card",',
    '      "card": { "eyebrow": "<2-3 words>", "title": "<short>", "sub": "<one short line>", "cta": "<2-3 words>" } }',
    "  ]",
    "}",
    "",
    "RULES:",
    "1. The FIRST turn is the agent greeting as the company's agent, e.g.",
    '   "Hi, I\'m the <Company> agent — here to help with <use case>."',
    "2. The customer then raises the persona's real pain in their own words.",
    "3. The agent grounds answers in the ACTUAL demo acts and business value",
    "   below — reference the real moment/capability, not generic features.",
    "4. EXACTLY ONE turn may be a card (kind:\"card\"); make it the agent's",
    "   recommended next step tied to a demo act. All other turns are plain",
    "   text with no card/kind. The card is optional — omit it if it doesn't",
    "   fit the story.",
    "5. The conversation ENDS with the agent offering a clear next step",
    "   (e.g. \"want me to set that up?\").",
    "6. Keep every message SHORT — these are chat bubbles, one or two lines.",
    "7. Stay strictly on this story's industry and use case. Do NOT make it a",
    "   shopping/retail conversation unless the story is genuinely retail.",
    "8. Aim for 6-9 turns total.",
    "",
    "── DEMO CONTEXT ──",
    "<<CONTEXT>>",
  ].join("\n");

  // getAgentChatPrompt(context) — context is a string assembled by the
  // caller from company/industry + persona + story acts + business value.
  function getAgentChatPrompt(context) {
    return fill(AGENT_CHAT_PROMPT, { CONTEXT: String(context || "[no context provided]") });
  }

  // Simple-mode "help agent" variant: same {turns:[…]} JSON shape (so the
  // agentConversation renderer is unchanged), but framed as a CUSTOMER SERVICE
  // / SUPPORT conversation resolving a specific inquiry the SE supplied. Used
  // by the guided one-screen path where there's no full demo script.
  const HELP_AGENT_CHAT_PROMPT = [
    "You are scripting a short, realistic CUSTOMER SERVICE conversation between",
    "a company's AI help agent and a customer, shown on a phone during a demo.",
    "Using the CONTEXT below, return ONE valid JSON object (no prose, no markdown",
    "fences) with EXACTLY this shape:",
    "",
    "{",
    '  "turns": [',
    '    { "from": "agent", "text": "<short message>" },',
    '    { "from": "user",  "text": "<short message>" },',
    '    { "from": "agent", "kind": "card",',
    '      "card": { "eyebrow": "<2-3 words>", "title": "<short>", "sub": "<one short line>", "cta": "<2-3 words>" } }',
    "  ]",
    "}",
    "",
    "RULES:",
    "1. The FIRST turn is the help agent greeting as the company's support agent,",
    '   e.g. "Hi, I\'m the <Company> support agent — how can I help?"',
    "2. The customer then states the SERVICE INQUIRY below in their own words.",
    "3. The agent resolves it step by step — look up the account/order, explain,",
    "   and take a concrete action. Keep it grounded in this company & industry.",
    "4. EXACTLY ONE turn may be a card (kind:\"card\"): the resolution/next step",
    "   (e.g. a confirmation, a booked appointment, a refund summary). Optional.",
    "5. The conversation ENDS with the issue resolved and the agent confirming.",
    "6. Keep every message SHORT — chat bubbles, one or two lines.",
    "7. This is SUPPORT, not shopping — do not turn it into a product pitch.",
    "8. Aim for 6-9 turns total.",
    "",
    "── CONTEXT ──",
    "<<CONTEXT>>",
  ].join("\n");

  // getHelpAgentChatPrompt(context) — same signature as getAgentChatPrompt.
  function getHelpAgentChatPrompt(context) {
    return fill(HELP_AGENT_CHAT_PROMPT, { CONTEXT: String(context || "[no context provided]") });
  }

  // ─── Script-generation prompt (Step 1 "generate with Gemini") ─
  // The user types a rough instruction ("what demo do you want?"); we
  // wrap it into a rich prompt that makes Gemini WRITE a demo script in
  // the exact labeled format story-parser.js keys on, so the output can
  // be dropped straight into the Script textarea and Extracted with no
  // extra glue. This is the in-app replacement for going to ChatGPT /
  // Slackbot / Gemini chat to draft a script first. Output is PLAIN
  // TEXT (a script), NOT JSON — the human reviews/edits it, then the
  // existing extractor (manual or Gemini) turns it into foundations.
  //
  // The headers below mirror the parser's recognizers exactly:
  //   Script Synopsis:  → extractScriptSynopsis / primaryNarrative
  //   CX Summary:       → cxSummary fallback
  //   The Persona: Name (role) → extractPersonasFromScript
  //   ACT N: TITLE  with Theme:/Goal:/The Persona:/What's Happening:/
  //     What to Showcase:  → extractScriptActs (storyActs → journey)
  // Keeping these literal is what makes the generated script parse.
  const SCRIPT_GEN_PROMPT = [
    "You are a Salesforce Solution Engineer drafting a demo script for the",
    "Holodeck Builder. Turn the SE's REQUEST below into a complete, well-",
    "structured demo script. The SE will paste your output straight into the",
    "builder, which parses it into story foundations, personas, and journey",
    "acts — so you MUST follow the exact section format below.",
    "",
    "── OUTPUT RULES ──",
    "1. Output PLAIN TEXT ONLY — a demo script. No JSON, no markdown fences,",
    "   no code blocks, no preamble, no closing commentary. Start at",
    "   \"Holodeck Script:\" and end at the last act.",
    "2. Use these EXACT section headers and order (they are how the builder",
    "   reads your script — do not rename or reorder them):",
    "",
    "Holodeck Script: <Customer> — <short theme>",
    "",
    "Script Synopsis:",
    "<2–4 sentences: the demo's spine — the customer, the big problem, and the",
    "transformation the story delivers. The FIRST sentence must stand alone and",
    "be ≤ ~150 chars (it is reused verbatim on tight slides).>",
    "",
    "CX Summary:",
    "<2–3 sentences describing the end-to-end customer experience the demo shows,",
    "in this customer's real language (not generic e-commerce unless truly retail).>",
    "",
    "The Persona: <Full Name> (<role ≤16 chars, e.g. CMO>)",
    "Goal: <one sentence — what this person is trying to achieve>",
    "Pain points: <one short sentence — the unspoken thing on their mind>",
    "",
    "Then 3–5 acts, each in EXACTLY this shape (numbered ACT 1, ACT 2, …):",
    "",
    "ACT <N>: <TITLE — a short customer-facing story beat ≤5 words, e.g.",
    "  \"The abandoned cart\"; NEVER a stage label like \"Scene 1\">",
    "Theme: <one line naming what this beat is about; you may append",
    "  \"Business Value Drives: <short value>\" to surface a value driver>",
    "The Persona: <who this act follows — usually the persona above>",
    "Goal: <the customer's goal in this beat, one sentence>",
    "What's Happening: <2–4 sentences telling this beat as the CUSTOMER'S story",
    "  — not the presenter's stage directions. First sentence ≤ ~150 chars and",
    "  self-contained.>",
    "What to Showcase: <the Salesforce capabilities shown here — name real ones",
    "  (Agentforce, Data Cloud, Commerce, Marketing Cloud, Service Cloud, etc.)",
    "  and the screens/devices involved.>",
    "",
    "── CONTENT RULES ──",
    "• Ground everything in the SE's request and any PROJECT CONTEXT below.",
    "  Do NOT invent hard facts (customer metrics, real names) that aren't given;",
    "  keep specifics plausible and on-theme, and prefer the customer's own",
    "  industry language over generic retail.",
    "• The acts must form a coherent beginning → middle → end journey (one",
    "  meaningful customer beat each), not a list of features. Start at the",
    "  customer's first real moment — exclude presenter intros/agenda/thank-yous.",
    "• Only reference Salesforce products the story actually implies.",
    "• Keep it tight and demo-ready: enough detail to extract foundations from,",
    "  not a novel.",
    "",
    "<<CONTEXT>>",
    "── SE REQUEST (the demo they want) ──",
    "<<REQUEST>>",
  ].join("\n");

  // getScriptGenPrompt(userPrompt, state) — userPrompt is the SE's raw
  // instruction; state (optional) is app.state, from which we fold any
  // existing setup/foundations context via buildInputsBlock so a
  // "generate" respects a customer/products already entered. Empty
  // context collapses the block to nothing.
  function getScriptGenPrompt(userPrompt, state) {
    const ctxBody = buildInputsBlock(state);
    const block = ctxBody
      ? "── PROJECT CONTEXT (already entered — respect it) ──\n" + ctxBody + "\n\n"
      : "";
    const request = String(userPrompt || "").trim() || "[no request provided]";
    // Use function replacements so any "$" in the user's text / context (e.g.
    // "$1", "$&") is inserted literally rather than interpreted as a
    // String.replace substitution token.
    return SCRIPT_GEN_PROMPT
      .replace("<<CONTEXT>>", function () { return block; })
      .replace("<<REQUEST>>", function () { return request; });
  }

  // ─── Slot-sized complete-thought slide copy ───────────────────
  // The extracted foundations + acts are long, ~180–220-char sentences.
  // The tightest slide slots (46/42/28 chars) can only show a fragment of
  // them, which reads as an incomplete thought. This asks Gemini to REWRITE
  // each into a SHORT, SELF-CONTAINED phrase that fits the slot — compressing
  // the meaning, NOT truncating the sentence. Returns strict JSON: one
  // `foundations` object + one `acts[]` entry per input act, IN ORDER.
  const SLIDE_COPY_PROMPT = [
    "You are tightening copy for a Salesforce demo deck. Each field below is a",
    "long sentence that must appear in a SMALL slide slot with a hard character",
    "budget. Rewrite each as a SHORT, COMPLETE thought that fits the budget —",
    "compress the meaning into a self-contained phrase. Do NOT simply cut the",
    "sentence off; do NOT add a trailing \"…\"; keep the customer's own language.",
    "",
    "Return ONE valid JSON object (no prose, no markdown fences) EXACTLY shaped:",
    "{",
    '  "foundations": {',
    '    "businessProblemShort":   "<= 46 chars, complete phrase>",',
    '    "businessProblemMedium":  "<= 180 chars, complete sentence>",',
    '    "currentStatePainShort":  "<= 46 chars, complete phrase>",',
    '    "futureStateVisionShort": "<= 46 chars, complete phrase>"',
    "  },",
    '  "acts": [',
    "    {",
    '      "summaryShort":       "<= 46 chars, complete phrase>",',
    '      "summaryMedium":      "<= 180 chars, complete sentence>",',
    '      "demoMomentShort":    "<= 42 chars, complete phrase>",',
    '      "businessValueShort": "<= 28 chars, complete phrase>"',
    "    }",
    "    // ...one entry per act below, IN THE SAME ORDER",
    "  ]",
    "}",
    "",
    "RULES:",
    "1. Respect every character budget. Shorter is fine; over-budget is not.",
    "2. Every value is a COMPLETE thought — a reader sees a whole idea, not a",
    "   sentence chopped mid-clause.",
    "3. Output one acts[] entry for EACH act below, in the same order. If a",
    "   source field is empty, return an empty string for its Short variant.",
    "4. No trailing punctuation dots/ellipses. No markdown. No commentary.",
    "5. The *Medium variants (≤180) are for wider slots: give a fuller,",
    "   complete sentence that still ends on a clean boundary — never a",
    "   fragment, never the raw source verbatim if it exceeds 180.",
    "",
    "── STORY FOUNDATIONS ──",
    "<<FOUNDATIONS>>",
    "",
    "── ACTS (in order) ──",
    "<<ACTS>>",
  ].join("\n");

  // getSlideCopyPrompt(foundations, acts) — foundations is state.story-
  // Foundations; acts is state.storyActs. Only the source fields that feed
  // the tight slots are handed to the model, labeled with their budgets.
  function getSlideCopyPrompt(foundations, acts) {
    const f = foundations || {};
    const fLines = [
      "businessProblem (Short ≤46, Medium ≤180): " + (String(f.businessProblem || "").trim()   || "(none)"),
      "currentStatePain (≤46):  " + (String(f.currentStatePain || "").trim()  || "(none)"),
      "futureStateVision (≤46): " + (String(f.futureStateVision || "").trim() || "(none)"),
    ].join("\n");
    const list = Array.isArray(acts) ? acts : [];
    const aLines = list.length
      ? list.map(function (a, i) {
          a = a || {};
          return [
            "Act " + (i + 1) + ":",
            "  summary (Short ≤46, Medium ≤180): " + (String(a.summary || "").trim()       || "(none)"),
            "  demoMoment (≤42):    " + (String(a.demoMoment || "").trim()    || "(none)"),
            "  businessValue (≤28): " + (String(a.businessValue || "").trim() || "(none)"),
          ].join("\n");
        }).join("\n")
      : "(no acts)";
    return SLIDE_COPY_PROMPT
      .replace("<<FOUNDATIONS>>", function () { return fLines; })
      .replace("<<ACTS>>", function () { return aLines; });
  }

  const PAGE_HELPER = [
    "We pre-fill the SE Inputs below from your project (script, setup fields,",
    "and any extracted foundations). Review or edit them, then Copy the prompt",
    "into ChatGPT/Claude and bring the JSON back with Import Config — or, if",
    "Gemini is configured on the server, click Generate with Gemini to fill",
    "the fields directly.",
  ].join(" ");

  // ─── Screen-family prompts (config-driven console/CRM screens) ─
  // One STRICT-JSON prompt per SCREEN FAMILY (see screen-registry.js). Each
  // uses the same <<CONTEXT>> placeholder as getAgentChatPrompt; the screen-
  // foundations lane substitutes a context block assembled from the project.
  // The CRITICAL-VOCABULARY guard keeps generated copy in the customer's real
  // industry language, and the prompt reuses foundations metrics so invented
  // numbers don't contradict the BVS. Families not listed here fall back to
  // screen-foundations.js's built-in prompt.
  const SCREEN_FAMILY_PROMPTS = {
    recordWithScoreAndTimeline: [
      "You are generating realistic Salesforce demo data for an AI SDR / prospecting console screen — a Lead or Prospect record with an AI opportunity score, weighted criteria, and an activity timeline — for this customer:",
      "",
      "── DEMO CONTEXT ──",
      "<<CONTEXT>>",
      "",
      "CRITICAL VOCABULARY RULE: Use the customer's REAL industry language for company names, products, and criteria. Do NOT invent numbers that contradict the business story or the BVS metrics in the context. Keep every string SHORT and console-realistic.",
      "",
      "Return STRICT JSON (no markdown) with this shape:",
      "{",
      '  "header": { "recordType": string, "name": string, "fields": [{"label","value","link"(bool)}] },  // 4 fields e.g. Title, Company, Phone, Email',
      '  "progress": { "steps"(int), "total"(int), "label": string, "action": string },  // sales-path progress; label e.g. "Qualified"',
      '  "score": { "value"(0-100 int), "of"(int, default 100), "label": string, "badge": string, "meta": string, "insight": string, "criteria": [{"icon","name","sub","pct"(0-100),"score"}] },  // 5 weighted criteria; icon=one emoji; score e.g. "+20 / 25"; insight=1-2 sentences on why this lead scores high',
      '  "identity": { "title": "Identity", "fields": [{"label","value"}] },  // 4 key/value pairs',
      '  "timeline": { "title": "Activity", "month": string, "items": [{"title","sub","from","time","status","statusTone":"viewed|pending","body"}] }  // 4 activity items, newest first; body=short email/SMS text',
      "}",
      "Ground the score and timeline in an autonomous outbound-SDR narrative (an AI agent reaches out, the contact replies, the agent qualifies and creates an opportunity with a clean handoff to the AE).",
    ].join("\n"),

    recordWithAiPanel: [
      "You are generating realistic Salesforce demo data for an AI account-research / opportunity screen — a record with an Einstein AI narrative panel and a conversation-insights timeline — for this customer:",
      "", "── DEMO CONTEXT ──", "<<CONTEXT>>", "",
      "CRITICAL VOCABULARY RULE: Use the customer's REAL industry language. Do NOT invent numbers that contradict the business story or BVS metrics in the context. Keep every string SHORT and console-realistic.",
      "",
      "Return STRICT JSON (no markdown):",
      "{",
      '  "header": { "recordType": string, "name": string, "fields": [{"label","value","link"(bool)}] },  // 4 fields e.g. Owner, Stage, Amount, Close',
      '  "aiPanel": { "title": string, "badge": string, "body": string, "sources": [string] },  // body = 2-3 sentence AI research summary; 3-4 grounding sources',
      '  "identity": { "title": "Account Details", "fields": [{"label","value"}] },  // 4 pairs',
      '  "timeline": { "title": "Conversation Insights", "month": string, "items": [{"title","sub","from","time","status","statusTone":"viewed|pending","body"}] }  // 3 items',
      "}",
    ].join("\n"),

    assistantChat: [
      "You are generating a realistic Agentforce Sales Assistant conversation for this customer:",
      "", "── DEMO CONTEXT ──", "<<CONTEXT>>", "",
      "CRITICAL VOCABULARY RULE: Use the customer's REAL industry language. Keep every string SHORT and console-realistic. The assistant is grounded in this account's CRM data.",
      "",
      "Return STRICT JSON (no markdown):",
      "{",
      '  "aiPanel": { "title": "Sales Assistant", "badge": string, "body": string },',
      '  "chat": [{"role":"user|agent","who":string,"body":string}],  // 4 turns, alternating; grounded in the account',
      '  "suggestedReply": { "groundedOn": string, "body": string, "actions": [string] }  // a drafted follow-up + 2-3 action buttons',
      "}",
    ].join("\n"),

    metricsAndTable: [
      "You are generating a realistic Salesforce analytics screen (KPI metric cards + a data table with a bar column). It is either a Territory Plan or a Marketing Cloud attribution dashboard for this customer:",
      "", "── DEMO CONTEXT ──", "<<CONTEXT>>", "",
      "CRITICAL VOCABULARY RULE: Reuse the BVS/foundations metrics where present so numbers don't contradict the story. Keep every string SHORT and console-realistic.",
      "",
      "Return STRICT JSON (no markdown):",
      "{",
      '  "header": { "recordType": string, "name": string, "fields": [{"label","value"}] },',
      '  "metrics": [{"label","value","delta","tone":"up|down|flat"}],  // 4 KPI cards',
      '  "aiPanel": { "title": string, "badge": string, "body": string },  // 1-2 sentence Einstein recommendation',
      '  "table": { "title": string, "columns": [string], "rows": [[cell,...]], "barColumn": int }  // 4-5 cols, 4 rows; barColumn = index of a 0-100 percent column',
      "}",
    ].join("\n"),

    serviceCase: [
      "You are generating a realistic Service Cloud case screen with Einstein sentiment, an AI case summary, and a customer/agent timeline for this customer:",
      "", "── DEMO CONTEXT ──", "<<CONTEXT>>", "",
      "CRITICAL VOCABULARY RULE: Use the customer's REAL industry language. sentiment.score.value is a SIGNED value from -1 to 1 (negative = frustrated) — this is a FIXED semantic status, not a brand color. Keep strings SHORT.",
      "",
      "Return STRICT JSON (no markdown):",
      "{",
      '  "header": { "recordType": string, "name": string, "fields": [{"label","value"}] },  // Contact, Priority, Status, Channel',
      '  "sentiment": { "title": "Case Sentiment", "badge": string, "score": {"value"(-1..1),"of":1,"label","meta","insight"}, "body": string },',
      '  "aiPanel": { "title": "Case Summary", "badge": string, "body": string, "sources": [string] },',
      '  "timeline": { "title": "Case Timeline", "month": string, "items": [{"title","sub","from","time","status","statusTone":"viewed|pending","body"}] }  // 3 items',
      "}",
    ].join("\n"),

    voiceConsole: [
      "You are generating a realistic Service Cloud Voice live-call console (a live transcript + AI agent-assist + next-best-action list) for this customer:",
      "", "── DEMO CONTEXT ──", "<<CONTEXT>>", "",
      "CRITICAL VOCABULARY RULE: Use the customer's REAL industry language. Keep every string SHORT and console-realistic.",
      "",
      "Return STRICT JSON (no markdown):",
      "{",
      '  "header": { "recordType": "Voice · Live Call", "name": string, "fields": [{"label","value"}] },',
      '  "call": { "status": string, "timer": string },',
      '  "transcript": { "title": "Live Transcript", "turns": [{"role":"user|agent","who":string,"body":string}] },  // 4 turns',
      '  "aiPanel": { "title": "Agent Assist", "badge": string, "body": string },',
      '  "list": [{"primary","secondary","badge":{"tone":"brand|good|neutral|bad","text"}}]  // 3 next-best actions',
      "}",
    ].join("\n"),

    campaignBuilder: [
      "You are generating a realistic Marketing Cloud 'Prompt Campaign Builder' screen (a natural-language prompt + an AI-generated journey summary + estimated metrics + generated segments) for this customer:",
      "", "── DEMO CONTEXT ──", "<<CONTEXT>>", "",
      "CRITICAL VOCABULARY RULE: Use the customer's REAL industry language and reuse foundations metrics where present. Keep every string SHORT.",
      "",
      "Return STRICT JSON (no markdown):",
      "{",
      '  "header": { "recordType": string, "name": string, "fields": [{"label","value"}] },',
      '  "prompt": string,  // the marketer\'s natural-language campaign prompt',
      '  "aiPanel": { "title": "Prompt Campaign Builder", "badge": string, "body": string },',
      '  "metrics": [{"label","value","delta","tone":"up|down|flat"}],  // 3 cards: reach, lift, window',
      '  "list": [{"primary","secondary","badge":{"tone","text"}}]  // 3 generated segments',
      "}",
    ].join("\n"),

    kpiTable: [
      "You are generating a realistic autonomous Prospecting Agent console for this customer — a KPI strip summarizing an overnight territory sweep, a prioritized-accounts table with buying signals, and an AI agent recommendation:",
      "", "── DEMO CONTEXT ──", "<<CONTEXT>>", "",
      "CRITICAL VOCABULARY RULE: Use the customer's REAL industry language for account names and buying signals. Reuse foundations/BVS metrics where present so numbers don't contradict the story. Signal tones (good/warn/bad) are FIXED semantic status — never brand-recolor them. Keep every string SHORT and console-realistic.",
      "",
      "Return STRICT JSON (no markdown) with this shape:",
      "{",
      '  "subtitle": string,  // one line: what the agent did overnight (scored accounts, surfaced signals, drafted outreach)',
      '  "kpis": [{"value": string, "label": string, "active"(bool, optional)}],  // 4 KPI cards e.g. Accounts scanned, New signals, High-intent (active:true), Outreach drafted',
      '  "table": { "title": "Prioritized accounts", "columns": [string], "rows": [{"cells":[string], "sub": string, "signal": {"tone":"good|warn|bad|neutral","text": string}, "tags": [{"tone":"brand|good|neutral|bad","text": string}], "selected"(bool)}], "footnote": string },  // 7 columns (Account, Score, Segment, Signal, Owner, Last touch, Status); 4 rows, cells align 1:1 with columns; first row selected:true; sub = 1 short line of context; ≤2 tags per row',
      '  "aiPanel": { "title": "Prospecting Agent", "badge": "AGENTFORCE", "body": string, "sources": [string] }  // body = 2-3 sentences addressing the rep by first name, summarizing what crossed the high-intent threshold and offering a next action; 3 grounding sources',
      "}",
      "Ground everything in an autonomous overnight prospecting narrative (the agent scans the territory, scores accounts on fit + engagement + third-party intent, and drafts grounded outreach for the AE to approve).",
    ].join("\n"),

    emailPreview: [
      "You are generating a realistic marketing email preview (Marketing Cloud 'Thursday Spotlight' style) for this customer:",
      "", "── DEMO CONTEXT ──", "<<CONTEXT>>", "",
      "CRITICAL VOCABULARY RULE: Use the customer's REAL brand voice and industry language. Keep every string SHORT.",
      "",
      "Return STRICT JSON (no markdown):",
      "{",
      '  "email": { "from": string, "subject": string, "blocks": [{"type":"image|heading|paragraph|button","text","alt"}] }  // 5 blocks: hero image, heading, body paragraph, CTA button, footer line',
      "}",
    ].join("\n"),
  };

  // getScreenPrompt(family) → the family template WITH the <<CONTEXT>>
  // placeholder still present (screen-foundations substitutes it), or null.
  function getScreenPrompt(family) {
    return SCREEN_FAMILY_PROMPTS[family] || null;
  }

  global.HOLO_AI_PROMPT = {
    PROMPT: PROMPT,
    CONFIG_TEMPLATE: CONFIG_TEMPLATE,
    EXAMPLE_INPUTS: EXAMPLE_INPUTS,
    PAGE_HELPER: PAGE_HELPER,
    fill: fill,
    getFullPrompt: getFullPrompt,
    buildInputsBlock: buildInputsBlock,
    STORY_PARSE_PROMPT: STORY_PARSE_PROMPT,
    getStoryParsePrompt: getStoryParsePrompt,
    RESEARCH_PROMPT: RESEARCH_PROMPT,
    getResearchPrompt: getResearchPrompt,
    BRAND_ANALYSIS_PROMPT: BRAND_ANALYSIS_PROMPT,
    getBrandAnalysisPrompt: getBrandAnalysisPrompt,
    PERSONA_COPY_PROMPT: PERSONA_COPY_PROMPT,
    getPersonaCopyPrompt: getPersonaCopyPrompt,
    AGENT_CHAT_PROMPT: AGENT_CHAT_PROMPT,
    getAgentChatPrompt: getAgentChatPrompt,
    HELP_AGENT_CHAT_PROMPT: HELP_AGENT_CHAT_PROMPT,
    getHelpAgentChatPrompt: getHelpAgentChatPrompt,
    SCRIPT_GEN_PROMPT: SCRIPT_GEN_PROMPT,
    getScriptGenPrompt: getScriptGenPrompt,
    SLIDE_COPY_PROMPT: SLIDE_COPY_PROMPT,
    getSlideCopyPrompt: getSlideCopyPrompt,
    SCREEN_FAMILY_PROMPTS: SCREEN_FAMILY_PROMPTS,
    getScreenPrompt: getScreenPrompt,
  };
})(window);
