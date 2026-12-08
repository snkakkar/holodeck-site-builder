# CX layers contract (Stage B)

Single source of truth for Stage B agents A-E. If code and this file disagree, fix the code or amend this file in the same change. Layers are **add-ons of `retailCab`**, never new experience ids (do not follow the `paths.js` header recipe). A layer failure never fails the storefront build.

Fixed rules for every agent: no push/deploy; plain `<script>` globals only (no modules, no fetch inside anything that ships in the export); Gemini limits (no large `minItems`, `maxOutputTokens` on every JSON call, grounded calls cannot use JSON/schema/cache); no Cavender's/KS/NTO/Western text in generated output; all Palmata data labelled `Simulated, illustrative data`; match existing ES5-style IIFE code; no new dependencies; `node --test test/*.test.mjs` stays green.

---

## 1. State

### 1.1 Toggles (`builder/simple-experiences.js` `generalQuestions`)

| id | type | options | default | targetPath | appliesTo |
|---|---|---|---|---|---|
| `cxContent` | select | `yes` "Add Contentful + Slack layer", `no` "Storefront only" | `no` | `simple.answers.general.cxContent` | `["retailCab"]` |
| `cxAeo` | select | `yes` "Add Palmata AEO report", `no` "Storefront only" | `no` | `simple.answers.general.cxAeo` | `["retailCab"]` |

A layer is **requested** when `retailCab` is selected AND the answer is `"yes"`. Add-later / Home-card pre-tick set the same answer to `"yes"`. Slack is part of the content layer; there is no third toggle.

### 1.2 Layer records (`state.cxLayers`, inside the `app.state` blob, persisted by `commit()`; no schema change)

```json
{ "content": { "status": "ready", "_failed": false, "_reason": "", "_generating": false,
               "_progress": 0, "_genStatus": "", "usedGemini": true, "generatedAt": "2026-12-08T10:00:00Z",
               "sourceSig": "<hash of brandConfig.brand.name + copy.heroTitle + catalog length>", "data": { } },
  "aeo":     { "...same keys..." } }
```

| key | rule |
|---|---|
| `status` | `idle` (never built / interrupted, no data) / `generating` / `ready` (Gemini output) / `fallback` (deterministic template defaults) / `failed` (no usable data) |
| `_failed`, `_reason` | `_failed` true only when there is NO usable `data`. A failed *rebuild* keeps old `data` + `status`, sets `_reason` only |
| `_generating`, `_progress`, `_genStatus` | transient; reset by `clearStaleBuildFlags` |
| `data` | the blocks in sections 2 and 3. Absent key / `data == null` means the layer is **absent** |
| `sourceSig` | lets the Done panel show "storefront changed since this layer was built, rebuild?" |

A layer is **present** iff `data` is an object and `status` is `ready` or `fallback`. `state.cxLayers` may be undefined on old projects: always read through `(state.cxLayers || {})[name]`.

---

## 2. Content layer

### 2.1 Derived deterministically (module `HOLO_CX_SEED`, file `contentful-seed.js`, pure, no DOM, no Gemini)

`HOLO_CX_SEED.build(snapshot, extras) -> entries[]` where `snapshot` is:

```json
{ "brandName": "", "brandColor": "#hex", "bannerText": "", "bannerPrefix": "", "copy": {},
  "nav": [{ "label": "", "href": "" }], "heroUrl": "", "heroSecondaryCta": "",
  "cardSkus": ["sku"], "products": [{ "sku": "", "name": "", "description": "" }],
  "mediaLib": [{ "id": "img-style-0", "label": "", "alt": "", "url": "" }] }
```

- Preview/builder: `CX.snapshot(storefrontWindow)` reads it from the live iframe (nav links, painted `--hero-image`, rendered `.product-card[data-cx-sku]` order via `data-cx-slot`/`data-cx-sku`).
- Export/headless: `HOLO_CX_SEED.snapshotFromConfig(brandConfig, products)` best-effort mirror (nav from `navCategories` using the router.js:50-70 slug rule; cards = first 3 products of the first nav family, else first 3; mediaLib from `styledPosts` one per trend, max 5). Entry **ids are identical either way** (index based), which is what recs and exports rely on.
- `extras` = `{ tone }` from the Gemini block.

