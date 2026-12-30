import { AsyncLocalStorage } from "node:async_hooks";

// Shared by the Worker's RSC/SSR module environments, never between requests.
const scopeKey = Symbol.for("sexytw.public-read-scope.v1");
/** @type {AsyncLocalStorage<{reads: Map<string, Promise<unknown>>, timings: Map<string, number>, failed: boolean}>} */
const scope = globalThis[scopeKey] ??= new AsyncLocalStorage();
const metricNames = new Set(["cms_settings", "cms_navigation", "cms_home_articles", "cms_article_cards", "cms_article_categories"]);
const metricFor = name => metricNames.has(name) ? name
  : name.startsWith("profiles:region:") ? "cms_region"
  : name.startsWith("profiles:getPublishedProfile:") ? "cms_profile"
  : name.startsWith("profiles:getRelatedProfiles:") ? "cms_related"
  : name.startsWith("profiles:city-location:") ? "cms_city_location"
  : name.startsWith("profiles:city-page:") ? "cms_city_profiles"
  : name.startsWith("articles:detail:") ? "cms_article_detail"
  : name.startsWith("articles:cards:") ? "cms_article_cards" : null;

// The framework may handle a rendering exception internally. Preserve the
// distinction between missing data and a failed lookup across that boundary.
export function markPublicReadFailure(stage) {
  const state = scope.getStore();
  if (!state || state.failed) return;
  state.failed = true;
  const allowed = ["region", "city", "city-page", "profile", "article", "article-categories"];
  console.warn(JSON.stringify({ event: "sexytw-public-read-failed", stage: allowed.includes(stage) ? stage : "other" }));
}

function unavailable(method) {
  return new Response(method === "HEAD" ? null : "暫時無法載入，請稍後重試。", {
    status: 503,
    headers: {
      "Retry-After": "60",
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "private, no-store, max-age=0",
      "CDN-Cache-Control": "no-store",
      "Cloudflare-CDN-Cache-Control": "no-store",
    },
  });
}

/** Only public GET/HEAD renders opt in; actions, admin and sync retain their behavior. */
export async function withPublicReadScope(render, method = "GET") {
  const state = { reads: new Map(), timings: new Map(), failed: false };
  const started = performance.now();
  // Log once only while headers are still pending. This neither cancels reads
  // nor extends their lifetime; ordinary renders clear the timer immediately.
  const slowTimer = setTimeout(() => {
    console.warn(JSON.stringify({
      event: "sexytw-home-slow-stage",
      elapsedMs: Math.round(performance.now() - started),
      pending: [...new Set([...state.reads.keys()].filter(name => metricFor(name) && !state.timings.has(name)).map(metricFor))],
      completed: Object.fromEntries([...state.timings].filter(([name]) => metricFor(name)).map(([name, ms]) => [metricFor(name), Math.round(ms)])),
    }));
  }, 10000);
  let response;
  try {
    response = await scope.run(state, render);
  } catch (error) {
    if (!state.failed) throw error;
  } finally {
    clearTimeout(slowTimer);
  }
  if (state.failed) {
    void response?.body?.cancel().catch(() => {});
    return { response: unavailable(method), serverTiming: "" };
  }
  const timings = [`app_headers;dur=${(performance.now() - started).toFixed(1)}`];
  for (const [name, duration] of state.timings) {
    const metric = metricFor(name);
    if (metric) timings.push(`${metric};dur=${duration.toFixed(1)}`);
  }
  return { response, serverTiming: timings.join(", ") };
}

/** Request-local promise sharing, not a persistent cache or a cross-user store. */
export function publicReadOnce(name, read) {
  const state = scope.getStore();
  if (!state || (!metricNames.has(name) && !name.startsWith("profiles:") && !name.startsWith("articles:detail:") && !name.startsWith("articles:cards:"))) return read();
  const existing = state.reads.get(name);
  if (existing) return existing;
  const started = performance.now();
  const pending = Promise.resolve().then(read).then(value => {
    state.timings.set(name, performance.now() - started);
    return value;
  }, error => {
    // A critical lookup already exhausted its retry budget. Reuse the
    // rejection for metadata + page in this render, never across requests.
    if (!state.failed) state.reads.delete(name);
    throw error;
  });
  state.reads.set(name, pending);
  return pending;
}
