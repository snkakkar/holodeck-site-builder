// ════════════════════════════════════════════════════════════════
//  GEMINI CLIENT — browser-side wrapper for the server Gemini proxy
//
//  Unlike aubrey-client.js, this client holds NO key. The Gemini API
//  key lives only on the server (GEMINI_API_KEY env var); we talk to
//  the same-origin proxy routes in server.js:
//
//    GET  /api/gemini/status    → { configured: bool, model: str }
//    POST /api/gemini/generate  → { text: str, model: str }
//
//  Keeping the key server-side means it never lands in localStorage,
//  exported ZIPs, or shared project JSON — the same isolation goal
//  the Aubrey creds store has, achieved more strongly here.
//
//  Every method returns a promise; failures throw with a friendly
//  message the caller can pipe into toast()/alert UI.
// ════════════════════════════════════════════════════════════════
(function () {
  "use strict";

  const STATUS_URL   = "/api/gemini/status";
  const GENERATE_URL = "/api/gemini/generate";
  const IMAGE_URL    = "/api/gemini/generate-image";

  // The server gates the generate routes on the same salesforce.com JWT
  // the Data API uses. Attach it via HOLO_AUTH.authHeaders(); resolve to
  // {} if auth isn't available so the fetch still fires (and the server
  // returns a clean 401 the caller surfaces). /status stays unauthenticated.
  function authHeaders() {
    const auth = window.HOLO_AUTH;
    return auth && auth.authHeaders ? auth.authHeaders() : Promise.resolve({});
  }

  // Cache the availability probe so repeated UI renders don't spam
  // the server. One probe per page load is plenty; null = not yet
  // checked. If the probe itself errored (network blip, cold start) rather
  // than the server genuinely answering configured:false, only cache that
  // result briefly — otherwise a single transient failure poisons
  // isConfigured() for the rest of the page session with no way to recover
  // short of a reload.
  let _statusPromise = null;
  let _statusAt = 0;
  let _statusWasError = false;
  const STATUS_RETRY_TTL_MS = 10000; // matches FETCH_TIMEOUT_PROXY_MS's tier server-side

  // ─── Retry on rate limit ─────────────────────────────────────
  // The server's per-user rate limiter (server.js rateLimit()) returns
  // 429 with a Retry-After header once a caller exceeds its window —
  // batched image generation (retail-cab-foundations.js) can fire 60-80
  // calls in one run, well past that budget. Without a retry, every
  // call after the limit trips fails and the per-item .catch() in the
  // caller silently drops that image. Wait for Retry-After (falling
  // back to exponential backoff if it's absent) and try again.
  function sleep(ms) {
    return new Promise(function (resolve) { setTimeout(resolve, ms); });
  }
  function retryDelayMs(res, attempt) {
    const header = res && res.headers && res.headers.get && res.headers.get("Retry-After");
    const secs = Number(header);
    // Jitter so concurrent clients that 429 together don't retry in lockstep.
    if (Number.isFinite(secs) && secs > 0) return secs * 1000 + Math.random() * 1000;
    const base = Math.min(30000, 1000 * Math.pow(2, attempt));
    return base / 2 + Math.random() * (base / 2);
  }
  // ─── Client-side pacing ───────────────────────────────────────
  // Retry alone still lets a batch of concurrent calls (Retail CAB fires
  // 4 at a time, 60-80 total) slam the server's 30-req/60s budget all at
  // once — every request in the batch 429s together, and since callers
  // await Promise.all per batch, the WHOLE batch (and the progress bar)
  // stalls for up to a minute waiting on Retry-After. Pace requests to
  // stay under the budget proactively so 429s become rare and progress
  // advances roughly one image at a time instead of bursting then stalling.
  const CLIENT_RATE_MAX = 120; // stay under the server's default 150/60s
  const CLIENT_RATE_WINDOW_MS = 60000;
  let _requestTimes = [];
  let _gate = Promise.resolve();

  function throttleSlot() {
    const next = _gate.then(function () {
      const now = Date.now();
      _requestTimes = _requestTimes.filter(function (t) { return now - t < CLIENT_RATE_WINDOW_MS; });
      if (_requestTimes.length < CLIENT_RATE_MAX) {
        _requestTimes.push(now);
        return;
      }
      const waitMs = CLIENT_RATE_WINDOW_MS - (now - _requestTimes[0]) + 50;
      return sleep(waitMs).then(function () { _requestTimes.push(Date.now()); });
    });
    _gate = next;
    return next;
  }

  // Retries on: HTTP 429 (rate limit), HTTP 5xx (transient server error),
  // and a rejected fetch() itself (network blip/timeout) — previously only
  // 429 retried, so any other failure dropped straight through with zero
  // retries even though it's just as likely to be transient under the
  // concurrent-batch load the Retail CAB photo passes now run at.
  function fetchWithRetry(doFetch, maxRetries) {
    const retries = typeof maxRetries === "number" ? maxRetries : 6;
    function attempt(n) {
      return throttleSlot().then(doFetch).then(function (res) {
        if (res.ok || (res.status !== 429 && res.status < 500) || n >= retries) return res;
        return sleep(retryDelayMs(res, n)).then(function () { return attempt(n + 1); });
      }, function (err) {
        if (n >= retries) throw err;
        return sleep(retryDelayMs(null, n)).then(function () { return attempt(n + 1); });
      });
    }
    return attempt(0);
  }

  // ─── Availability ────────────────────────────────────────────
  // Resolves to { configured, model }. Never rejects — a failed
  // probe is treated as "not configured" so the UI degrades to the
  // copy-paste flow instead of erroring.
  function status(forceFresh) {
    const canReuse = _statusPromise && (!_statusWasError || Date.now() - _statusAt < STATUS_RETRY_TTL_MS);
    if (canReuse && !forceFresh) return _statusPromise;
    _statusPromise = fetch(STATUS_URL, { headers: { Accept: "application/json" } })
      .then(function (res) {
        if (!res.ok) { _statusWasError = true; _statusAt = Date.now(); return { configured: false, model: "" }; }
        _statusWasError = false;
        return res.json();
      })
      .catch(function () {
        _statusWasError = true;
        _statusAt = Date.now();
        return { configured: false, model: "" };
      });
    return _statusPromise;
  }

  function isConfigured(forceFresh) {
    return status(forceFresh).then(function (s) { return Boolean(s && s.configured); });
  }

  // ─── Response cache (opt-in, per-page-session) ──────────────
  // Two calls are expensive AND deterministic (fast/low-temp JSON): the
  // Step-1 story extraction and the full config generation. An SE who
  // re-clicks Extract/Generate on an UNCHANGED script pays the whole
  // call again for the same answer. When a caller passes useCache:true,
  // we hash the request shape and reuse a prior successful result for
  // the rest of the page session. Default OFF — with no flag, generate()
  // behaves byte-identically to before, so no other call site changes.
  //
  // Guards (belt-and-suspenders — the cache only ever holds safe-to-reuse
  // calls): never cache a grounded call (web results are time-sensitive)
  // or a creative one (temperature > 0.4). Bounded to CACHE_MAX entries so
  // it can't grow without limit; oldest evicted first. A one-character
  // prompt change → different hash → fresh call, so it never serves stale
  // output for changed input.
  const CACHE_MAX = 20;
  const _cache = new Map(); // key → resolved text

  // Small, fast, non-cryptographic string hash (djb2 xor). We only need a
  // stable key for equal inputs, not collision resistance — and we log the
  // hash, never the prompt content, to respect the privacy boundary.
  function hashKey(str) {
    let h = 5381;
    for (let i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0;
    return "g" + h.toString(36) + "_" + str.length;
  }
  function cacheKeyFor(payload) {
    return hashKey(JSON.stringify([
      payload.prompt, payload.model || "", !!payload.jsonMode,
      payload.schema || null, payload.temperature, payload.maxOutputTokens,
      !!payload.groundWithSearch,
    ]));
  }
  function cacheEligible(opts, payload) {
    return opts.useCache === true &&
      !payload.groundWithSearch &&
      !(typeof payload.temperature === "number" && payload.temperature > 0.4);
  }
  function cacheStore(key, text) {
    if (_cache.has(key)) _cache.delete(key);
    _cache.set(key, text);
    while (_cache.size > CACHE_MAX) _cache.delete(_cache.keys().next().value);
  }

  // ─── Generation ──────────────────────────────────────────────
  // opts: { prompt: string, jsonMode?: bool, schema?: object, model?: string,
  //         useCache?: bool }
  // Resolves to the raw model text (a string). Pass jsonMode:true to
  // ask Gemini for application/json output (the prompt defines the
  // shape). `schema` additionally constrains output to an OpenAPI
  // responseSchema — only pass a real schema object, not a sample.
  // Pass useCache:true to reuse a prior identical result this page
  // session (see the cache notes above); default off.
  function generate(opts) {
    const prompt = opts && opts.prompt;
    if (!prompt || !String(prompt).trim()) {
      return Promise.reject(new Error("A prompt is required"));
    }
    const payload = { prompt: String(prompt) };
    if (opts.jsonMode) payload.jsonMode = true;
    if (opts.schema && typeof opts.schema === "object") payload.schema = opts.schema;
    if (opts.model) payload.model = opts.model;
    // Opt-in latency controls forwarded to the proxy (see server.js).
    if (opts.fast) payload.fast = true;
    if (typeof opts.temperature === "number") payload.temperature = opts.temperature;
    if (typeof opts.maxOutputTokens === "number") payload.maxOutputTokens = opts.maxOutputTokens;
    // Opt-in Google Search grounding — the proxy adds the google_search tool
    // so Gemini researches the customer on the web before answering. NOTE:
    // on Gemini 2.x this is mutually exclusive with strict JSON mode
    // (responseMimeType/responseSchema), so callers use it for the free-text
    // research pass, NOT the JSON extraction. See server.js.
    if (opts.groundWithSearch) payload.groundWithSearch = true;

    // Opt-in cache: serve a prior identical result instantly (0 tokens).
    const useCache = cacheEligible(opts, payload);
    const cacheKey = useCache ? cacheKeyFor(payload) : null;
    if (useCache && _cache.has(cacheKey)) {
      if (window.console && console.debug) console.debug("[gemini] cache hit", cacheKey);
      return Promise.resolve(_cache.get(cacheKey));
    }

    // The proxy streams a newline-delimited JSON (NDJSON) response —
    // a {type:"start"} line, periodic {type:"ping"} heartbeats while
    // Gemini generates, then a terminal {type:"done",text} or
    // {type:"error",error}. Streaming keeps the HTTP connection alive
    // past Heroku's 30s router limit (H12) on long script parses. We
    // read the stream, ignore pings, and resolve with the full text so
    // callers are unchanged.
    return authHeaders()
      .then(function (auth) {
        return fetchWithRetry(function () {
          return fetch(GENERATE_URL, {
            method: "POST",
            headers: Object.assign({ "Content-Type": "application/json", Accept: "application/x-ndjson" }, auth),
            body: JSON.stringify(payload),
          });
        });
      })
      .catch(function (err) {
        throw new Error("Could not reach the Gemini proxy — is the server running? " +
          "(Underlying: " + ((err && err.message) || err) + ")");
      })
      .then(function (res) {
        // A non-2xx (rate limit, unconfigured, etc.) arrives as a single
        // JSON object, not an NDJSON stream — handle that before streaming.
        if (!res.ok) {
          return res.text().then(function (body) {
            let parsed; try { parsed = JSON.parse(body); } catch (_) { parsed = null; }
            throw new Error((parsed && parsed.error) || ("HTTP " + res.status));
          });
        }
        return readNdjson(res, function (msg) {
          if (msg.type === "error") throw new Error(msg.error || "Gemini error");
          if (msg.type === "done") {
            if (typeof msg.text !== "string") throw new Error("Unexpected response from the Gemini proxy");
            // Cache only successful, eligible results (never errors).
            if (useCache && cacheKey) cacheStore(cacheKey, msg.text);
            return msg.text; // terminal value
          }
          return undefined; // start / ping → keep reading
        });
      });
  }

  // Read an NDJSON stream, passing each parsed line to `onMessage`.
  // Resolves with the first non-undefined value `onMessage` returns
  // (the terminal "done" text); rejects if `onMessage` throws (error
  // line) or the stream ends with no terminal line. Falls back to a
  // buffered read when ReadableStream isn't available.
  function readNdjson(res, onMessage) {
    if (!res.body || typeof res.body.getReader !== "function") {
      // No streaming support — buffer the whole body, then replay lines.
      return res.text().then(function (body) {
        const result = consumeNdjsonLines(body, true, onMessage);
        if (result.done) return result.value;
        throw new Error("Gemini stream ended without a result");
      });
    }
    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    function pump() {
      return reader.read().then(function (step) {
        buffer += decoder.decode(step.value || new Uint8Array(), { stream: !step.done });
        const result = consumeNdjsonLines(buffer, step.done, onMessage);
        buffer = result.rest;
        if (result.done) return result.value;
        if (step.done) throw new Error("Gemini stream ended without a result");
        return pump();
      });
    }
    return pump();
  }

  // Pull complete lines out of `buffer`, parse each as JSON, and run
  // `onMessage`. Returns { rest, done, value } — `rest` is the unparsed
  // tail, `done`/`value` set once onMessage yields a terminal value.
  // When `flush` is true the final line need not be newline-terminated.
  function consumeNdjsonLines(buffer, flush, onMessage) {
    let rest = buffer;
    let nl;
    while ((nl = rest.indexOf("\n")) !== -1) {
      const line = rest.slice(0, nl).trim();
      rest = rest.slice(nl + 1);
      if (!line) continue;
      let msg; try { msg = JSON.parse(line); } catch (_) { continue; }
      const v = onMessage(msg);
      if (v !== undefined) return { rest: rest, done: true, value: v };
    }
    if (flush && rest.trim()) {
      let msg; try { msg = JSON.parse(rest.trim()); } catch (_) { msg = null; }
      if (msg) {
        const v = onMessage(msg);
        if (v !== undefined) return { rest: "", done: true, value: v };
      }
      rest = "";
    }
    return { rest: rest, done: false, value: undefined };
  }

  // ─── Image generation ────────────────────────────────────────
  // opts: { prompt: string, model?: string }
  // Resolves to a ready-to-use data: URL string (the proxy already
  // wraps the base64 inlineData in a data: URL), so the result drops
  // straight into the builder's assetLibrary slots — the same shape
  // the manual file uploader produces.
  function generateImage(opts) {
    const prompt = opts && opts.prompt;
    if (!prompt || !String(prompt).trim()) {
      return Promise.reject(new Error("A prompt is required"));
    }
    const payload = { prompt: String(prompt) };
    if (opts.model) payload.model = opts.model;

    // Same NDJSON streaming protocol as generate() — start/ping/done —
    // so image generation also survives Heroku's 30s router limit. The
    // terminal line carries either {type:"done",url} (server uploaded the
    // bytes to GCS → short public URL) or {type:"done",dataUrl} (inline
    // fallback when GCS isn't configured). Either way we resolve with a
    // string the assetLibrary slot uses directly, so callers are unchanged.
    return authHeaders()
      .then(function (auth) {
        return fetchWithRetry(function () {
          return fetch(IMAGE_URL, {
            method: "POST",
            headers: Object.assign({ "Content-Type": "application/json", Accept: "application/x-ndjson" }, auth),
            body: JSON.stringify(payload),
          });
        });
      })
      .catch(function (err) {
        throw new Error("Could not reach the Gemini proxy — is the server running? " +
          "(Underlying: " + ((err && err.message) || err) + ")");
      })
      .then(function (res) {
        // A non-2xx (rate limit, unconfigured, etc.) arrives as a single
        // JSON object, not an NDJSON stream — handle that before streaming.
        if (!res.ok) {
          return res.text().then(function (body) {
            let parsed; try { parsed = JSON.parse(body); } catch (_) { parsed = null; }
            throw new Error((parsed && parsed.error) || ("HTTP " + res.status));
          });
        }
        return readNdjson(res, function (msg) {
          if (msg.type === "error") throw new Error(msg.error || "Gemini error");
          if (msg.type === "done") {
            // GCS path: server returns {path, url}. Display the signed url
            // now, but register url→token (gcs:<path>) so save re-tokenizes
            // (we never persist a signed url). Fall back to the inline
            // data: url when GCS isn't configured.
            if (typeof msg.path === "string" && msg.path && typeof msg.url === "string" && msg.url) {
              const assets = window.HOLO_ASSETS;
              if (assets && assets.remember) assets.remember(msg.url, "gcs:" + msg.path);
              return msg.url; // terminal value (signed url for immediate display)
            }
            const out = (typeof msg.url === "string" && msg.url) ||
              (typeof msg.dataUrl === "string" && msg.dataUrl) || "";
            if (!out) {
              throw new Error("Unexpected response from the Gemini image proxy");
            }
            return out; // terminal value
          }
          return undefined; // start / ping → keep reading
        });
      });
  }

  // ─── Batched image jobs ──────────────────────────────────────
  // One bounded-parallel runner shared by every photo generator
  // (retail-cab-foundations.js x3, app-foundations.js). jobs = [{ id,
  // generate: () => Promise<url|falsy> }]. Runs `batchSize` at a time, never
  // rejects (a failed job just has no entry in the result), stops issuing new
  // calls once opts.signal aborts. opts.sweep = true adds ONE extra pass over
  // whatever is still missing (catches stragglers that exhausted the retry
  // budget; capped at a single round so it can't starve the shared rate
  // budget). opts.label, when set, logs per-job failures to the console.
  // Resolves to { [id]: url } for the jobs that produced a url.
  function runImageJobs(jobs, opts) {
    opts = opts || {};
    const batchSize = Math.max(1, opts.batchSize || 4);
    const onProgress = typeof opts.onProgress === "function" ? opts.onProgress : function () {};
    const aborted = function () { return !!(opts.signal && opts.signal.aborted); };
    const warn = function (msg, err) {
      if (opts.label && window.console) console.warn("[" + opts.label + "] " + msg + " failed:", (err && err.message) || err);
    };
    const out = {};
    const total = jobs.length;
    let done = 0;

    function attempt(job, tag) {
      return Promise.resolve().then(job.generate)
        .then(function (url) { if (url) out[job.id] = url; })
        .catch(function (err) { warn(tag + job.id, err); });
    }
    function runBatch(start) {
      if (aborted()) return Promise.resolve();
      const slice = jobs.slice(start, start + batchSize);
      if (!slice.length) return Promise.resolve();
      return Promise.all(slice.map(function (job) {
        return attempt(job, "").then(function () { done += 1; onProgress(done, total, job.id); });
      })).then(function () { return runBatch(start + batchSize); });
    }
    function missingNow() { return jobs.filter(function (j) { return !out[j.id]; }); }
    function sweepRound(round) {
      const missing = missingNow();
      if (!missing.length || aborted()) return Promise.resolve();
      return Promise.all(missing.map(function (job) { return attempt(job, "retry " + round + " "); })).then(function () {
        const still = missingNow();
        if (!still.length || round >= 1 || aborted()) {
          if (still.length && opts.label && window.console) {
            console.warn("[" + opts.label + "] " + still.length + " of " + total + " missing after retry: " +
              still.map(function (j) { return j.id; }).join(", "));
          }
          return;
        }
        return sleep(3000).then(function () { return sweepRound(round + 1); });
      });
    }
    return runBatch(0)
      .then(function () { return opts.sweep ? sweepRound(1) : undefined; })
      .then(function () { return out; });
  }

  // Best-effort JSON parse of a model response (strips ```json fences, grabs
  // the outermost object). Returns null on failure. Shared by the foundations.
  function parseJson(text) {
    if (!text) return null;
    let t = String(text).trim();
    const fence = t.match(/```(?:json)?\s*([\s\S]*?)```/i);
    if (fence) t = fence[1].trim();
    const first = t.indexOf("{"), last = t.lastIndexOf("}");
    if (first !== -1 && last !== -1) t = t.slice(first, last + 1);
    try { return JSON.parse(t); } catch (e) { return null; }
  }

  // ─── Public surface ──────────────────────────────────────────
  window.HOLO_GEMINI = {
    status: status,
    isConfigured: isConfigured,
    generate: generate,
    generateImage: generateImage,
    runImageJobs: runImageJobs,
    parseJson: parseJson,
  };
})();