| entry id | type | field -> source |
|---|---|---|
| `hero-image` | ImageAsset | `url` = `snapshot.heroUrl`; name/title "Home hero image"; alt "Hero background"; focal 50/50 |
| `img-style-N` (0-4) | ImageAsset | one per `snapshot.mediaLib` item: label/alt/url from `styledPosts[].trendId` label, `caption`, `image` |
| `hero` | HeroBanner | `heading`=`copy.heroTitle`; `body`=`copy.heroSub`; `ctaLabel`=`copy.heroCta` or `"Shop "+nav[0].label`; `ctaUrl`=`nav[0].href`; `secondaryCtaLabel`=`heroSecondaryCta`; `media`=`hero-image`; contentPosition `center`, mediaPosition `Full`, theme `Primary`, size `Large` |
| `promo` | PromoBanner | `message`=`snapshot.bannerText` (= `brand.promoBanner` minus emoji prefix); `ctaLabel` "Learn more"; `ctaUrl` "" |
| `product-N` (0..cardSkus.length-1, max 8) | ProductRef | `sku`=card sku; `marketingCopy`=`product.description[:150]`; `badge` ""; label=name truncated 46. **Never** price/inventory |
| `collection` | ProductCollection | `name` "Featured collection"; `title`=`copy.heroEyebrow` or "New Arrivals"; `items`=`product-0..N-1` |
| `home` | LandingPage | `name`/label `brand+" Home"`; slug `home`; `hero`=`hero`; `sections`=`[collection, promo]` |
| `nav-N` | NavItem | `label`, `path`=href, `order`=N for each `snapshot.nav` |
| `settings` | SiteSettings | `brand`=name; `primaryColor`=`brandColor`; `tone`=`extras.tone` or "Warm, helpful, brand-forward" |

All entries seed as **published** (en-US only). Also exported: `HOLO_CX_SEED.ids(entries)`, `fieldsOf(entries, id, keys)` (returns current en-US values for the rec "before" panel), `translatableStrings(entries)` (ordered, deduped, max 25: hero heading/body/ctaLabel/secondaryCtaLabel, promo message/ctaLabel, collection title, nav labels, first 3 product marketingCopy), `TYPE_OF_ID(id)` (hero->HeroBanner, promo->PromoBanner, collection->ProductCollection, settings->SiteSettings, `product-N`->ProductRef, `nav-N`->NavItem).

### 2.2 Gemini block (`state.cxLayers.content.data`) — ONE call, `promptForContentLayer`

Call: `HOLO_GEMINI.generate({ jsonMode:true, schema, temperature:0.6, maxOutputTokens:4096, useCache:!forceFresh })`, 90 s timeout, isolated `.catch`. Input: brand name, industry, tone cues from scrape, `translatableStrings(entries)` (JSON array), top-level nav labels, 3 product names. Schema has no `minItems`; counts live in the prompt and code slices.

```json
{
  "version": 1,
  "locale": { "id": "es", "label": "Español" },
  "translations": [ { "source": "<exact seeded string>", "target": "<translated>" } ],
  "tone": "Warm, practical, never pushy",
  "promoVariant": { "name": "Spring refresh hero", "heading": "", "body": "", "ctaLabel": "", "promoMessage": "", "seasonLabel": "Spring" },
  "newItem": { "name": "", "marketingCopy": "", "badge": "New" },
  "slack": { "botName": "ContentfulBot", "channel": "cx-content-ops", "suggestedPrompts": ["Translate the hero to Spanish"] }
}
```

Persisted form is exactly this object (translations kept as the validated array; the UI builds a map). **No image URLs, no tokens, no prices, no entries** (entries are always re-derived).

Validator `HOLO_CX_CONTENT.validate(raw, ctx) -> data` (never throws; returns defaults for any bad part):

| field | rule |
|---|---|
| `locale.id` | v1 always `es`/`Español` (field-driven so the UI/export support more later) |
| `translations` | drop pairs whose `source` is not in `translatableStrings`; drop empty target or `target.length > 3*source.length+20`; missing strings stay untranslated (mock shows `[machine draft]`) |
| `tone` | <= 80 chars |
| `promoVariant` | heading <= 60, body <= 160, ctaLabel <= 24, promoMessage <= 90; all non-empty else default built from `copy` ("Seasonal: "+heroTitle) |
| `newItem` | name <= 50 and must not equal an existing product name (else default "New arrival"); copy <= 120; badge <= 12 |
| `slack.botName` | `/^[A-Za-z][A-Za-z0-9 ]{1,22}(Bot|Agent)$/` else `ContentfulBot` |
| `slack.channel` | lowercase slug `[a-z0-9-]{3,28}` else `cx-content-ops` |
| `slack.suggestedPrompts` | max 8, each <= 90 chars AND `HOLO_CX_SLACK.matchIntent(text)` !== `"unknown"` (the bot is regex-scripted); pad from defaults to >= 6 |

Fallback (Gemini off / any failure): `HOLO_CX_CONTENT.fallback(ctx)` returns the same shape with `translations: []`, defaults above, `status:"fallback"`, `usedGemini:false`; the Content tab shows a visible "Template defaults — translations are machine drafts" notice. Slack, Content, `Send to Contentful` all still work.

Consumers: mock-content `registerTranslations(map)` and `setLocales`; Slack reads `botName/channel/suggestedPrompts/newItem`; Content tab "New hero banner" prefilled from `promoVariant`; `settings.tone`.

---

## 3. AEO layer

### 3.1 Persisted `state.cxLayers.aeo.data` (raw model output only; the report is recomputed, never stored)

