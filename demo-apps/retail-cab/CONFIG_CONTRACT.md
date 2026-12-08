# retail-cab BrandConfig contract

`window.BrandConfig` is the single per-customer config. The baked default lives in `js/brand-config.js` (Cavender's); a preview (`?holo=<token>`) or export replaces it wholesale. Required fields are marked **R**; everything else is optional and falls back to the noted default. Schema source for Gemini: `builder/retail-cab-foundations.js`.

## brand
| field | type | default |
|---|---|---|
| name **R** | string | "Cavender's" |
| agentName **R** | string | "Coco" (views) |
| agentRole | string | "outfitter" |
| signatureFeatureLabel | string | "Shop the Look" |
| tagline / pageTitleSuffix | string | "Western Wear, Boots & Country Style" (tab title = name + " — " + suffix) |
| socialTag | string | "#" + name alphanumerics |
| helpAgentLabel | string | derived |
| promoBanner | string | top banner text; baked "Free Shipping on Orders $75+ ..." |
| legalLine | string | footer legal; default "(c) 2026 Salesforce.com, inc. \| {name} — Powered by Agentforce & Data Cloud." |
| memberLabel | string | sign-in badge; default "My {name} Member" |
| colors | {primary, primaryDk, navy, accent} hex | :root defaults (red) |
| theme | {earth, warm, fontSerif, fontSans, fontUrl} | :root defaults. fontUrl must be https://fonts.googleapis.com/... |
| heroImage / lifestyleImage | url | none (only applied when colors.primary set) |

## copy
All optional strings: heroEyebrow, heroTitle, heroSub, heroCta, trendingTitle, agentIntro, ourStoryLabel, ourStoryHeading, ourStoryBody, ourStoryCta, lookSubtitle, recsSubtitle, heroImage, heroImageSignedIn, lifestyleImage.

## persona
- identity **R**: {name, firstName, email, memberSince}
- gender: "men" | "women" | "unisex" (default "women"; "unisex" disables the signed-in search gender default)
- interests **R**: {families[], categories[], stones[]} — must exist in the catalog
- profile **R**: {stylePersona, loyaltyTier, birthday, location, favoriteCategories[]; optional memberSince, colorPreferences[{name,hex}], metalPreference/signaturePreference, preferredChannel, lifetimeValue}

## Other top-level
- offers **R** (>=1): {id, code, label, short, long, emoji, type tiered-unit|family-percent|free-shipping, discountRates?, percent?, family?, eligibleFirstName, conflictsWith[]}
- navCategories **R**: string[] (4-6)
- catalog / products **R**: SKUs with id, sku, name, price, image, family, category, description, gender, colors[], priceTier
- trends **R** (3-4), chipFilterTable **R** (3; its presence marks a generated brand), styledPosts, lookComplements, chatChips {who[], careFaq[]}, chatFunnel {colorRelevant, attributeLabel, stages[]}, demoQueries, stores {directory, pickupWindows}, homeStore, loyalty, tour {enabled}, imageProxyHosts[]
- orders (new, optional): {carrier, itemNoun} — defaults "FedEx" / "pair" (baked brand only; generated brands already use neutral wording). Order ids/dates remain demo fixtures in `js/orders.js`.

## Mode detection (known debt)
Generated vs baked is still inferred: `HoloUtil.isGeneratedBrand()` (chipFilterTable) and `HoloUtil.hasBrandVocab()` (navCategories/trends). Not yet consolidated into an explicit flag.

## CX hooks (additive, no visual effect)
Attributes: `data-cx-root` (#app-root), `data-cx-slot` = banner | nav | hero | hero.actions | featured-grid, `data-cx-field` = banner.message | brand.name | hero.title | hero.subtitle | legal | signin.badge, `data-cx-sku` on every `.product-card`.

`window.CX_STOREFRONT = { brandName, copy, content, render(), ready }` — `ready` resolves after all storefront scripts load. `content` is `BrandConfig.content` (content-layer data) or null.
