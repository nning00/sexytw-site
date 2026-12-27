// A user agent is only a claim. Cross-check it against edge verification,
// and keep inspection-tool traffic separate from possible scheduled fetches.
export function sitemapObservation(request, response) {
  const ua = request.headers.get("user-agent") || "";
  const agent = /Google-InspectionTool/i.test(ua) ? "inspection"
    : /Googlebot/i.test(ua) ? "googlebot-claim"
    : /GoogleOther|Google-Site-Verification|Google-Read-Aloud/i.test(ua) ? "google-other" : "other";
  const verifiedSearch = request.cf?.verifiedBotCategory === "Search Engine Crawler";
  if (response.status < 400 && agent === "other" && !verifiedSearch) return null;
  return {
    message: "sexytw-sitemap-v1", agent, verifiedSearch,
    method: ["GET","HEAD"].includes(request.method) ? request.method : "other",
    status: response.status,
    xml: response.headers.get("content-type")?.startsWith("application/xml") === true,
    urls: Number(response.headers.get("x-sexytw-sitemap-urls")) || 0,
    cacheHit: response.headers.get("x-sexytw-sitemap-cache") === "HIT",
  };
}