```json
{ "version": 1, "simulated": true, "label": "Simulated, illustrative data", "usingTemplate": false,
  "brand": "", "domain": "www.example-brand.com", "category": "outdoor gear",
  "research": { "text": "...grounded free text...", "competitors": [ { "name": "", "domain": "", "note": "" } ], "positioning": "" },
  "topics":  [ { "id": "t1", "name": "", "note": "" } ],
  "prompts": [ { "id": "p1", "topic": "t1", "q": "", "brands": ["B", "Rival"], "cited": false, "sentiment": "none", "answer": "", "sources": ["s-own-home"] } ],
  "sources": [ { "id": "s-own-home", "domain": "", "path": "/", "title": "", "own": true, "type": "Brand site", "effect": "boosting", "note": "" } ],
  "recommendations": [ { "id": "r1", "group": "update", "kind": "quickWin", "impact": 5, "effort": 1, "topic": "t1", "title": "", "whyText": "",
      "suggestedApproach": "", "pages": ["/"], "impactedPrompts": ["p1"], "competitors": [""], "page": "Home page", "target": "hero", "type": "HeroBanner",
      "after": { "heading": "", "body": "", "ctaLabel": "" }, "newEntry": null, "lift": { "appears": 8, "cited": 17, "positive": 6 } } ] }
```

`"B"` in `prompts[].brands` is the customer; `sentiment` in `positive|neutral|negative|none` (`none` iff B absent). `rec.before` is **not stored by Gemini**; it is attached at report-build time from `HOLO_CX_SEED.fieldsOf` (truth, not model text). `rec.why` = first sentence of `whyText` (derived).

### 3.2 Three staged calls (`builder/aeo-foundations.js`, global `HOLO_CX_AEO`)

| # | call | settings | output |
|---|---|---|---|
| 1 | Research | `groundWithSearch:true`, NO json/schema/cache, `maxOutputTokens:2048`, 60 s timeout | free text with labelled lines `CATEGORY:`, `POSITIONING:`, `COMPETITOR: name \| domain \| one line` (x6-9), `QUESTIONS:` (shopper questions). Tolerant line parser into `research`; empty parse = use neutral template competitors |
| 2 | Report body | `jsonMode`, schema WITHOUT `minItems`, `temperature:0.5`, `maxOutputTokens:32768`, 90 s timeout, `useCache` | `topics` (~6), `prompts` (~18, 3 per topic), `sources` (~16, incl. >=4 own-site). Counts live in the prompt; code slices. If JSON is truncated/unparseable: retry by topic (1 call per topic, 3 prompts each, max 3 in parallel), then fall back |
| 3 | Actions | `jsonMode`, schema WITHOUT `minItems`, `maxOutputTokens:16384`, 90 s timeout | `recommendations` (~11: ~6 update, ~3 create, ~2 counter). Prompt includes the validated prompt ids, topic ids, the **exact list of valid entry ids** (`HOLO_CX_SEED.ids`) with their current copy. `after` is a flat superset object; validator keeps only keys valid for `rec.type` |

