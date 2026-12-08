// ════════════════════════════════════════════════════════════════
//  SIMULATED AEO REPORT  (window.HOLO_AEO_FIXTURE)
//  Hand-authored, illustrative stand-in for a Palmata-style Answer Engine
//  Optimization report. EVERY number shown in the UI is computed from the
//  prompt rows below (compute()), so tiles, coverage map and rank always
//  agree. Competitors are fictional; domains use the reserved .example TLD.
//  This is NOT real answer-engine data and the UI says so on every screen.
//  Stage 2 replaces build() with an LLM pipeline grounded in crawled pages.
// ════════════════════════════════════════════════════════════════
(function (global) {
  "use strict";

  var SIMULATED_LABEL = "Simulated, illustrative data";
  var COMPETITORS = ["Trailhead Outfitters", "Prairie & Pine", "Saddleback Supply", "Ridgeline Western"];
  var EXTRAS = ["Mesa Mercantile", "Copperline Co.", "Dustrider", "Silver Sage", "Bramble & Hide"];
  // Which prompts the extra (lower-visibility) fictional brands are also named in.
  var EXTRA_HITS = { "Mesa Mercantile": ["p1", "p4", "p9", "p15"], "Copperline Co.": ["p2", "p7", "p17"], "Dustrider": ["p3", "p11", "p16"], "Silver Sage": ["p5", "p13"], "Bramble & Hide": ["p10", "p18"] };
  // Per-competitor illustrative source / perception profile (share of mentions).
  var PROFILE = {
    "Prairie & Pine": { cr: 0.55, co: 0.30, pos: 0.50, neg: 0.20 }, "Trailhead Outfitters": { cr: 0.50, co: 0.35, pos: 0.55, neg: 0.15 },
    "Ridgeline Western": { cr: 0.40, co: 0.35, pos: 0.45, neg: 0.20 }, "Saddleback Supply": { cr: 0.35, co: 0.30, pos: 0.30, neg: 0.40 },
    "Mesa Mercantile": { cr: 0.30, co: 0.30, pos: 0.40, neg: 0.25 }, "Copperline Co.": { cr: 0.30, co: 0.25, pos: 0.45, neg: 0.20 },
    "Dustrider": { cr: 0.25, co: 0.30, pos: 0.35, neg: 0.30 }, "Silver Sage": { cr: 0.25, co: 0.20, pos: 0.50, neg: 0.15 },
    "Bramble & Hide": { cr: 0.20, co: 0.25, pos: 0.30, neg: 0.35 },
  };
  var RUNS = 10;   // each prompt is "run" this many times against the answer engines (simulated)
  function hsh(s) { var h = 7; s = String(s); for (var i = 0; i < s.length; i++) { h = (h * 31 + s.charCodeAt(i)) % 100003; } return h; }
  function ord(n) { var s = ["th", "st", "nd", "rd"], v = n % 100; return n + (s[(v - 20) % 10] || s[v] || s[0]); }
  var SENT = ["positive", "neutral", "negative", "none"];
  var SENT_LABEL = { positive: "Positive", neutral: "Neutral", negative: "Negative", none: "Not mentioned" };

  function slug(name) { return String(name || "brand").toLowerCase().replace(/[^a-z0-9]+/g, "").slice(0, 24) || "brand"; }

  // `brands` is the ordered list of brands the (simulated) answer names; B is
  // the customer. sentiment is the tone toward B and is "none" when B is absent.
  function promptRows() {
    return [
      { id: "p1", topic: "t1", q: "What are the best work boots for ranch and farm use?", brands: ["Trailhead Outfitters", "Saddleback Supply", "Prairie & Pine"], cited: false, sentiment: "none",
        answer: "For daily ranch work, buyers usually recommend Trailhead Outfitters for its oil-resistant soles, followed by Prairie & Pine for resoleable construction. Saddleback Supply is a budget option. Look for full-grain leather, a shock-absorbing insole and a safety toe if you work around livestock.",
        sources: ["s-review", "s-own-boots", "s-forum"] },
      { id: "p2", topic: "t1", q: "Which cowboy boots last the longest?", brands: ["Prairie & Pine", "Trailhead Outfitters", "Ridgeline Western"], cited: false, sentiment: "none",
        answer: "Longevity comes down to construction. Prairie & Pine uses Goodyear-welted soles that can be resoled, and Trailhead Outfitters publishes wear-test results. Ridgeline Western is known for premium leathers.",
        sources: ["s-review", "s-mag"] },
      { id: "p3", topic: "t1", q: "Are western boots comfortable enough to wear all day?", brands: ["Prairie & Pine", "Trailhead Outfitters"], cited: false, sentiment: "none",
        answer: "Yes, modern western boots can be very comfortable. Prairie & Pine sells a wide-fit line and Trailhead Outfitters publishes insole specifications. Break them in over two weeks and choose a heel height that suits your day.",
        sources: ["s-forum", "s-review"] },
      { id: "p4", topic: "t2", q: "Where can I buy a good felt cowboy hat?", brands: ["B", "Ridgeline Western", "Trailhead Outfitters"], cited: true, sentiment: "positive",
        answer: "B carries a broad range of felt and straw hats with in-store shaping help, and the sizing guide is easy to follow. Ridgeline Western focuses on premium custom hats; Trailhead Outfitters stocks a smaller selection.",
        sources: ["s-own-hats", "s-mag", "s-directory"] },
      { id: "p5", topic: "t2", q: "How do I choose the right cowboy hat size and shape?", brands: ["Ridgeline Western", "Prairie & Pine"], cited: false, sentiment: "none",
        answer: "Measure your head just above the eyebrows and match it to the hat chart. Ridgeline Western and Prairie & Pine both publish detailed shaping guides; crown height and brim width should follow your face shape.",
        sources: ["s-mag", "s-forum"] },
      { id: "p6", topic: "t2", q: "Best affordable straw hats for summer?", brands: ["Saddleback Supply", "B"], cited: false, sentiment: "negative",
        answer: "Saddleback Supply leads on price with well-reviewed straw hats. B also sells straw styles, though some reviewers find the product pages light on material and ventilation details, which makes comparison difficult.",
        sources: ["s-review", "s-own-hats"] },
      { id: "p7", topic: "t3", q: "Best jeans to wear with cowboy boots?", brands: ["B", "Trailhead Outfitters", "Prairie & Pine"], cited: true, sentiment: "positive",
        answer: "A boot-cut or slim-straight leg sits cleanly over boots. B has a dedicated western denim range with boot-cut fits in multiple inseams; Trailhead Outfitters and Prairie & Pine are alternatives with heavier-weight denim.",
        sources: ["s-own-denim", "s-forum", "s-review"] },
      { id: "p8", topic: "t3", q: "What western wear should I buy for my first rodeo?", brands: ["Ridgeline Western", "B"], cited: false, sentiment: "neutral",
        answer: "Start with well-fitted boots, a sturdy hat and dark denim. Ridgeline Western is the premium pick and B is a practical one-stop shop for the full outfit.",
        sources: ["s-mag", "s-directory"] },
      { id: "p9", topic: "t3", q: "Where to buy matching western outfits for a family?", brands: ["Prairie & Pine", "Saddleback Supply"], cited: false, sentiment: "none",
        answer: "Prairie & Pine has kids' and adult ranges that coordinate, and Saddleback Supply offers value bundles. Buy a size up for kids' boots to allow for growth.",
        sources: ["s-forum", "s-directory"] },
      { id: "p10", topic: "t4", q: "Is it worth paying more for handmade boots versus mass-produced?", brands: ["Ridgeline Western", "Prairie & Pine", "B"], cited: false, sentiment: "negative",
        answer: "Handmade boots usually win on materials and resole-ability. Ridgeline Western and Prairie & Pine publish construction details. B is mentioned as a lifestyle brand, but buyers say its pages rarely explain how the boots are built, so the value case is hard to judge.",
        sources: ["s-review", "s-own-boots"] },
      { id: "p11", topic: "t4", q: "How do I know if a western boot brand is good quality?", brands: ["Trailhead Outfitters", "Prairie & Pine"], cited: false, sentiment: "none",
        answer: "Check for full-grain leather, stitch density, a stacked heel and a clear returns policy. Trailhead Outfitters and Prairie & Pine both publish specifications and warranty terms you can compare.",
        sources: ["s-mag", "s-review"] },
      { id: "p12", topic: "t4", q: "What is the return policy for online western wear orders?", brands: ["B", "Saddleback Supply"], cited: true, sentiment: "positive",
        answer: "B accepts returns in store or by mail within its stated window, and its returns page is clear. Saddleback Supply offers returns but charges for return shipping.",
        sources: ["s-own-home", "s-directory"] },
      { id: "p13", topic: "t5", q: "Where can I buy kids cowboy boots that fit well?", brands: ["B", "Prairie & Pine"], cited: true, sentiment: "positive",
        answer: "B has a kids' range with a size chart that includes a growth allowance, which parents find easy to follow. Prairie & Pine also sells coordinating kids' boots.",
        sources: ["s-own-kids", "s-directory", "s-forum"] },
      { id: "p14", topic: "t5", q: "What size cowboy boots should kids wear?", brands: ["Prairie & Pine", "Saddleback Supply"], cited: false, sentiment: "none",
        answer: "Measure both feet in the afternoon and allow a thumb's width at the toe. Prairie & Pine publishes a printable sizing chart and Saddleback Supply offers free exchanges.",
        sources: ["s-forum", "s-comp-pine"] },
      { id: "p15", topic: "t5", q: "Best matching western outfits for toddlers?", brands: ["Saddleback Supply", "Prairie & Pine"], cited: false, sentiment: "none",
        answer: "Saddleback Supply offers inexpensive toddler bundles; Prairie & Pine has softer-sole boots designed for early walkers.",
        sources: ["s-market", "s-directory"] },
      { id: "p16", topic: "t6", q: "How do I care for and condition leather boots?", brands: ["Trailhead Outfitters", "B"], cited: false, sentiment: "neutral",
        answer: "Brush off dirt, apply a conditioner sparingly and let boots dry away from heat. Trailhead Outfitters publishes a care guide and B stocks conditioners alongside its boots.",
        sources: ["s-care", "s-forum", "s-own-boots"] },
      { id: "p17", topic: "t6", q: "Can western boots be resoled and who does it?", brands: ["Prairie & Pine", "Trailhead Outfitters"], cited: false, sentiment: "none",
        answer: "Boots with a welted construction can usually be resoled by a cobbler. Prairie & Pine runs a resole programme and Trailhead Outfitters lists approved repairers.",
        sources: ["s-review", "s-care", "s-wiki"] },
      { id: "p18", topic: "t6", q: "How long do leather boots last with daily wear?", brands: ["Prairie & Pine", "Ridgeline Western", "Trailhead Outfitters"], cited: false, sentiment: "none",
        answer: "With regular care, welted leather boots commonly last five to ten years of daily wear. Prairie & Pine and Trailhead Outfitters both publish wear-test data; Ridgeline Western points to premium hides.",
        sources: ["s-review", "s-comp-trail"] },
    ];
  }
  // Extra third-party / competitor sources attached to existing prompts.
  var ADD_SRC = { p1: ["s-comp-pine", "s-care"], p2: ["s-comp-trail"], p3: ["s-video"], p5: ["s-blog-fit"], p9: ["s-market"], p11: ["s-comp-trail", "s-wiki"] };

  // Generic third-party pages that fill out the "considered" list (never cited).
  var GENERIC = [
    ["Western wear buying guide", "guides.rangeandrope.example", "/buying-guide", "Guide"],
    ["Customer reviews roundup", "reviews.dustyroads.example", "/roundup", "Review site"],
    ["Rodeo fashion trends", "style.arenaweekly.example", "/trends", "Editorial"],
    ["Boot fit questions answered", "answers.saddlenotes.example", "/q/boot-fit", "Community"],
    ["Local western stores near you", "local.shopmain.example", "/western", "Directory"],
    ["Leather types explained", "learn.hidehouse.example", "/leather", "Reference"],
    ["Hat care and storage", "tips.feltandstraw.example", "/hat-care", "Blog"],
    ["Seasonal sale tracker", "deals.westernfinds.example", "/sales", "Marketplace"],
  ];

  function sourceRows(domain) {
    return [
      { id: "s-own-home", domain: domain, path: "/", title: "Home page", own: true, type: "Brand site", effect: "boosting", note: "Clear returns and store-finder content is being quoted." },
      { id: "s-own-boots", domain: domain, path: "/boots", title: "Boots category page", own: true, type: "Brand site", effect: "hurting", note: "Lifestyle language only — no materials, construction or warranty details for answer engines to quote." },
      { id: "s-own-hats", domain: domain, path: "/hats", title: "Hats category page", own: true, type: "Brand site", effect: "boosting", note: "Sizing guide is cited for fit questions, though product pages omit material specs." },
      { id: "s-own-denim", domain: domain, path: "/jeans", title: "Jeans category page", own: true, type: "Brand site", effect: "boosting", note: "Inseam and fit descriptions match how people phrase the question." },
      { id: "s-review", domain: "reviews.bootlab.example", path: "/best-work-boots", title: "Best work boots, lab-tested", own: false, type: "Review site", effect: "hurting", note: "Ranks the brand below two competitors, citing missing spec detail." },
      { id: "s-forum", domain: "forum.westernlife.example", path: "/threads/boot-comfort", title: "Forum thread: all-day boot comfort", own: false, type: "Community", effect: "boosting", note: "Members recommend the brand's cushioned insoles." },
      { id: "s-mag", domain: "magazine.rodeoweekly.example", path: "/guides/first-rodeo", title: "First-rodeo outfit guide", own: false, type: "Editorial", effect: "hurting", note: "Names only premium competitors." },
      { id: "s-directory", domain: "directory.shopwest.example", path: "/retailers", title: "Western retailers directory", own: false, type: "Directory", effect: "boosting", note: "Listing confirms store locations and returns." },
      { id: "s-own-kids", domain: domain, path: "/kids", title: "Kids category page", own: true, type: "Brand site", effect: "boosting", note: "Size chart with growth allowance is quoted for kids' fit questions." },
      { id: "s-comp-pine", domain: "prairieandpine.example", path: "/blog/boots-that-last", title: "Boots that last: our construction guide", own: false, type: "Competitor site", effect: "hurting", note: "Publishes the construction detail this brand's pages lack." },
      { id: "s-comp-trail", domain: "trailheadoutfitters.example", path: "/wear-test", title: "500-day wear-test results", own: false, type: "Competitor site", effect: "hurting", note: "Gives answer engines hard durability numbers to quote." },
      { id: "s-video", domain: "video.rideandreview.example", path: "/watch/boot-break-in", title: "Boot break-in walkthrough (video)", own: false, type: "Video", effect: "boosting", note: "Reviewer recommends the brand's cushioned insoles." },
      { id: "s-blog-fit", domain: "blog.fitguides.example", path: "/hat-sizing", title: "Hat sizing explained", own: false, type: "Blog", effect: "neutral", note: "Neutral sizing explainer; names no brand." },
      { id: "s-care", domain: "care.leatherworks.example", path: "/boot-care-101", title: "Leather boot care 101", own: false, type: "Guide", effect: "neutral", note: "Generic care advice." },
      { id: "s-market", domain: "market.westernswap.example", path: "/boots/pre-owned", title: "Pre-owned western boots marketplace", own: false, type: "Marketplace", effect: "neutral", note: "Listings only." },
      { id: "s-wiki", domain: "wiki.westernwear.example", path: "/Cowboy_boot", title: "Cowboy boot - encyclopedia entry", own: false, type: "Reference", effect: "neutral", note: "Background reference." },
    ];
  }

  function topicRows() {
    return [
      { id: "t1", name: "Work & ranch boots", note: "High-intent purchase queries where spec evidence decides the answer." },
      { id: "t2", name: "Hats & sizing", note: "Fit and shaping questions; guides get cited." },
      { id: "t3", name: "Western outfits & denim", note: "Occasion-led discovery." },
      { id: "t4", name: "Quality, value & returns", note: "Trust and comparison queries." },
      { id: "t5", name: "Kids & family western wear", note: "Parents asking about sizing and matching outfits." },
      { id: "t6", name: "Boot care & longevity", note: "How long boots last and how to make them last longer." },
    ];
  }

  // before/after for the target entry are shown by the app against the live
  // entry; `after` is what the draft will contain. `lift` is illustrative.
  // group: update | create | counter. `before` is a fixture stand-in for the
  // current copy (the UI prefers the live Contentful entry when one exists).
  function recRows(domain) {
    var pg = function (p) { return domain + p; };
    return [
      { id: "r1", group: "update", kind: "quickWin", impact: 5, effort: 1, topic: "t1", title: "Shift the hero signal from lifestyle to performance and evidence at the most-crawled page.",
        why: "Answer engines quote concrete, checkable claims. The hero speaks in mood, so it rarely gets cited for boot-quality questions.",
        whyText: "Answer engines quote concrete, checkable claims. The home page hero speaks in mood, so it rarely gets cited for boot-quality questions, and competitors that publish specs fill the gap.",
        suggestedApproach: "Replace the hero heading, body and call to action with specific, verifiable boot claims (leather grade, insole, resoleable construction) and link to the specs.",
        pages: [pg("/")], impactedPrompts: ["p1", "p2", "p10"], competitors: ["Prairie & Pine", "Trailhead Outfitters"],
        page: "Home page", target: "hero", type: "HeroBanner",
        before: { heading: "The West, Worn Well", body: "Discover the new arrivals — boots, hats, and denim built for the long haul.", ctaLabel: "Shop Boots" },
        after: { heading: "Boots built and tested for working days", body: "Full-grain leather, cushioned insoles and resoleable soles — specs you can check, backed by a clear returns policy.", ctaLabel: "See boot specs" },
        lift: { appears: 8, cited: 17, positive: 6 } },
      { id: "r2", group: "update", kind: "quickWin", impact: 4, effort: 1, topic: "t1", title: "Give AI engines extractable material and construction data from product pages that lack technical content.",
        why: "Review sites penalize the brand for missing specs; adding them removes the stated reason for ranking it lower.",
        whyText: "Review sites rank the brand lower citing missing specification detail. Product descriptions are the most quotable surface and currently carry no materials or construction facts.",
        suggestedApproach: "Add a short spec block (upper, insole, outsole, width and fit) to the top product descriptions, written as plain facts rather than mood.",
        pages: [pg("/boots")], impactedPrompts: ["p1", "p10", "p11"], competitors: ["Trailhead Outfitters", "Ridgeline Western"],
        page: "Product page (featured boot)", target: "product0", type: "ProductRef",
        before: { marketingCopy: "Built for the long haul. A boot you will reach for every day.", badge: "" },
        after: { marketingCopy: "Full-grain suede upper, cushioned insole and a leather outsole built for daily wear. Medium width; true to size.", badge: "Specs added" },
        lift: { appears: 4, cited: 8, positive: 4 } },
      { id: "r3", group: "update", kind: "quickWin", impact: 3, effort: 1, topic: "t4", title: "Make the returns promise the site-wide promo headline.",
        why: "Returns questions already favor the brand; surfacing the policy site-wide reinforces it.",
        whyText: "Returns questions already favour the brand. Surfacing the policy in the site-wide banner gives answer engines a short, quotable statement on every page.",
        suggestedApproach: "Swap the promo message for the returns promise and link the call to action to the returns policy page.",
        pages: [pg("/")], impactedPrompts: ["p12", "p10"], competitors: ["Saddleback Supply"],
        page: "Site-wide promo banner", target: "promo", type: "PromoBanner",
        before: { message: "New season styles have landed", ctaLabel: "Learn more" },
        after: { message: "Free returns to any store — wear them in, send them back if they don’t fit", ctaLabel: "Returns policy" },
        lift: { appears: 2, cited: 8, positive: 3 } },
      { id: "r4", group: "update", kind: "strategic", impact: 4, effort: 3, topic: "t1", title: "Lead the featured collection with evidence, not mood.",
        why: "A collection titled around proof points gives answer engines a quotable summary of why these boots last.",
        whyText: "A collection titled around proof points gives answer engines a quotable summary of why these boots last, instead of a seasonal label.",
        suggestedApproach: "Retitle the featured collection around leather, comfort and resoleable construction and keep the three hero products.",
        pages: [pg("/boots")], impactedPrompts: ["p1", "p2", "p3"], competitors: ["Prairie & Pine"],
        page: "Featured collection", target: "collection", type: "ProductCollection",
        before: { title: "New Arrivals" },
        after: { title: "Work-ready boots: leather, comfort, resoleable" },
        lift: { appears: 5, cited: 8, positive: 3 } },
      { id: "r5", group: "update", kind: "strategic", impact: 3, effort: 3, topic: "t2", title: "Rename the Boots navigation entry to match search intent.",
        why: "People ask for 'work boots'; the nav label is generic, which weakens topical relevance on every page.",
        whyText: "People ask for 'work boots' and 'western boots'. The generic nav label weakens topical relevance on every page of the site.",
        suggestedApproach: "Rename the first navigation entry to the phrase buyers actually use; keep the URL unchanged.",
        pages: [pg("/")], impactedPrompts: ["p1", "p5"], competitors: ["Ridgeline Western"],
        page: "Primary navigation", target: "nav0", type: "NavItem",
        before: { label: "Boots" },
        after: { label: "Work & Western Boots" },
        lift: { appears: 3, cited: 0, positive: 0 } },
      { id: "r6", group: "update", kind: "strategic", impact: 3, effort: 4, topic: "t4", title: "Shift the site tone from aspirational to factual and comparative.",
        why: "The brand voice drives hundreds of pages; a consistent evidence-first tone changes how answers describe it.",
        whyText: "The brand voice drives every page. A consistent evidence-first tone changes how answer engines describe the brand when it is mentioned.",
        suggestedApproach: "Update the tone guidance in site settings so new and revised copy leads with materials, construction and fit.",
        pages: [pg("/")], impactedPrompts: ["p6", "p10"], competitors: ["Trailhead Outfitters", "Prairie & Pine"],
        page: "Site settings (tone)", target: "settings", type: "SiteSettings",
        before: { tone: "Aspirational, lifestyle-led" },
        after: { tone: "Factual, specific and comparative — lead with materials, construction and fit." },
        lift: { appears: 4, cited: 8, positive: 6 } },
      { id: "r7", group: "create", kind: "strategic", impact: 5, effort: 3, topic: "t1", title: "Publish a lab-tested boot construction guide that explains how each boot is built.",
        whyText: "Competitors own the 'how are these made' answers because they publish construction detail. The brand has no page an answer engine can cite for welt, shank or leather grade.",
        suggestedApproach: "Create a structured guide covering leather grade, welt type, shank, insole and resole options, with a comparison table and FAQ markup. Link it from every boot product page.",
        pages: [pg("/boots"), "prairieandpine.example/blog/boots-that-last"], impactedPrompts: ["p1", "p2", "p10", "p11"], competitors: ["Prairie & Pine", "Trailhead Outfitters"],
        page: "New page: boot construction guide", target: null, type: "ContentPage", newEntry: { label: "Boot construction guide" },
        after: { name: "Boot construction guide", title: "How our boots are built: a lab-tested construction guide", slug: "boot-construction-guide",
          summary: "Leather grade, welt, shank, insole and resole options explained, with the test results behind each claim.",
          body: "Every boot we sell lists its upper leather, outsole, insole and construction method. This guide explains what each term means, how we test durability, and how to compare boots on facts rather than looks. Includes a resole and warranty overview." },
        lift: { appears: 7, cited: 12, positive: 5 } },
      { id: "r8", group: "create", kind: "strategic", impact: 4, effort: 4, topic: "t6", title: "Publish an open durability and wear-test data page to answer how long the boots last.",
        whyText: "Durability questions are answered with other brands' wear-test numbers. A published dataset with method notes is the most quotable asset a brand can add.",
        suggestedApproach: "Publish wear-test results (days worn, sole wear, stitching failures) with the method, and update it each season. Mark it up with structured data.",
        pages: [pg("/boots"), "trailheadoutfitters.example/wear-test"], impactedPrompts: ["p2", "p17", "p18"], competitors: ["Trailhead Outfitters", "Prairie & Pine"],
        page: "New page: durability data", target: null, type: "ContentPage", newEntry: { label: "Durability and wear-test data" },
        after: { name: "Durability data", title: "Wear-test data: how long our boots really last", slug: "durability-data",
          summary: "Open results from our wear tests, with method notes and what we changed after each round.",
          body: "We log days worn, sole wear and stitching failures for each boot family. Results and the test method are published here and refreshed every season so the numbers can be checked." },
        lift: { appears: 5, cited: 10, positive: 4 } },
      { id: "r9", group: "create", kind: "strategic", impact: 3, effort: 2, topic: "t5", title: "Fill the kids and family sizing content void that Prairie & Pine currently dominates.",
        whyText: "Parents ask sizing and matching-outfit questions that the brand only partly answers. Prairie & Pine's printable sizing chart is cited instead.",
        suggestedApproach: "Create a kids and family sizing hub: printable size chart, growth allowance advice and matching outfit sets, each linking to product pages.",
        pages: [pg("/kids"), "prairieandpine.example/blog/boots-that-last"], impactedPrompts: ["p13", "p14", "p15"], competitors: ["Prairie & Pine", "Saddleback Supply"],
        page: "New page: kids sizing hub", target: null, type: "ContentPage", newEntry: { label: "Kids and family sizing hub" },
        after: { name: "Kids sizing hub", title: "Kids and family boot sizing guide", slug: "kids-sizing-guide",
          summary: "A printable size chart, growth allowance advice and matching outfit ideas.",
          body: "Measure both feet in the afternoon, allow a thumb's width at the toe and choose half a size up for growing feet. Download the printable chart and browse matching family outfits." },
        lift: { appears: 4, cited: 9, positive: 3 } },
      { id: "r10", group: "counter", kind: "strategic", impact: 4, effort: 3, topic: "t1", title: "Counter the lifestyle-only narrative by resurfacing the brand's performance credentials.",
        whyText: "Answers describe the brand as a lifestyle label. The performance evidence exists but is buried, unlinked and unpromoted.",
        suggestedApproach: "Publish a short, factual 'built for work' page that gathers the specs, tests and customer proof in one place, and link it from the home page and boots category.",
        pages: [pg("/boots")], impactedPrompts: ["p6", "p10"], competitors: ["Ridgeline Western", "Saddleback Supply"],
        page: "New page: built for work", target: null, type: "ContentPage", newEntry: { label: "Built for work: performance credentials" },
        after: { name: "Built for work", title: "Built for work: the performance behind the style", slug: "built-for-work",
          summary: "The materials, tests and customer proof behind our work boots in one place.",
          body: "Style is the first thing you notice. These are the things you feel after a long day: leather grade, cushioned insoles, resoleable construction and the returns policy that backs them." },
        lift: { appears: 4, cited: 7, positive: 6 } },
      { id: "r11", group: "counter", kind: "quickWin", impact: 3, effort: 2, topic: "t4", title: "Counter the 'pricey for what you get' narrative with a transparent value breakdown.",
        whyText: "Handmade-versus-mass-produced answers say the brand's pages rarely explain how the boots are built, so the value case is hard to judge.",
        suggestedApproach: "Create a cost-per-wear and what-you-pay-for page that compares materials and resole options in plain terms.",
        pages: [pg("/boots")], impactedPrompts: ["p10", "p6"], competitors: ["Ridgeline Western", "Prairie & Pine"],
        page: "New page: value breakdown", target: null, type: "ContentPage", newEntry: { label: "What you pay for: value breakdown" },
        after: { name: "Value breakdown", title: "What you pay for: a plain-language value breakdown", slug: "value-breakdown",
          summary: "Where the price goes: materials, construction and the resole that extends a boot's life.",
          body: "A resoleable boot worn daily costs less per wear than a cheaper boot replaced every year. Here is how the price breaks down and how to compare it fairly." },
        lift: { appears: 3, cited: 6, positive: 5 } },
    ];
  }

  function pct(a, b) { return b ? Math.round((a / b) * 100) : 0; }

  function compute(rows, competitors) {
    var n = rows.length;
    var appears = rows.filter(function (r) { return r.brands.indexOf("B") !== -1; });
    var cited = rows.filter(function (r) { return r.cited; });
    var positive = appears.filter(function (r) { return r.sentiment === "positive"; });
    // Rank: brands ordered by how many answers name them, ties broken by
    // average position in the answer (lower is better).
    var names = ["B"].concat(competitors);
    var stats = names.map(function (nm) {
      var hits = rows.filter(function (r) { return r.brands.indexOf(nm) !== -1; });
      var avgPos = hits.length ? hits.reduce(function (a, r) { return a + r.brands.indexOf(nm) + 1; }, 0) / hits.length : 99;
      return { name: nm, mentions: hits.length, avgPos: avgPos, share: pct(hits.length, n) };
    }).sort(function (a, b) { return b.mentions - a.mentions || a.avgPos - b.avgPos; });
    var rank = stats.map(function (x) { return x.name; }).indexOf("B") + 1;
    return {
      total: n,
      appearsPct: pct(appears.length, n),
      citedPct: pct(cited.length, n),
      positivePct: pct(positive.length, appears.length),
      appearsN: appears.length, citedN: cited.length, positiveN: positive.length,
      rank: rank, of: names.length, leaderboard: stats,
    };
  }

  function coverage(rows, topics) {
    return topics.map(function (t) {
      var counts = { positive: 0, neutral: 0, negative: 0, none: 0 };
      var rs = rows.filter(function (r) { return r.topic === t.id; });
      rs.forEach(function (r) { counts[r.sentiment] += 1; });
      return { topic: t, counts: counts, total: rs.length };
    });
  }

  // Signed perception score (-100..100) of one brand inside one answer. The
  // customer's score follows the row's sentiment; competitors are deterministic
  // per (prompt, brand) so every screen shows the same number.
  function scoreFor(pid, name, sent, isB) {
    var h = hsh(pid + name);
    if (isB) { if (sent === "positive") return 45 + h % 36; if (sent === "negative") return -(45 + h % 36); return h % 21 - 10; }
    var r = (h % 100) / 100;
    if (r < 0.45) return 15 + h % 66;
    if (r < 0.70) return -(15 + h % 61);
    return h % 21 - 10;
  }
  function band(s) { return s > 10 ? "positive" : s < -10 ? "negative" : "neutral"; }
  var NOTES = {
    pos: ["publishes specs and construction detail buyers can check", "proven durability and strong reviews", "clear value for the price"],
    neg: ["thinner evidence than competitors on materials", "described as less proven for heavy use", "pricier for what the pages explain"],
    neu: ["mentioned as an alternative", "named without a clear recommendation"],
  };

  function buildBrands(brand, rows, competitors, sources) {
    var names = [brand].concat(competitors), total = rows.length;
    var ownIds = sources.filter(function (s) { return s.own; }).map(function (s) { return s.id; });
    var list = names.map(function (nm) {
      var isB = nm === brand;
      var hits = rows.filter(function (r) { return r.positioning.some(function (p) { return p.name === nm; }); });
      var scores = hits.map(function (r) { return r.positioning.filter(function (p) { return p.name === nm; })[0].score; });
      var posN = scores.filter(function (s) { return band(s) === "positive"; }).length;
      var negN = scores.filter(function (s) { return band(s) === "negative"; }).length;
      var mentions = hits.length * RUNS, cited, considered;
      if (isB) {
        cited = rows.filter(function (r) { return r.cited; }).length * RUNS;
        considered = rows.filter(function (r) { return r.brandInAnswer || r.cited || r.sources.some(function (s) { return ownIds.indexOf(s) !== -1; }); }).length * RUNS;
      } else {
        var pr = PROFILE[nm] || { cr: 0.25, co: 0.25 };
        cited = Math.round(mentions * pr.cr); considered = Math.round(mentions * (pr.cr + pr.co));
      }
      var avgPos = hits.length ? hits.reduce(function (a, r) { return a + r.positioning.map(function (p) { return p.name; }).indexOf(nm) + 1; }, 0) / hits.length : 99;
      return { name: nm, isB: isB, mentions: mentions, prompts: hits.length, cited: cited, considered: Math.max(considered, cited),
        pos: posN, neg: negN, neu: hits.length - posN - negN, posPct: pct(posN, hits.length), negPct: pct(negN, hits.length), neuPct: pct(hits.length - posN - negN, hits.length), avgPos: avgPos };
    });
    list.sort(function (a, b) { return b.mentions - a.mentions || a.avgPos - b.avgPos; });
    list.forEach(function (b, i) { b.rank = i + 1; });
    return list;
  }

  // cfg (all optional; omitted = the built-in defaults, so the default brand is unchanged):
  //   domain, competitors[] (renames the 4 named rivals in order), extras[] (the 5 minor ones),
  //   categoryLabel (headline noun, default "western-wear"), navLabel (first nav entry), hero {heading, body, ctaLabel}.
  function build(brandName, cfg) {
    cfg = cfg || {};
    var brand = brandName || "The brand";
    var domain = cfg.domain || ("www." + slug(brand) + ".example");
    var competitors = COMPETITORS.concat(EXTRAS);
    var sources = sourceRows(domain);
    var srcById = {}; sources.forEach(function (s) { srcById[s.id] = s; });
    var topics = topicRows();
    var rows = promptRows().map(function (r) {
      var out = JSON.parse(JSON.stringify(r));
      out.also = EXTRAS.filter(function (e) { return EXTRA_HITS[e].indexOf(r.id) !== -1; });
      out.brands = r.brands.map(function (b) { return b === "B" ? brand : b; });
      out.answer = r.answer.replace(/\bB\b/g, brand);
      out.brandInAnswer = r.brands.indexOf("B") !== -1;
      out.sources = r.sources.concat(ADD_SRC[r.id] || []);
      var all = out.brands.concat(out.also);
      out.positioning = all.map(function (nm) {
        var isB = nm === brand, sc = scoreFor(r.id, nm, r.sentiment, isB), b = band(sc);
        var pool = b === "positive" ? NOTES.pos : b === "negative" ? NOTES.neg : NOTES.neu;
        return { name: nm, isB: isB, score: sc, note: isB ? "" : pool[hsh(r.id + nm) % pool.length] };
      }).sort(function (a, b) { return b.score - a.score; });
      var me = out.positioning.filter(function (p) { return p.isB; })[0];
      out.score = me ? me.score : null;
      var tp = topics.filter(function (t) { return t.id === r.topic; })[0];
      out.tags = [["Awareness", "Consideration", "Evaluation", "Purchase"][hsh(r.id) % 4], "Topic: " + tp.name, out.brandInAnswer ? "Mentioned" : "Not mentioned"];
      out.keywords = tp.name.toLowerCase().replace(/&/g, "and");
      out.sourceItems = out.sources.map(function (sid) {
        var s = srcById[sid], h = hsh(r.id + sid), d = null, ins = "";
        if (s.effect === "boosting") { d = (s.own ? 20 : 15) + h % 25; ins = "This source framed the brand favorably, which lifted brand perception in the answer."; }
        else if (s.effect === "hurting") { d = -(30 + h % 40); ins = "This source positioned a competitor ahead on evidence, pulling brand perception down in the answer."; }
        return { id: s.id, title: s.title, domain: s.domain, path: s.path, own: s.own, type: s.type, delta: d, insight: ins };
      });
      // Total sources the engines looked at = cited + considered. Considered sources are
      // the other known sources first, then generic third-party pages (fictional .example).
      out.sourcesOf = out.sourceItems.length + 8 + hsh(r.id) % 14;
      var need = out.sourcesOf - out.sourceItems.length, citedSet = out.sources;
      out.consideredItems = sources.filter(function (s) { return citedSet.indexOf(s.id) === -1; }).slice(0, need).map(function (s) {
        return { id: s.id, title: s.title, domain: s.domain, path: s.path, own: s.own, type: s.type };
      });
      for (var ci = 0; out.consideredItems.length < need; ci++) {
        var g = GENERIC[(hsh(r.id) + ci) % GENERIC.length];
        out.consideredItems.push({ id: "g-" + r.id + "-" + ci, title: g[0], domain: g[1], path: g[2] + "-" + (ci + 1), own: false, type: g[3] });
      }
      return out;
    });
    var neutral = rows.map(function (r) {
      return { id: r.id, topic: r.topic, cited: r.cited, sentiment: r.sentiment, brands: r.brands.concat(r.also).map(function (b) { return b === brand ? "B" : b; }) };
    });
    var m = compute(neutral, competitors);
    var cov = coverage(neutral, topics);
    var lead = m.leaderboard[0];
    var weakest = cov.slice().sort(function (a, b) { return b.counts.none - a.counts.none || b.counts.negative - a.counts.negative; })[0];
    var summary = brand + " is named in " + m.appearsPct + "% of the simulated answers and cited in " + m.citedPct + "%. When it is named, " + m.positivePct + "% of mentions are positive, and it ranks " + m.rank + " of " + m.of + " in share of voice" + (lead.name === "B" ? "." : " behind " + lead.name + " (" + lead.share + "%).");
    var analysis = [
      "Strongest where intent is concrete and the brand's own pages answer it directly: hats sizing, denim fit and returns.",
      "Weakest on “" + weakest.topic.name + "” — " + weakest.counts.none + " of " + weakest.total + " prompts do not mention the brand" + (weakest.counts.negative ? " and " + weakest.counts.negative + " describe it negatively" : "") + ". The category page reads as lifestyle copy with no checkable specs.",
      "The fastest gains are copy changes that put materials, construction and policy facts where answer engines look: the hero, product descriptions and the promo banner.",
    ];

    // ── Brand perception (screen 6) ──
    var brands = buildBrands(brand, rows, competitors, sources);
    var me = brands.filter(function (b) { return b.isB; })[0];
    var totalRuns = rows.length * RUNS;
    var rivals = brands.filter(function (b) { return !b.isB; }).slice(0, 3).map(function (b) { return b.name; });
    var perception = {
      mentioned: { yes: me.mentions, no: totalRuns - me.mentions, pct: pct(me.mentions, totalRuns) },
      cited: { cited: me.cited, considered: me.considered - me.cited, notConsidered: totalRuns - me.considered, pct: pct(me.cited, totalRuns) },
      sentiment: { pos: me.pos, neu: me.neu, neg: me.neg, posPct: me.posPct },
      runs: totalRuns,
    };
    var headline = [
      { t: brand + " " }, { t: "appears in " + pct(me.mentions, totalRuns) + "% of " + (cfg.categoryLabel || "western-wear") + " answers", tone: "good" },
      { t: " but its own site pushes " }, { t: "lifestyle copy", tone: "bad" },
      { t: ", so AI engines label it “" }, { t: "stylish but unspecific", tone: "bad" },
      { t: "” and " }, { t: "steer buyers to " + rivals.slice(0, -1).join(", ") + ", or " + rivals[rivals.length - 1], tone: "bad" }, { t: "." },
    ];

    // ── Topics (screens 14 / 12) ──
    var topicList = topics.map(function (t) {
      var rs = rows.filter(function (r) { return r.topic === t.id; });
      var per = {};
      rs.forEach(function (r) { r.positioning.forEach(function (p) { var o = per[p.name] || (per[p.name] = { name: p.name, n: 0, pos: 0 }); o.n += 1; if (band(p.score) === "positive") o.pos += 1; }); });
      var arr = Object.keys(per).map(function (k) { return per[k]; });
      var byVis = arr.slice().sort(function (a, b) { return b.n - a.n; }), byPer = arr.slice().sort(function (a, b) { return b.pos - a.pos || b.n - a.n; });
      var mine = per[brand] || { n: 0, pos: 0 };
      var bestRival = arr.filter(function (x) { return x.name !== brand; }).reduce(function (a, x) { return Math.max(a, x.n); }, 0);
      var trailing = mine.n < bestRival;
      var visIn = rs.filter(function (r) { return r.brandInAnswer; }).length;
      var sourced = rs.filter(function (r) { return r.cited; }).length;
      var acts = recRows(domain).filter(function (x) { return x.topic === t.id; }).length;
      var grid = arr.sort(function (a, b) { return b.n - a.n; }).map(function (x) {
        return { name: x.name, isB: x.name === brand, mentions: x.n, coverage: pct(x.n, rs.length),
          cells: rs.map(function (r) { var p = r.positioning.filter(function (q) { return q.name === x.name; })[0]; return { pid: r.id, q: r.q, score: p ? p.score : null }; }) };
      });
      return { id: t.id, name: t.name, note: t.note, group: trailing ? "trailing" : "leading", opportunity: trailing ? "Low" : "High",
        prompts: rs.map(function (r) { return r.id; }), promptsN: rs.length, actionsN: acts,
        mentionedPct: pct(visIn, rs.length), sourcedPct: pct(sourced, rs.length),
        perceptionRank: byPer.map(function (x) { return x.name; }).indexOf(brand) + 1 || byPer.length + 1,
        visibilityRank: byVis.map(function (x) { return x.name; }).indexOf(brand) + 1 || byVis.length + 1,
        visibleIn: visIn, invisibleIn: rs.length - visIn, grid: grid,
        insight: t.note + " " + brand + " is named in " + visIn + " of " + rs.length + " prompts here." };
    });

    // ── Sources (screen 10) ──
    var srcList = sources.map(function (s) {
      var ps = rows.filter(function (r) { return r.sources.indexOf(s.id) !== -1; });
      return { id: s.id, title: s.title, domain: s.domain, path: s.path, own: s.own, type: s.type, effect: s.effect, note: s.note, prompts: ps.length };
    });
    var maxP = srcList.reduce(function (a, s) { return Math.max(a, s.prompts); }, 1);
    srcList.forEach(function (s) { s.barPct = Math.round((s.prompts / maxP) * 100); });
    var sourceGroups = {
      boosting: srcList.filter(function (s) { return s.effect === "boosting"; }).sort(function (a, b) { return b.prompts - a.prompts; }),
      hurting: srcList.filter(function (s) { return s.effect === "hurting"; }).sort(function (a, b) { return b.prompts - a.prompts; }),
      considered: srcList.filter(function (s) { return s.effect === "neutral"; }).sort(function (a, b) { return b.prompts - a.prompts; }),
    };

    // Top domains by how many prompts cite/consider any of their pages.
    var domMap = {};
    srcList.forEach(function (s) { var o = domMap[s.domain] || (domMap[s.domain] = { domain: s.domain, own: s.own, sources: 0, prompts: 0 }); o.sources += 1; o.prompts += s.prompts; });
    var topDomains = Object.keys(domMap).map(function (k) { return domMap[k]; }).sort(function (a, b) { return b.prompts - a.prompts || (a.domain < b.domain ? -1 : 1); }).slice(0, 6);

    // ── Strategic analysis (screens 13 / 15) ──
    var negN = me.neg, ownCites = rows.filter(function (r) { return r.sources.some(function (s) { return srcById[s].own; }); }).length;
    var ownHurt = rows.filter(function (r) { return r.sources.some(function (s) { return srcById[s].own && srcById[s].effect === "hurting"; }); }).length;
    var strategic = [
      { heading: brand + " ranks " + ord(me.rank) + " of " + brands.length + " but its own site is holding it back.",
        paras: [
          [{ t: "Across " + rows.length + " prompts and " + competitors.length + " tracked competitors, " }, { t: brand + " was named in " + me.prompts + " answers", tone: "good" }, { t: " — a " + pct(me.prompts, rows.length) + "% mention rate. Visibility is not the whole story. What matters is what happens once it is named." }],
          [{ t: negN + " of " + me.prompts + " mentions carry negative sentiment.", tone: "bad" }, { t: " When " + (rivals[0] || "a competitor") + " is named it tends to be recommended with specifics; when " + brand + " is named it is described in general terms." }] ] },
      { heading: "Pages on " + domain.replace(/^www\./, "") + " that get cited are not all helping",
        paras: [
          [{ t: "Of the " + ownCites + " prompts where " + domain.replace(/^www\./, "") + " appeared as a source, " }, { t: ownHurt + " pulled lifestyle-focused content", tone: "bad" }, { t: ". The AI engines used the category page's own words, with no technical specs, to justify characterising the brand as a lifestyle label." }],
          [{ t: "The brand's own site is the strongest evidence answer engines have for that label.", tone: "bad" }, { t: " More visibility for the current copy means more fuel for the narrative, not less." }] ],
        note: "Where the brand's pages are cited, the content pulled reinforces the lifestyle narrative. The category page is the strongest evidence answer engines have for classifying the brand that way, so more traffic to it alone will not help." },
      { heading: "The content audit that matters most",
        paras: [
          [{ t: "Category copy shifted gradually toward mood and occasion over successive refreshes. " }, { t: "Specs, construction detail and testing were crowded out", tone: "bad" }, { t: " without anyone making a deliberate decision to do that." }],
          [{ t: "Meanwhile, useful material such as the sizing guide and returns policy still exists and is cited. " }, { t: "It is under-linked and under-promoted.", tone: "bad" }, { t: " The brand is sitting on assets it could put in front of answer engines quickly." }] ],
        note: "This is a pattern, not a decision: copy drifted to lifestyle language one refresh at a time. The recommended actions reverse it page by page, starting with the hero, product descriptions and the promo banner. (Simulated narrative.)" },
    ];

    // Per-action perception: mean signed score of the brand across the prompts the
    // action targets (absent = 0), then an illustrative simulated "after" derived
    // from the action's lift. Improvement = after - before.
    var recs = recRows(domain);
    recs.forEach(function (rc) {
      var sc = rc.impactedPrompts.map(function (pid) { var r = rows.filter(function (x) { return x.id === pid; })[0]; return r && r.score != null ? r.score : 0; });
      var before = sc.length ? Math.round(sc.reduce(function (a, b) { return a + b; }, 0) / sc.length) : 0;
      var after = Math.max(-100, Math.min(100, before + Math.round(rc.lift.positive * 3 + rc.lift.cited / 2 + rc.lift.appears)));
      rc.perception = [before, after]; rc.improvement = after - before;
    });
    var report = {
      simulated: true,
      label: SIMULATED_LABEL,
      generatedAt: new Date().toISOString(),
      brand: brand, domain: domain, competitors: competitors,
      metrics: m, summary: summary, analysis: analysis,
      topics: topics, coverage: cov,
      prompts: rows, sources: sources, recommendations: recs,
      // Palmata skin data (all derived from `prompts` above)
      runsPerPrompt: RUNS, perception: perception, headline: headline, brandTable: brands,
      topicList: topicList, sourceGroups: sourceGroups, topDomains: topDomains, strategic: strategic,
    };
    return applyConfig(report, cfg);
  }

  // Rename fictional rivals and align the "before" copy to the loaded storefront. Works on
  // the finished (plain-data) report so every screen stays consistent with the prompt rows.
  function applyConfig(report, cfg) {
    var map = {};
    (cfg.competitors || []).forEach(function (n, i) { if (n && COMPETITORS[i]) map[COMPETITORS[i]] = n; });
    (cfg.extras || []).forEach(function (n, i) { if (n && EXTRAS[i]) map[EXTRAS[i]] = n; });
    var keys = Object.keys(map);
    if (keys.length) {
      var re = new RegExp(keys.map(function (k) { return k.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }).join("|"), "g");
      report = JSON.parse(JSON.stringify(report).replace(re, function (m) { return JSON.stringify(map[m]).slice(1, -1); }));
    }
    report.recommendations.forEach(function (rc) {
      if (rc.id === "r1" && cfg.hero) rc.before = Object.assign({}, rc.before, cfg.hero);
      if (rc.id === "r5" && cfg.navLabel) rc.before = { label: cfg.navLabel };
    });
    return report;
  }

  global.HOLO_AEO_FIXTURE = {
    SIMULATED_LABEL: SIMULATED_LABEL, SENT: SENT, SENT_LABEL: SENT_LABEL,
    build: build, compute: compute, band: band,
    // Simulated before/after for a page edit: applies `after` over a copy of
    // `before` and returns both plus the illustrative lift.
    simulateEdit: function (rec, before) {
      var after = Object.assign({}, before, rec.after);
      return { simulated: true, label: SIMULATED_LABEL, page: rec.page, before: before, after: after, lift: rec.lift };
    },
  };
})(window);
