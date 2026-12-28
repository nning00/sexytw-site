import { isProfileVisibilityPath, applyProfileNoStore } from "../lib/profile-visibility-cache.mjs";
import handler from "vinext/server/fetch-handler";
import { getOriginalFetch } from "vinext/shims/fetch-cache";
import { applyArticleCanonical } from "../lib/article-canonical.mjs";
import { dispatchProfileSync, safeDispatchFailure } from "../lib/profile-sync-dispatch.mjs";
import { withPublicReadScope } from "../lib/public-read-scope.mjs";
import { sitemapUnavailableResponse } from "../lib/live-sitemap.mjs";
import { prebuiltSitemapResponse } from "../lib/prebuilt-sitemap.mjs";
import { sitemapObservation } from "../lib/sitemap-observation.mjs";
import coreXml from "./sitemap-core.xml?raw";

// Bundle the reviewed XML verbatim. Keep this snapshot independent of live
// visibility queries and re-check these URLs before changing the file.
const coreUrlCount = coreXml.split("<loc>").length - 1;
function coreSitemapResponse(request: Request) {
  const allowed = request.method === "GET" || request.method === "HEAD";
  const response = allowed
    ? new Response(request.method === "HEAD" ? null : coreXml, {
        headers: {
          "Content-Type": "application/xml; charset=utf-8",
          "Cache-Control": "public, max-age=0, must-revalidate",
          "X-Sexytw-Sitemap-Urls": String(coreUrlCount),
        },
      })
    : new Response(null, { status: 405, headers: { Allow: "GET, HEAD" } });
  const observation = sitemapObservation(request, response);
  console.log(JSON.stringify({
    message: "sexytw-sitemap-core-v1",
    agent: observation?.agent ?? "other",
    verifiedSearch: observation?.verifiedSearch ?? false,
    method: allowed ? request.method : "other",
    status: response.status,
    xml: allowed,
    urls: allowed ? coreUrlCount : 0,
  }));
  return response;
}

async function sitemapEdgeCache() {
  try { return await caches.open("sexytw-sitemap-files-v1"); }
  catch { return undefined; } // The persisted file, not this optional cache, is authoritative.
}

const worker = {
  async scheduled(controller: ScheduledController, env: Cloudflare.Env) {
    let stage = "initialize";
    try {
      // Scheduled events are not page renders: bypass the framework's
      // request-scoped fetch wrapper for these privileged infrastructure calls.
      const result = await dispatchProfileSync(env, controller.scheduledTime, getOriginalFetch(), (value) => { stage = value; });
      console.log(JSON.stringify({ event: "sexytw-sync-scheduler", scheduledAt: new Date(controller.scheduledTime).toISOString(), ...result }));
    } catch (error) {
      // Do not log credentials, request headers or raw upstream exceptions.
      console.error(JSON.stringify({ event: "sexytw-sync-scheduler", status: "failed", stage, reason: safeDispatchFailure(error) }));
      throw new Error("sexytw-sync-scheduler failed");
    }
  },
  async fetch(request: Request, env: Cloudflare.Env, ctx: ExecutionContext) {
    const requestUrl = new URL(request.url);
    let redirect = false;
    if (requestUrl.protocol === "http:") {
      requestUrl.protocol = "https:";
      redirect = true;
    }
    if (requestUrl.hostname === "www.sexytw.cc") {
      requestUrl.hostname = "sexytw.cc";
      redirect = true;
    }
    if (redirect) {
      return Response.redirect(requestUrl.toString(), 308);
    }

    const publicRender = (request.method === "GET" || request.method === "HEAD") &&
      (requestUrl.pathname === "/" || /^\/(articles|regions|profiles)(?:\/|$)/.test(requestUrl.pathname));
    const visibilityPath = isProfileVisibilityPath(requestUrl.pathname);
    let rendered;
    try {
      rendered = requestUrl.pathname === "/sitemap-core.xml"
        ? { response: coreSitemapResponse(request), serverTiming: "" }
        : requestUrl.pathname === "/sitemap.xml"
        ? { response: await prebuiltSitemapResponse(request, env, { fetchImpl: getOriginalFetch(), cache: await sitemapEdgeCache(), waitUntil: (pending: Promise<unknown>) => ctx.waitUntil(pending) }), serverTiming: "" }
        : publicRender
        ? await withPublicReadScope(() => handler.fetch(request, env, ctx), request.method)
        : { response: await handler.fetch(request, env, ctx), serverTiming: "" };
    } catch (error) {
      if (requestUrl.pathname !== "/sitemap.xml") throw error;
      rendered = { response: sitemapUnavailableResponse(request.method), serverTiming: "" };
    }
    const response = rendered.response;
    if (requestUrl.pathname === "/sitemap.xml") {
      const observation = sitemapObservation(request, response);
      if (observation) console.log(JSON.stringify(observation));
    }
    if (requestUrl.pathname === "/sitemap.xml" && response.status >= 500) {
      await response.body?.cancel().catch(() => {});
      return sitemapUnavailableResponse(request.method);
    }
    const securedResponse = new Response(response.body, response);
    // Aggregate timings only; no query text, identifiers, credentials or user data.
    if (rendered.serverTiming && !request.headers.has("authorization") && !request.headers.has("cookie") && response.ok) {
      securedResponse.headers.append("Server-Timing", rendered.serverTiming);
    }
    if (requestUrl.protocol === "https:") {
      securedResponse.headers.set("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
    }
    securedResponse.headers.set("X-Content-Type-Options", "nosniff");
    securedResponse.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
    applyArticleCanonical(request, requestUrl, securedResponse);
    if (visibilityPath || (publicRender && response.status >= 500)) applyProfileNoStore(securedResponse);
    return securedResponse;
  },
};

export default worker;
