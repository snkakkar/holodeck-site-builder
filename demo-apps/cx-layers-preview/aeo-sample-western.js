// Western-wear sample AEO data. Loaded ONLY by the standalone demo (index.html with no layer data).
// Never part of a customer's build. Simulated, illustrative data.
(function (global) {
  "use strict";
  global.HOLO_AEO_SAMPLE_WESTERN = {
   "version": 1,
   "simulated": true,
   "label": "Simulated, illustrative data",
   "usingTemplate": false,
   "brand": "",
   "domain": "",
   "category": "western-wear",
   "research": {
    "text": "",
    "competitors": [
     {
      "name": "Trailhead Outfitters",
      "domain": "",
      "note": ""
     },
     {
      "name": "Prairie & Pine",
      "domain": "",
      "note": ""
     },
     {
      "name": "Saddleback Supply",
      "domain": "",
      "note": ""
     },
     {
      "name": "Ridgeline Western",
      "domain": "",
      "note": ""
     },
     {
      "name": "Mesa Mercantile",
      "domain": "",
      "note": ""
     },
     {
      "name": "Copperline Co.",
      "domain": "",
      "note": ""
     },
     {
      "name": "Dustrider",
      "domain": "",
      "note": ""
     },
     {
      "name": "Silver Sage",
      "domain": "",
      "note": ""
     },
     {
      "name": "Bramble & Hide",
      "domain": "",
      "note": ""
     }
    ],
    "positioning": ""
   },
   "topics": [
    {
     "id": "t1",
     "name": "Work & ranch boots",
     "note": "High-intent purchase queries where spec evidence decides the answer."
    },
    {
     "id": "t2",
     "name": "Hats & sizing",
     "note": "Fit and shaping questions; guides get cited."
    },
    {
     "id": "t3",
     "name": "Western outfits & denim",
     "note": "Occasion-led discovery."
    },
    {
     "id": "t4",
     "name": "Quality, value & returns",
     "note": "Trust and comparison queries."
    },
    {
     "id": "t5",
     "name": "Kids & family western wear",
     "note": "Parents asking about sizing and matching outfits."
    },
    {
     "id": "t6",
     "name": "Boot care & longevity",
     "note": "How long boots last and how to make them last longer."
    }
   ],
   "prompts": [
    {
     "id": "p1",
     "topic": "t1",
     "q": "What are the best work boots for ranch and farm use?",
     "brands": [
      "Trailhead Outfitters",
      "Saddleback Supply",
      "Prairie & Pine",
      "Mesa Mercantile"
     ],
     "cited": false,
     "sentiment": "none",
     "answer": "For daily ranch work, buyers usually recommend Trailhead Outfitters for its oil-resistant soles, followed by Prairie & Pine for resoleable construction. Saddleback Supply is a budget option. Look for full-grain leather, a shock-absorbing insole and a safety toe if you work around livestock.",
     "sources": [
      "s-review",
      "s-own-boots",
      "s-forum",
      "s-comp-pine",
      "s-care"
     ]
    },
    {
     "id": "p2",
     "topic": "t1",
     "q": "Which cowboy boots last the longest?",
     "brands": [
      "Prairie & Pine",
      "Trailhead Outfitters",
      "Ridgeline Western",
      "Copperline Co."
     ],
     "cited": false,
     "sentiment": "none",
     "answer": "Longevity comes down to construction. Prairie & Pine uses Goodyear-welted soles that can be resoled, and Trailhead Outfitters publishes wear-test results. Ridgeline Western is known for premium leathers.",
     "sources": [
      "s-review",
      "s-mag",
      "s-comp-trail"
     ]
    },
    {
     "id": "p3",
     "topic": "t1",
     "q": "Are western boots comfortable enough to wear all day?",
     "brands": [
      "Prairie & Pine",
      "Trailhead Outfitters",
      "Dustrider"
     ],
     "cited": false,
     "sentiment": "none",
     "answer": "Yes, modern western boots can be very comfortable. Prairie & Pine sells a wide-fit line and Trailhead Outfitters publishes insole specifications. Break them in over two weeks and choose a heel height that suits your day.",
     "sources": [
      "s-forum",
      "s-review",
      "s-video"
     ]
    },
    {
     "id": "p4",
     "topic": "t2",
     "q": "Where can I buy a good felt cowboy hat?",
     "brands": [
      "B",
      "Ridgeline Western",
      "Trailhead Outfitters",
      "Mesa Mercantile"
     ],
     "cited": true,
     "sentiment": "positive",
     "answer": "B carries a broad range of felt and straw hats with in-store shaping help, and the sizing guide is easy to follow. Ridgeline Western focuses on premium custom hats; Trailhead Outfitters stocks a smaller selection.",
     "sources": [
      "s-own-hats",
      "s-mag",
      "s-directory"
     ]
    },
    {
     "id": "p5",
     "topic": "t2",
     "q": "How do I choose the right cowboy hat size and shape?",
     "brands": [
      "Ridgeline Western",
      "Prairie & Pine",
      "Silver Sage"
     ],
     "cited": false,
     "sentiment": "none",
     "answer": "Measure your head just above the eyebrows and match it to the hat chart. Ridgeline Western and Prairie & Pine both publish detailed shaping guides; crown height and brim width should follow your face shape.",
     "sources": [
      "s-mag",
      "s-forum",
      "s-blog-fit"
     ]
    },
    {
     "id": "p6",
     "topic": "t2",
     "q": "Best affordable straw hats for summer?",
     "brands": [
      "Saddleback Supply",
      "B"
     ],
     "cited": false,
     "sentiment": "negative",
     "answer": "Saddleback Supply leads on price with well-reviewed straw hats. B also sells straw styles, though some reviewers find the product pages light on material and ventilation details, which makes comparison difficult.",
     "sources": [
      "s-review",
      "s-own-hats"
     ]
    },
    {
     "id": "p7",
     "topic": "t3",
     "q": "Best jeans to wear with cowboy boots?",
     "brands": [
      "B",
      "Trailhead Outfitters",
      "Prairie & Pine",
      "Copperline Co."
     ],
     "cited": true,
     "sentiment": "positive",
     "answer": "A boot-cut or slim-straight leg sits cleanly over boots. B has a dedicated western denim range with boot-cut fits in multiple inseams; Trailhead Outfitters and Prairie & Pine are alternatives with heavier-weight denim.",
     "sources": [
      "s-own-denim",
      "s-forum",
      "s-review"
     ]
    },
    {
     "id": "p8",
     "topic": "t3",
     "q": "What western wear should I buy for my first rodeo?",
     "brands": [
      "Ridgeline Western",
      "B"
     ],
     "cited": false,
     "sentiment": "neutral",
     "answer": "Start with well-fitted boots, a sturdy hat and dark denim. Ridgeline Western is the premium pick and B is a practical one-stop shop for the full outfit.",
     "sources": [
      "s-mag",
      "s-directory"
     ]
    },
    {
     "id": "p9",
     "topic": "t3",
     "q": "Where to buy matching western outfits for a family?",
     "brands": [
      "Prairie & Pine",
      "Saddleback Supply",
      "Mesa Mercantile"
     ],
     "cited": false,
     "sentiment": "none",
     "answer": "Prairie & Pine has kids' and adult ranges that coordinate, and Saddleback Supply offers value bundles. Buy a size up for kids' boots to allow for growth.",
     "sources": [
      "s-forum",
      "s-directory",
      "s-market"
     ]
    },
    {
     "id": "p10",
     "topic": "t4",
     "q": "Is it worth paying more for handmade boots versus mass-produced?",
     "brands": [
      "Ridgeline Western",
      "Prairie & Pine",
      "B",
      "Bramble & Hide"
     ],
     "cited": false,
     "sentiment": "negative",
     "answer": "Handmade boots usually win on materials and resole-ability. Ridgeline Western and Prairie & Pine publish construction details. B is mentioned as a lifestyle brand, but buyers say its pages rarely explain how the boots are built, so the value case is hard to judge.",
     "sources": [
      "s-review",
      "s-own-boots"
     ]
    },
    {
     "id": "p11",
     "topic": "t4",
     "q": "How do I know if a western boot brand is good quality?",
     "brands": [
      "Trailhead Outfitters",
      "Prairie & Pine",
      "Dustrider"
     ],
     "cited": false,
     "sentiment": "none",
     "answer": "Check for full-grain leather, stitch density, a stacked heel and a clear returns policy. Trailhead Outfitters and Prairie & Pine both publish specifications and warranty terms you can compare.",
     "sources": [
      "s-mag",
      "s-review",
      "s-comp-trail",
      "s-wiki"
     ]
    },
    {
     "id": "p12",
     "topic": "t4",
     "q": "What is the return policy for online western wear orders?",
     "brands": [
      "B",
      "Saddleback Supply"
     ],
     "cited": true,
     "sentiment": "positive",
     "answer": "B accepts returns in store or by mail within its stated window, and its returns page is clear. Saddleback Supply offers returns but charges for return shipping.",
     "sources": [
      "s-own-home",
      "s-directory"
     ]
    },
    {
     "id": "p13",
     "topic": "t5",
     "q": "Where can I buy kids cowboy boots that fit well?",
     "brands": [
      "B",
      "Prairie & Pine",
      "Silver Sage"
     ],
     "cited": true,
     "sentiment": "positive",
     "answer": "B has a kids' range with a size chart that includes a growth allowance, which parents find easy to follow. Prairie & Pine also sells coordinating kids' boots.",
     "sources": [
      "s-own-kids",
      "s-directory",
      "s-forum"
     ]
    },
    {
     "id": "p14",
     "topic": "t5",
     "q": "What size cowboy boots should kids wear?",
     "brands": [
      "Prairie & Pine",
      "Saddleback Supply"
     ],
     "cited": false,
     "sentiment": "none",
     "answer": "Measure both feet in the afternoon and allow a thumb's width at the toe. Prairie & Pine publishes a printable sizing chart and Saddleback Supply offers free exchanges.",
     "sources": [
      "s-forum",
      "s-comp-pine"
     ]
    },
    {
     "id": "p15",
     "topic": "t5",
     "q": "Best matching western outfits for toddlers?",
     "brands": [
      "Saddleback Supply",
      "Prairie & Pine",
      "Mesa Mercantile"
     ],
     "cited": false,
     "sentiment": "none",
     "answer": "Saddleback Supply offers inexpensive toddler bundles; Prairie & Pine has softer-sole boots designed for early walkers.",
     "sources": [
      "s-market",
      "s-directory"
     ]
    },
    {
     "id": "p16",
     "topic": "t6",
     "q": "How do I care for and condition leather boots?",
     "brands": [
      "Trailhead Outfitters",
      "B",
      "Dustrider"
     ],
     "cited": false,
     "sentiment": "neutral",
     "answer": "Brush off dirt, apply a conditioner sparingly and let boots dry away from heat. Trailhead Outfitters publishes a care guide and B stocks conditioners alongside its boots.",
     "sources": [
      "s-care",
      "s-forum",
      "s-own-boots"
     ]
    },
    {
     "id": "p17",
     "topic": "t6",
     "q": "Can western boots be resoled and who does it?",
     "brands": [
      "Prairie & Pine",
      "Trailhead Outfitters",
      "Copperline Co."
     ],
     "cited": false,
     "sentiment": "none",
     "answer": "Boots with a welted construction can usually be resoled by a cobbler. Prairie & Pine runs a resole programme and Trailhead Outfitters lists approved repairers.",
     "sources": [
      "s-review",
      "s-care",
      "s-wiki"
     ]
    },
    {
     "id": "p18",
     "topic": "t6",
     "q": "How long do leather boots last with daily wear?",
     "brands": [
      "Prairie & Pine",
      "Ridgeline Western",
      "Trailhead Outfitters",
      "Bramble & Hide"
     ],
     "cited": false,
     "sentiment": "none",
     "answer": "With regular care, welted leather boots commonly last five to ten years of daily wear. Prairie & Pine and Trailhead Outfitters both publish wear-test data; Ridgeline Western points to premium hides.",
     "sources": [
      "s-review",
      "s-comp-trail"
     ]
    }
   ],
   "sources": [
    {
     "id": "s-own-home",
     "domain": "",
     "path": "/",
     "title": "Home page",
     "own": true,
     "type": "Brand site",
     "effect": "boosting",
     "note": "Clear returns and store-finder content is being quoted."
    },
    {
     "id": "s-own-boots",
     "domain": "",
     "path": "/boots",
     "title": "Boots category page",
     "own": true,
     "type": "Brand site",
     "effect": "hurting",
     "note": "Lifestyle language only — no materials, construction or warranty details for answer engines to quote."
    },
    {
     "id": "s-own-hats",
     "domain": "",
     "path": "/hats",
     "title": "Hats category page",
     "own": true,
     "type": "Brand site",
     "effect": "boosting",
     "note": "Sizing guide is cited for fit questions, though product pages omit material specs."
    },
    {
     "id": "s-own-denim",
     "domain": "",
     "path": "/jeans",
     "title": "Jeans category page",
     "own": true,
     "type": "Brand site",
     "effect": "boosting",
     "note": "Inseam and fit descriptions match how people phrase the question."
    },
    {
     "id": "s-review",
     "domain": "reviews.bootlab.example",
     "path": "/best-work-boots",
     "title": "Best work boots, lab-tested",
     "own": false,
     "type": "Review site",
     "effect": "hurting",
     "note": "Ranks the brand below two competitors, citing missing spec detail."
    },
    {
     "id": "s-forum",
     "domain": "forum.westernlife.example",
     "path": "/threads/boot-comfort",
     "title": "Forum thread: all-day boot comfort",
     "own": false,
     "type": "Community",
     "effect": "boosting",
     "note": "Members recommend the brand's cushioned insoles."
    },
    {
     "id": "s-mag",
     "domain": "magazine.rodeoweekly.example",
     "path": "/guides/first-rodeo",
     "title": "First-rodeo outfit guide",
     "own": false,
     "type": "Editorial",
     "effect": "hurting",
     "note": "Names only premium competitors."
    },
    {
     "id": "s-directory",
     "domain": "directory.shopwest.example",
     "path": "/retailers",
     "title": "Western retailers directory",
     "own": false,
     "type": "Directory",
     "effect": "boosting",
     "note": "Listing confirms store locations and returns."
    },
    {
     "id": "s-own-kids",
     "domain": "",
     "path": "/kids",
     "title": "Kids category page",
     "own": true,
     "type": "Brand site",
     "effect": "boosting",
     "note": "Size chart with growth allowance is quoted for kids' fit questions."
    },
    {
     "id": "s-comp-pine",
     "domain": "prairieandpine.example",
     "path": "/blog/boots-that-last",
     "title": "Boots that last: our construction guide",
     "own": false,
     "type": "Competitor site",
     "effect": "hurting",
     "note": "Publishes the construction detail this brand's pages lack."
    },
    {
     "id": "s-comp-trail",
     "domain": "trailheadoutfitters.example",
     "path": "/wear-test",
     "title": "500-day wear-test results",
     "own": false,
     "type": "Competitor site",
     "effect": "hurting",
     "note": "Gives answer engines hard durability numbers to quote."
    },
    {
     "id": "s-video",
     "domain": "video.rideandreview.example",
     "path": "/watch/boot-break-in",
     "title": "Boot break-in walkthrough (video)",
     "own": false,
     "type": "Video",
     "effect": "boosting",
     "note": "Reviewer recommends the brand's cushioned insoles."
    },
    {
     "id": "s-blog-fit",
     "domain": "blog.fitguides.example",
     "path": "/hat-sizing",
     "title": "Hat sizing explained",
     "own": false,
     "type": "Blog",
     "effect": "neutral",
     "note": "Neutral sizing explainer; names no brand."
    },
    {
     "id": "s-care",
     "domain": "care.leatherworks.example",
     "path": "/boot-care-101",
     "title": "Leather boot care 101",
     "own": false,
     "type": "Guide",
     "effect": "neutral",
     "note": "Generic care advice."
    },
    {
     "id": "s-market",
     "domain": "market.westernswap.example",
     "path": "/boots/pre-owned",
     "title": "Pre-owned western boots marketplace",
     "own": false,
     "type": "Marketplace",
     "effect": "neutral",
     "note": "Listings only."
    },
    {
     "id": "s-wiki",
     "domain": "wiki.westernwear.example",
     "path": "/Cowboy_boot",
     "title": "Cowboy boot - encyclopedia entry",
     "own": false,
     "type": "Reference",
     "effect": "neutral",
     "note": "Background reference."
    }
   ],
   "recommendations": [
    {
     "id": "r1",
     "group": "update",
     "kind": "quickWin",
     "impact": 5,
     "effort": 1,
     "topic": "t1",
     "title": "Shift the hero signal from lifestyle to performance and evidence at the most-crawled page.",
     "why": "Answer engines quote concrete, checkable claims. The hero speaks in mood, so it rarely gets cited for boot-quality questions.",
     "whyText": "Answer engines quote concrete, checkable claims. The home page hero speaks in mood, so it rarely gets cited for boot-quality questions, and competitors that publish specs fill the gap.",
     "suggestedApproach": "Replace the hero heading, body and call to action with specific, verifiable boot claims (leather grade, insole, resoleable construction) and link to the specs.",
     "pages": [
      "/"
     ],
     "impactedPrompts": [
      "p1",
      "p2",
      "p10"
     ],
     "competitors": [
      "Prairie & Pine",
      "Trailhead Outfitters"
     ],
     "page": "Home page",
     "target": "hero",
     "type": "HeroBanner",
     "before": {
      "heading": "The West, Worn Well",
      "body": "Discover the new arrivals — boots, hats, and denim built for the long haul.",
      "ctaLabel": "Shop Boots"
     },
     "after": {
      "heading": "Boots built and tested for working days",
      "body": "Full-grain leather, cushioned insoles and resoleable soles — specs you can check, backed by a clear returns policy.",
      "ctaLabel": "See boot specs"
     },
     "lift": {
      "appears": 8,
      "cited": 17,
      "positive": 6
     }
    },
    {
     "id": "r2",
     "group": "update",
     "kind": "quickWin",
     "impact": 4,
     "effort": 1,
     "topic": "t1",
     "title": "Give AI engines extractable material and construction data from product pages that lack technical content.",
     "why": "Review sites penalize the brand for missing specs; adding them removes the stated reason for ranking it lower.",
     "whyText": "Review sites rank the brand lower citing missing specification detail. Product descriptions are the most quotable surface and currently carry no materials or construction facts.",
     "suggestedApproach": "Add a short spec block (upper, insole, outsole, width and fit) to the top product descriptions, written as plain facts rather than mood.",
     "pages": [
      "/boots"
     ],
     "impactedPrompts": [
      "p1",
      "p10",
      "p11"
     ],
     "competitors": [
      "Trailhead Outfitters",
      "Ridgeline Western"
     ],
     "page": "Product page (featured boot)",
     "target": "product-0",
     "type": "ProductRef",
     "before": {
      "marketingCopy": "Built for the long haul. A boot you will reach for every day.",
      "badge": ""
     },
     "after": {
      "marketingCopy": "Full-grain suede upper, cushioned insole and a leather outsole built for daily wear. Medium width; true to size.",
      "badge": "Specs added"
     },
     "lift": {
      "appears": 4,
      "cited": 8,
      "positive": 4
     }
    },
    {
     "id": "r3",
     "group": "update",
     "kind": "quickWin",
     "impact": 3,
     "effort": 1,
     "topic": "t4",
     "title": "Make the returns promise the site-wide promo headline.",
     "why": "Returns questions already favor the brand; surfacing the policy site-wide reinforces it.",
     "whyText": "Returns questions already favour the brand. Surfacing the policy in the site-wide banner gives answer engines a short, quotable statement on every page.",
     "suggestedApproach": "Swap the promo message for the returns promise and link the call to action to the returns policy page.",
     "pages": [
      "/"
     ],
     "impactedPrompts": [
      "p12",
      "p10"
     ],
     "competitors": [
      "Saddleback Supply"
     ],
     "page": "Site-wide promo banner",
     "target": "promo",
     "type": "PromoBanner",
     "before": {
      "message": "New season styles have landed",
      "ctaLabel": "Learn more"
     },
     "after": {
      "message": "Free returns to any store — wear them in, send them back if they don’t fit",
      "ctaLabel": "Returns policy"
     },
     "lift": {
      "appears": 2,
      "cited": 8,
      "positive": 3
     }
    },
    {
     "id": "r4",
     "group": "update",
     "kind": "strategic",
     "impact": 4,
     "effort": 3,
     "topic": "t1",
     "title": "Lead the featured collection with evidence, not mood.",
     "why": "A collection titled around proof points gives answer engines a quotable summary of why these boots last.",
     "whyText": "A collection titled around proof points gives answer engines a quotable summary of why these boots last, instead of a seasonal label.",
     "suggestedApproach": "Retitle the featured collection around leather, comfort and resoleable construction and keep the three hero products.",
     "pages": [
      "/boots"
     ],
     "impactedPrompts": [
      "p1",
      "p2",
      "p3"
     ],
     "competitors": [
      "Prairie & Pine"
     ],
     "page": "Featured collection",
     "target": "collection",
     "type": "ProductCollection",
     "before": {
      "title": "New Arrivals"
     },
     "after": {
      "title": "Work-ready boots: leather, comfort, resoleable"
     },
     "lift": {
      "appears": 5,
      "cited": 8,
      "positive": 3
     }
    },
    {
     "id": "r5",
     "group": "update",
     "kind": "strategic",
     "impact": 3,
     "effort": 3,
     "topic": "t2",
     "title": "Rename the Boots navigation entry to match search intent.",
     "why": "People ask for 'work boots'; the nav label is generic, which weakens topical relevance on every page.",
     "whyText": "People ask for 'work boots' and 'western boots'. The generic nav label weakens topical relevance on every page of the site.",
     "suggestedApproach": "Rename the first navigation entry to the phrase buyers actually use; keep the URL unchanged.",
     "pages": [
      "/"
     ],
     "impactedPrompts": [
      "p1",
      "p5"
     ],
     "competitors": [
      "Ridgeline Western"
     ],
     "page": "Primary navigation",
     "target": "nav-0",
     "type": "NavItem",
     "before": {
      "label": "Boots"
     },
     "after": {
      "label": "Work & Western Boots"
     },
     "lift": {
      "appears": 3,
      "cited": 0,
      "positive": 0
     }
    },
    {
     "id": "r6",
     "group": "update",
     "kind": "strategic",
     "impact": 3,
     "effort": 4,
     "topic": "t4",
     "title": "Shift the site tone from aspirational to factual and comparative.",
     "why": "The brand voice drives hundreds of pages; a consistent evidence-first tone changes how answers describe it.",
     "whyText": "The brand voice drives every page. A consistent evidence-first tone changes how answer engines describe the brand when it is mentioned.",
     "suggestedApproach": "Update the tone guidance in site settings so new and revised copy leads with materials, construction and fit.",
     "pages": [
      "/"
     ],
     "impactedPrompts": [
      "p6",
      "p10"
     ],
     "competitors": [
      "Trailhead Outfitters",
      "Prairie & Pine"
     ],
     "page": "Site settings (tone)",
     "target": "settings",
     "type": "SiteSettings",
     "before": {
      "tone": "Aspirational, lifestyle-led"
     },
     "after": {
      "tone": "Factual, specific and comparative — lead with materials, construction and fit."
     },
     "lift": {
      "appears": 4,
      "cited": 8,
      "positive": 6
     }
    },
    {
     "id": "r7",
     "group": "create",
     "kind": "strategic",
     "impact": 5,
     "effort": 3,
     "topic": "t1",
     "title": "Publish a lab-tested boot construction guide that explains how each boot is built.",
     "whyText": "Competitors own the 'how are these made' answers because they publish construction detail. The brand has no page an answer engine can cite for welt, shank or leather grade.",
     "suggestedApproach": "Create a structured guide covering leather grade, welt type, shank, insole and resole options, with a comparison table and FAQ markup. Link it from every boot product page.",
     "pages": [
      "/boots",
      "prairieandpine.example/blog/boots-that-last"
     ],
     "impactedPrompts": [
      "p1",
      "p2",
      "p10",
      "p11"
     ],
     "competitors": [
      "Prairie & Pine",
      "Trailhead Outfitters"
     ],
     "page": "New page: boot construction guide",
     "target": null,
     "type": "ContentPage",
     "newEntry": {
      "label": "Boot construction guide"
     },
     "after": {
      "name": "Boot construction guide",
      "title": "How our boots are built: a lab-tested construction guide",
      "slug": "boot-construction-guide",
      "summary": "Leather grade, welt, shank, insole and resole options explained, with the test results behind each claim.",
      "body": "Every boot we sell lists its upper leather, outsole, insole and construction method. This guide explains what each term means, how we test durability, and how to compare boots on facts rather than looks. Includes a resole and warranty overview."
     },
     "lift": {
      "appears": 7,
      "cited": 12,
      "positive": 5
     }
    },
    {
     "id": "r8",
     "group": "create",
     "kind": "strategic",
     "impact": 4,
     "effort": 4,
     "topic": "t6",
     "title": "Publish an open durability and wear-test data page to answer how long the boots last.",
     "whyText": "Durability questions are answered with other brands' wear-test numbers. A published dataset with method notes is the most quotable asset a brand can add.",
     "suggestedApproach": "Publish wear-test results (days worn, sole wear, stitching failures) with the method, and update it each season. Mark it up with structured data.",
     "pages": [
      "/boots",
      "trailheadoutfitters.example/wear-test"
     ],
     "impactedPrompts": [
      "p2",
      "p17",
      "p18"
     ],
     "competitors": [
      "Trailhead Outfitters",
      "Prairie & Pine"
     ],
     "page": "New page: durability data",
     "target": null,
     "type": "ContentPage",
     "newEntry": {
      "label": "Durability and wear-test data"
     },
     "after": {
      "name": "Durability data",
      "title": "Wear-test data: how long our boots really last",
      "slug": "durability-data",
      "summary": "Open results from our wear tests, with method notes and what we changed after each round.",
      "body": "We log days worn, sole wear and stitching failures for each boot family. Results and the test method are published here and refreshed every season so the numbers can be checked."
     },
     "lift": {
      "appears": 5,
      "cited": 10,
      "positive": 4
     }
    },
    {
     "id": "r9",
     "group": "create",
     "kind": "strategic",
     "impact": 3,
     "effort": 2,
     "topic": "t5",
     "title": "Fill the kids and family sizing content void that Prairie & Pine currently dominates.",
     "whyText": "Parents ask sizing and matching-outfit questions that the brand only partly answers. Prairie & Pine's printable sizing chart is cited instead.",
     "suggestedApproach": "Create a kids and family sizing hub: printable size chart, growth allowance advice and matching outfit sets, each linking to product pages.",
     "pages": [
      "/kids",
      "prairieandpine.example/blog/boots-that-last"
     ],
     "impactedPrompts": [
      "p13",
      "p14",
      "p15"
     ],
     "competitors": [
      "Prairie & Pine",
      "Saddleback Supply"
     ],
     "page": "New page: kids sizing hub",
     "target": null,
     "type": "ContentPage",
     "newEntry": {
      "label": "Kids and family sizing hub"
     },
     "after": {
      "name": "Kids sizing hub",
      "title": "Kids and family boot sizing guide",
      "slug": "kids-sizing-guide",
      "summary": "A printable size chart, growth allowance advice and matching outfit ideas.",
      "body": "Measure both feet in the afternoon, allow a thumb's width at the toe and choose half a size up for growing feet. Download the printable chart and browse matching family outfits."
     },
     "lift": {
      "appears": 4,
      "cited": 9,
      "positive": 3
     }
    },
    {
     "id": "r10",
     "group": "counter",
     "kind": "strategic",
     "impact": 4,
     "effort": 3,
     "topic": "t1",
     "title": "Counter the lifestyle-only narrative by resurfacing the brand's performance credentials.",
     "whyText": "Answers describe the brand as a lifestyle label. The performance evidence exists but is buried, unlinked and unpromoted.",
     "suggestedApproach": "Publish a short, factual 'built for work' page that gathers the specs, tests and customer proof in one place, and link it from the home page and boots category.",
     "pages": [
      "/boots"
     ],
     "impactedPrompts": [
      "p6",
      "p10"
     ],
     "competitors": [
      "Ridgeline Western",
      "Saddleback Supply"
     ],
     "page": "New page: built for work",
     "target": null,
     "type": "ContentPage",
     "newEntry": {
      "label": "Built for work: performance credentials"
     },
     "after": {
      "name": "Built for work",
      "title": "Built for work: the performance behind the style",
      "slug": "built-for-work",
      "summary": "The materials, tests and customer proof behind our work boots in one place.",
      "body": "Style is the first thing you notice. These are the things you feel after a long day: leather grade, cushioned insoles, resoleable construction and the returns policy that backs them."
     },
     "lift": {
      "appears": 4,
      "cited": 7,
      "positive": 6
     }
    },
    {
     "id": "r11",
     "group": "counter",
     "kind": "quickWin",
     "impact": 3,
     "effort": 2,
     "topic": "t4",
     "title": "Counter the 'pricey for what you get' narrative with a transparent value breakdown.",
     "whyText": "Handmade-versus-mass-produced answers say the brand's pages rarely explain how the boots are built, so the value case is hard to judge.",
     "suggestedApproach": "Create a cost-per-wear and what-you-pay-for page that compares materials and resole options in plain terms.",
     "pages": [
      "/boots"
     ],
     "impactedPrompts": [
      "p10",
      "p6"
     ],
     "competitors": [
      "Ridgeline Western",
      "Prairie & Pine"
     ],
     "page": "New page: value breakdown",
     "target": null,
     "type": "ContentPage",
     "newEntry": {
      "label": "What you pay for: value breakdown"
     },
     "after": {
      "name": "Value breakdown",
      "title": "What you pay for: a plain-language value breakdown",
      "slug": "value-breakdown",
      "summary": "Where the price goes: materials, construction and the resole that extends a boot's life.",
      "body": "A resoleable boot worn daily costs less per wear than a cheaper boot replaced every year. Here is how the price breaks down and how to compare it fairly."
     },
     "lift": {
      "appears": 3,
      "cited": 6,
      "positive": 5
     }
    }
   ]
  };
})(typeof window !== "undefined" ? window : this);