Calls 2 and 3 are sequential (3 needs 2's ids); call 1 precedes both. Each has an isolated catch; on any failure the whole layer falls back (3.4), partial results are not mixed with template defaults except where the validator top-up rule below says so.

### 3.3 Deterministic code (`demo-apps/cx-layers-preview/aeo-core.js`, global `HOLO_AEO`, pure, replaces `aeo-fixture.js`)

`HOLO_AEO.buildReport(data, ctx) -> report` (ctx = `{ entries, brandName }`): runs `validate`, attaches `before`, then the existing `compute()/coverage()/scoreFor()/band()/buildBrands()` logic from aeo-fixture.js so every metric, brandTable, headline, topicList, sourceGroups, perception, and per-source deltas derive from prompt rows. The report shape is the current `HOLO_AEO_FIXTURE.build` output (`metrics, summary, analysis, coverage, prompts, sources, recommendations, headline, brandTable, topicList, sourceGroups, topDomains, strategic, perception`). Strategic narrative blocks are generated from computed numbers (templates), not by Gemini.

`HOLO_AEO.validate(data, ctx) -> { data, repairs[] }`:

| rule | repair |
|---|---|
| ids: topics `t1..tn`, prompts `p1..pn`, sources unique `s-*`, recs `r1..rn` | duplicate/missing ids re-sequenced; references remapped |
| `prompt.topic` exists | else assign round-robin |
| `prompt.sources` all exist in `sources` | drop unknown; if empty add first own-site source |
| `sentiment` consistent with `brands` | B absent => `none`; B present and `none` => `neutral` |
| balance guard | B present in 3..(n-2) prompts; flip deterministically (lowest/highest hash) until true |
| `sources[].domain` for `own:false` | host forced to end in `.example` (no fabricated real URLs); own-site domain = real brand host |
| `sources[].effect` | in `boosting|hurting|neutral`; at least 3 of each boosting/hurting |
| **`rec.target` must be an existing entry id** (`ids(entries)`) or `null` with `newEntry` | invalid target: remap to the first entry of `rec.type`'s canonical id (`HeroBanner->hero`, `PromoBanner->promo`, `ProductCollection->collection`, `NavItem->nav-0`, `ProductRef->product-0`, `SiteSettings->settings`); if none exists convert to `group:"create"`, `type:"ContentPage"`, `target:null`, `newEntry:{label}` |
| `rec.type` matches `TYPE_OF_ID(target)` | else type := TYPE_OF_ID(target) |
| `rec.after` keys | only fields of that type in mock-content `TYPES`; drop blocked keys (`/^(price|originalprice|saleprice|inventory|stock|quantity|currency)$/i`) and empty values; empty `after` => drop rec |
| `rec.impactedPrompts` | subset of prompt ids; empty => drop rec |
| `rec.impact/effort` 1-5; `lift` ints 0-30 | clamp |
| count | if fewer than 6 valid recs, top up from `templateRecs(ctx)` (neutral, brand-parametrized); cap 12 |

Rec `target` values are **entry ids** (`"hero"`, `"product-0"`, `"nav-0"`...). The prototype `TARGET_ID` map (`product0`, `nav0`) is removed.

### 3.4 Gemini off / failure: template defaults

`HOLO_AEO.templateData(ctx)` returns the full 3.1 shape from brand name, domain (`new URL(website).host`), `navCategories` (topics = first 6 labels, padded with "Quality & returns", "Gifts & occasions"), prompt templates ("What are the best {cat} to buy?", "Where can I find {cat} that lasts?", ...), neutral fictional competitors `Northwind Goods, Harbor & Pine, Summit Supply, Alder Row, Fieldstone Co.` plus 4 extras, and `templateRecs` that read the *real* current copy via `fieldsOf`. `status:"fallback"`, `usingTemplate:true`; Palmata renders a visible banner "Template defaults — generated without AI. Simulated, illustrative data". The Western sample dataset (old fixture content) moves to `aeo-sample-western.js`, loaded **only** by the standalone preview `index.html`, never by builder or export.

---

## 4. Modules and public API

### 4.1 Files

| module | files (all in `demo-apps/cx-layers-preview/` unless noted) | depends on |
|---|---|---|
| cx-core | `cx-core.js` (registry, tabs, toast, theme, `patchWin`/`arrangeGrid`/inspector on `data-cx-*`, `snapshot`), `preview.css`, `cx-shell.css` (shared `.cx-btn/.cx-card/.cx-pill`) | storefront `CX_STOREFRONT` |
| contentful layer | `mock-content.js`, `contentful-seed.js`, `contentful-ui.js`, `contentful.css`, `slack-ui.js`, `slack.css` | cx-core |
| palmata layer | `aeo-core.js`, `palmata-ui.js`, `palmata.css` | cx-core (contentful optional) |
| palmata-bridge | `palmata-bridge.js` (`sendRec`, `TARGET`, `recById`, `recEntryId`, `ensureRelease`) | cx-core + both layers |
| standalone report | `aeo-standalone.js` (CX shim + boot for `AEO_REPORT.html`) | aeo-core, palmata-ui |
| preview page | `index.html` (script order), `app.js` removed after split | all |

`agent-panel.js` (if present anywhere) is deleted. Load order everywhere: `mock-content, contentful-seed, aeo-core, cx-core, contentful-ui, slack-ui, palmata-ui, palmata-bridge`; any may be omitted (layer absent), cx-core must tolerate every omission.

### 4.2 `window.CX` (cx-core)

```
CX.register(name, { label, order, rootId, layer, render() , badge?() })   // name: "contentful"|"slack"|"palmata"
CX.layers                    // registry: { content:{ present, data }, aeo:{ present, data } }
CX.setLayers({ content, aeo })// host passes layer.data blocks (or undefined); recomputes presence, tabs, report
CX.has(cap)                  // cap: "contentful"|"slack"|"palmata"|"sendRec"
CX.tabs()                    // derived list: Storefront always; each registered module whose layer is present
CX.go(tab) / CX.refresh() / CX.toast(msg) / CX.fail(err)
CX.attachFrame(iframeEl)     // embedded mode: never sets src, never detaches; waits CX_STOREFRONT.ready
CX.snapshot(win)             // -> HOLO_CX_SEED snapshot from the live storefront
CX.report()                  // computed report or null when aeo absent
CX.state, CX.store, CX.actions, CX.patchWin, CX.frameReady, CX.esc, CX.$, CX.$$
CX.boot(opts)                // opts: { frame?, roots?, layers?, mode: "standalone"|"embedded"|"report" }
```

- Tabs are registration-driven: `contentful` and `slack` register only when `layers.content.present`; `palmata` only when `layers.aeo.present`. `index.html`/builder never hardcode tab buttons.
- `CX.actions` base set (contentful layer): `save, review, approve, cancelWorkflow, addToRelease, createRelease, publishNow, runRelease, translate, createDraftProduct, focusEntry`. `sendRec` is added **only by palmata-bridge when both layers are present**.

### 4.3 Absent-layer behavior

| situation | behavior |
|---|---|
| content absent, aeo present | Palmata hides "Send to Contentful", "View draft" and the sent-count (guard `CX.has("sendRec")`); `beforeOf` uses `rec.before`; Slack/Content tabs not rendered |
| aeo absent, content present | Content + Slack tabs only; Slack rec intents (`rec N`, "top AEO recommendations", "create plan") are gated on `CX.report()`: bot replies "No AEO report in this build", and `suggestedPrompts` containing rec intents are filtered out; translate/release/pending/create-item intents remain |
| neither | no tabs, no cx scripts loaded (builder lazy-loads on first layer tab) |
| content present with `usingTemplate` | visible template-defaults notice in Content tab header |

### 4.4 How layer data reaches the UI

| context | mechanism |
|---|---|
| Builder Done panel (embedded) | C lazy-loads the cx scripts once (idempotent `loadCxScripts()`), then `CX.boot({ mode:"embedded", frame: <the existing preview iframe>, roots:{contentful,palmata,slack}, layers:{ content: cx.content.data, aeo: cx.aeo.data } })`; rebuild calls `CX.setLayers(...)` only |
| Standalone preview page | `?holo=<token>`: reads `localStorage["holo-cxlayers-"+token]` = `{ "content": data|null, "aeo": data|null }` (SEPARATE from the storefront payload key `holo-appconfig-<token>`; written by builder `stashCxLayers(token, layers)`, quota failure only `console.warn`). Else `window.CX_LAYER_DATA`. Else the Western sample (demo mode) |
| Exported `AEO_REPORT.html` | inline `<script>window.CX_LAYER_DATA={aeo:{...}}</script>` before the scripts; `mode:"report"` |

`window.CX_LAYER_DATA = { content?: <data>, aeo?: <data> }`. Content store state (drafts, releases) is in-memory per session and **not persisted** in v1.

### 4.5 Storefront contract (additive only, owner A)

`window.CX_STOREFRONT` gains `get content()` returning `BrandConfig.content || null`. Existing `data-cx-root|slot|field|sku` attributes are complete for the patch engine (`banner, nav, hero, hero.actions, featured-grid`; `banner.message, brand.name, hero.title, hero.subtitle, legal, signin.badge`; `data-cx-sku` on every `.product-card`). The patch engine must select by these, not by `#top-banner-msg`/`.hero`/`data-name`. Cards map to products by `data-cx-sku`, not by name.

The preview iframe is **never** detached, re-created, or given a new `src` after mount (`window.name` payload is consumed once). A host must switch tabs by hiding panes (`hidden` / CSS), not by re-rendering the Done panel.

---

## 5. Export

### 5.1 `BrandConfig.content` (data-only in v1; storefront ignores it except `CX_STOREFRONT.content`)

D builds it in `buildRetailCabAppPayload` **after** `bakeRetailCabImages` (so image URLs are the baked `images/generated/*` paths) and merges it into the object passed to the existing `GEN.toBrandConfigJs(...)` (`Object.assign({}, baked.brandConfig, { content })`). `retail-cab-config-generator.js` and `brand-loader-sync.test.mjs` are untouched. Emitted only when the content layer is present.

```json
"content": {
  "version": 1, "source": "Mock Contentful model (simulated)",
  "locales": [ { "id": "en-US", "label": "English (US)" }, { "id": "es", "label": "Español" } ],
  "entries": {
    "hero":   { "type": "HeroBanner", "fields": { "heading": { "en-US": "", "es": "" }, "body": { "en-US": "" }, "ctaLabel": { "en-US": "" }, "ctaUrl": { "en-US": "/boots" }, "media": "hero-image" } },
    "promo":  { "type": "PromoBanner", "fields": { "message": { "en-US": "" } } },
    "product-0": { "type": "ProductRef", "fields": { "sku": { "en-US": "SKU123" }, "marketingCopy": { "en-US": "" } } },
    "collection": { "type": "ProductCollection", "fields": { "title": { "en-US": "" }, "items": { "en-US": ["product-0"] } } }
  }
}
```

Rules: published entries from `HOLO_CX_SEED.build(snapshotFromConfig(bakedBrandConfig, products), {tone})` plus `es` values from `data.translations` where present; **no drafts, no price/inventory/stock, no tokens/signed URLs, no `gcs:`**; `slack`, `promoVariant`, `newItem` are NOT exported.

### 5.2 `AEO_REPORT.html`

Root of the ZIP (`root + "AEO_REPORT.html"`), emitted only when the aeo layer is present AND retailCab packaged. One self-contained file: inline CSS (`tokens.css` + `cx-shell.css` + `palmata.css`), inline JS (`aeo-core.js`, `cx-core.js`, `palmata-ui.js`, `aeo-standalone.js`), data in an inline `<script>`; escape `<`, `>`, U+2028/2029 in the JSON; no `fetch`, no external requests except none. Non-dismissible top banner and `<title>` text "Simulated, illustrative data"; template-defaults notice when `usingTemplate`; read-only (no Send to Contentful). Report is computed in-browser by `HOLO_AEO.buildReport` from the persisted raw data plus a snapshot-from-config entry list (embedded as part of `CX_LAYER_DATA.meta.entries`). D fetches the source files from `/demo-apps/cx-layers-preview/` and `/builder/styles/tokens.css` at export time (http only, same mechanism as `fetchAppTemplate`).

### 5.2b `apps/retailCab/layers.html` (full interactive layers page, double-click, no server)

Emitted next to the storefront's `index.html` when the content and/or aeo layer is present AND retailCab is packaged; any fetch/template failure skips it (export never fails). One page with Storefront + Contentful + Slack + Palmata tabs and "Edit in Contentful". Browsers block a page from reaching into a separate file in an iframe on `file://`, so the storefront's own `index.html` is embedded as the iframe's `srcdoc` (same origin; relative URLs still resolve because the page sits in the same folder; the router treats `about:` like `file:` and routes in the hash). Support files live in `apps/retailCab/cx/` (cx-core, mock-content, contentful-seed, contentful-ui, slack-ui, palmata-ui, palmata-bridge, aeo-core + css + tokens.css); generated by `generateLayersPageHtml`; layer data embedded as `window.CX_LAYER_DATA` (scrubbed of gcs:/signed URLs). `CX.boot({exported:true})` skips the dev-only products.json fetch.

### 5.4 Single-app pages (one browser tab per app, double-click, no server)

Exported next to the storefront's `index.html` (all under `apps/retailCab/`): `index.html` (storefront, with satellite injected), `contentful.html`, `slack.html`, `palmata.html` (each only when its layer is present; slack needs the content layer, palmata the aeo layer). Support files in `cx/`. Separate `file://` tabs in the same folder share `localStorage`, `storage` events and `BroadcastChannel`; they cannot reach into each other's windows, so every cross-app action goes through the shared store (CX_SYNC) or `window.open(sibling + "#entry=<id>")`.

**Page template**: `demo-apps/cx-layers-preview/app-shell.html`, plain string replace of `{{NAME}}` (the template's own header comment spells them `@NAME@` so replacing is safe). Placeholders: `{{TITLE}}` (escaped text), `{{APP}}` (`contentful|slack|palmata`), `{{ROOT_ID}}` (`contentful-root|slack-root|palmata-root`), `{{ROOT_CLASS}}` (`ctf-root|sl-root|pm-root`), `{{CSS_LINKS}}`, `{{LAYER_DATA}}` (JSON incl. `meta`; escape `<`, `>`, U+2028/9; use a replacer FUNCTION so `$` in JSON is not interpreted), `{{SCRIPTS}}`, `{{SYNC_KEY}}` (JS string literal), `{{SIBLINGS}}` (JSON object). The template calls `CX.boot({mode:"app", app, syncKey, siblings})` itself.

| page | CSS (cx/, in order) | scripts (cx/, in order) |
|---|---|---|
| contentful.html | tokens, preview, cx-shell, contentful | mock-content, contentful-seed, aeo-core (if aeo), cx-core, contentful-ui, slack-ui (optional; drives nothing here), palmata-ui + palmata-bridge (only if aeo present: they enable "Send to Contentful" / agents) |
| slack.html | tokens, preview, cx-shell, slack | mock-content, contentful-seed, aeo-core (if aeo), cx-core, slack-ui, palmata-bridge (if aeo, for `rec N` intents) |
| palmata.html | tokens, preview, cx-shell, palmata | mock-content, contentful-seed, aeo-core, cx-core, palmata-ui, palmata-bridge (if content present) |
| index.html (storefront) | its own | its own scripts, then BEFORE `</body>`: `<script>window.CX_LAYER_DATA=...</script>`, `cx/mock-content.js`, `cx/contentful-seed.js`, `cx/cx-core.js`, `cx/cx-satellite.js`, `<script>CX.boot({mode:"app",app:"storefront",syncKey,siblings})</script>`. The storefront keeps its own look; satellite only patches via `data-cx-*` hooks |

Omitting any layer script is allowed (cx-core tolerates it). Slack/Palmata pages hide the shell bar.

**`CX_LAYER_DATA`** = `{ content?, aeo?, meta }`; `meta` = `{ brandName, entries, siblings, syncKey, products? }`. `entries` = `HOLO_CX_SEED.build(snapshotFromConfig(...))` (the seeded baseline; ids match every page). `siblings` = `{ storefront?, contentful?, slack?, palmata? }` with RELATIVE hrefs of pages that exist (`"index.html"`, `"contentful.html"`, ...); `CX.boot` option `siblings` overrides. Only existing pages are listed, so the "Open: ..." strip hides itself when fewer than two exist. `products` is optional (the Contentful editor's product picker); the storefront page reads `window.__HOLO_PREVIEW_PRODUCTS` (js/products.js) instead.

**`CX.boot({mode:"app", app, syncKey?, siblings?, sync?})`** (`app`: `contentful|slack|palmata|storefront`): no storefront iframe. The Contentful live-preview pane iframes the sibling storefront with `?cxpane=1` (cross-origin on `file://`, driven by `postMessage`); with no storefront sibling the preview falls back to the App channel render. `CX.go("<other app>")` and `CX.actions.focusEntry(id)` open/re-target the sibling tab (`window.open(href#entry=<id>&t=<ts>, "cx-<app>")`, falls back to navigation); the Contentful page opens the entry on load and on `hashchange` (`#entry=hero`). `CX.has("contentful"|"slack"|"palmata")` is true for a sibling that exists. `CX.has("sendRec")` needs both layers present on THIS page.

**Shared store (`CX_SYNC`, in mock-content.js)**: `store.serialize()` / `store.hydrate(state)` (entries incl. drafts + published snapshots, workflow status, releases, timeline, locales, id counter, demo clock). `CX_SYNC.open(store, {key, onRemote?, getExtra?, readOnly?, channel?})` returns `{restore, commit, touch, flush, handle, quiet, clear, read, version, key, storageKey, tabId, close}`. Envelope `{v, t, src, store, extra}` is written (whole-state, last write wins by `t` then `v` then `src`) to `localStorage["cxsync:"+syncKey]`, posted on `BroadcastChannel("cxsync:"+syncKey)`, and received via `storage` events; a remote snapshot is applied while `applying` is set so it never echoes. `extra` carries `{sent, mode, locale}` (Palmata "sent" marks, and which view the storefront tab shows). Boot order in an app page: layers -> if a snapshot exists for `syncKey` hydrate from it (reload keeps edits), else seed `meta.entries` as the published baseline and persist. The Contentful page shows a "Reset demo content" button (`CX.resetDemo()`): clears the snapshot, re-seeds the baseline and publishes it to every tab. Use a per-export random `syncKey` so two different exports in one browser profile do not share state.

**`cx-satellite.js`** (`CX_SATELLITE.start`, called by `CX.boot` app=storefront): page role = read-only CX_SYNC listener that applies `CX.patchWin(window, preview)` (published unless the Contentful tab switched to Preview; same locale), plus the floating "Edit in Contentful" control (entry picker, "Click to edit" inspector) and the sibling strip. Pane role (`?cxpane=1`) = passive; obeys `postMessage` `{cxMsg:"ping"|"patch", p, opts}` from its parent and answers `{cxMsg:"ready"}`; inspector clicks post `{cxMsg:"inspect", id}`. No content layer => plain storefront, nothing injected.

In-iframe pages (`layers.html`, builder preview, `AEO_REPORT.html`) are unchanged: they do not pass `sync`, so nothing is persisted there.

### 5.3 Docs

| file | entry |
|---|---|
| hub `index.html` (`generateHubIndexHtml(state, appIds, extraCards)`) | extra card "AEO Report" -> `AEO_REPORT.html`, blurb "Simulated answer-engine visibility report. Illustrative data." |
| `README.md` | "Optional layers" section: Content layer (data in `apps/retailCab/js/brand-config.js` under `content`), AEO report (`AEO_REPORT.html`, simulated) |
| `HOW_TO_RUN.md` | AEO_REPORT.html opens by double-click, no server needed; `apps/retailCab/layers.html` also opens by double-click |

---

## 6. Persistence and assets

- Layer `data` for **content** carries `images` = `{ "banner-anon"|"banner-member"|"product-1..3": url }` plus `imageStatus` (`"generated"|"fallback"`), created at site creation by `HOLO_CX_CONTENT.generate` (via `HOLO_RETAILCABFOUND.generateContentLayerImages`; never live). Gemini off/failed/aborted-per-image falls back to the storefront hero/product image (or the key is omitted); the layer is never failed by images. `mapAssetValues` walks `cxLayers.content.data.images` so gcs tokens are saved and re-signed on load. Seed derives ImageAsset entries `img-banner-anon`, `img-banner-member`, `img-product-1..3` (offered in the new-banner picker; new banners default to `img-banner-anon`). Export bakes them to `images/generated/*` and `BrandConfig.content` / embedded layer data reference only those local paths (no `gcs:`/signed URLs). AEO data still has no image URLs.
- `clearStaleBuildFlags(state)`: for each of `content`, `aeo` in `state.cxLayers`: if `_generating`: set `_generating=false`, `_progress=0`, `_genStatus=""`; if no `data`: `status="idle"`, `_failed=true`, `_reason="Build was interrupted"`; if `data` exists keep `status`/`data`. Return `changed`.
- Rebuild is atomic and idempotent: generate into a local record, swap into `state.cxLayers[name]` only on success; running twice yields the same entry ids and no duplicated listeners/observers (`patchWin` already replaces, not stacks).
- Pipeline (C): layers start after retailCab's photo pass completes (hero URL exists), run in parallel with other apps/help agent, each `.catch(()=>null)` into the record; count them in `totalTasks`; add a stage `{ label: "Add the CX layers", from: 0.85 }` between existing stages (keep `bxSimpleStages`/`bx-simple-stage` ids), shown only when a layer is requested. Layer failure sets `_failed/_reason`, never throws.

---

## 7. File ownership (no file has two owners; waves are sequential)

| wave | agent | may edit / create | must NOT touch |
|---|---|---|---|
| 1 | **A core/split** | everything under `demo-apps/cx-layers-preview/` (split `app.js`, `cx-core.js`, `contentful-seed.js`, `aeo-core.js`, `palmata-bridge.js`, `aeo-standalone.js`, `aeo-sample-western.js`, `slack-ui.js` config-driven, UIs/CSS, `index.html`; delete `aeo-fixture.js`, `app.js`, any `agent-panel.js`); additive only in `demo-apps/retail-cab/index.html` and `demo-apps/retail-cab/js/views.js` (data-cx attrs, `CX_STOREFRONT.content`); `demo-apps/retail-cab/CONFIG_CONTRACT.md` (CX hooks section); new `test/cx-core.test.mjs`, `test/cx-seed.test.mjs` | `builder/*` |
| 1 | **B generators** | new `builder/content-layer-foundations.js` (`HOLO_CX_CONTENT`: `generate(state,opts)`, `validate`, `fallback`, `promptForContentLayer`, `schema`), new `builder/aeo-foundations.js` (`HOLO_CX_AEO`: `generate(state,opts)`, prompts/schemas for the 3 calls, tolerant research parser), new `test/cx-generators.test.mjs` (smoke.mjs fake-window loader: validators, target-id repair, offline fallback, Gemini-off). Uses `HOLO_CX_SEED`/`HOLO_AEO` from A via script globals | everything else; does not wire into `builder.js` |
| 2 | **C builder UI** | `builder/builder.js` (toggles rendering if needed, `runSimpleGeneration` wiring, `SIMPLE_STAGES`, `renderSimpleDone` tab strip + add-later/rebuild, `clearStaleBuildFlags`, `stashCxLayers`, `loadCxScripts`), `builder/simple-experiences.js`, `builder/paths.js` (Home cards -> add-on entries), `builder/index.html` (script tags for B's two files), `builder/builder.css`/`builder/styles/*` (tab strip), `test/paths-registry.test.mjs`, `test/ui-contract.test.mjs` | `zip-exporter.js`, `project-store.js` |
| 2 | **D export** | `builder/zip-exporter.js` (`buildRetailCabAppPayload` content merge, `buildDemoZipPayload` AEO_REPORT.html + hub extra card, README/HOW_TO_RUN text), the AEO_REPORT.html builder lives inside `zip-exporter.js` (no new script tag, so `builder/index.html` stays C's), `test/cx-export.test.mjs` | `builder.js`, `retail-cab-config-generator.js` |
| 3 | **E cimulate migration** | `builder/project-store.js` (one-way load migration `apps.cimulate`/`cx_app_cimulate`/`appId:"cimulate"` -> retailCab; `mapAssetValues` unchanged), removal of cimulate from `APP_CATALOG`/`SIMPLE_SLIDE_ORDER`/id lists in `builder/builder.js`, `APP_TEMPLATE_FILES`/`APP_META` in `zip-exporter.js`, `builder/paths.js` header comment, `.env.example`, README, migration test `test/cimulate-migration.test.mjs`. Runs only after C and D are merged | feature code from A-D |

`server.js`, `package.json`, `builder/gemini-client.js` are owned by nobody in Stage B (no changes expected). If an agent needs a change in a file it does not own, it records the request in its return text instead of editing.

### Interface hand-offs (stable names)

| from -> to | symbol |
|---|---|
| A -> B, C, D | `HOLO_CX_SEED.{build, snapshotFromConfig, ids, fieldsOf, translatableStrings, TYPE_OF_ID}`, `HOLO_AEO.{buildReport, validate, templateData, templateRecs}`, `HOLO_CX_SLACK.matchIntent(text)` (exported from `slack-ui.js`), `CX.boot/CX.setLayers/CX.attachFrame` |
| B -> C | `HOLO_CX_CONTENT.generate(state, {onStatus, signal, forceFresh}) -> Promise<record>`; `HOLO_CX_AEO.generate(...)`; both **never reject**, resolve with a full layer record (section 1.2, `data` per sections 2-3) |
| C -> A | `CX.boot` option names in 4.2/4.4; DOM root ids `contentful-root`, `palmata-root`, `slack-root` |
| D -> A | list of source files inlined into `AEO_REPORT.html` (5.2); `CX_LAYER_DATA.meta.entries` |

Script order for builder (`builder/index.html`, C): `contentful-seed.js`, `aeo-core.js` loaded from `../demo-apps/cx-layers-preview/` (single canonical copy, no duplicate under `builder/`), then `content-layer-foundations.js`, `aeo-foundations.js` after `retail-cab-foundations.js`.

### Test gates per agent

A: seed ids stable across `build` for DOM-snapshot vs `snapshotFromConfig`; `buildReport` metrics agree with rows; palmata renders with content absent. B: validators repair bad `target`/ids, Gemini-off yields `status:"fallback"` with notice flags, no Western strings in any fallback output. C: ui-contract + paths-registry green; `clearStaleBuildFlags` cases; add-later twice is idempotent. D: exported `brand-config.js` parses and `BrandConfig.content` has no price/gcs; `AEO_REPORT.html` contains the simulated banner and no `fetch(`/`http` script src. E: old project fixture loads and has no stranded slides.
