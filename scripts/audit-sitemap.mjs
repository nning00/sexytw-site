// Read-only diagnostic for the urlset produced by prebuilt-sitemap.review.sql.
// node scripts/audit-sitemap.mjs — one public request; never follows the locs.
import { pathToFileURL } from "node:url";

const site = "https://sexytw.cc";
const otherPages = new Set(["/", "/articles", "/privacy", "/terms"]);

function classify(loc) {
  if (!loc.startsWith(site + "/")) return "wrongOrigin";
  const path = loc.slice(site.length);
  if (otherPages.has(path)) return "other";
  const segments = path.slice(1).split("/");
  for (const segment of segments) {
    let value;
    try { value = decodeURIComponent(segment); } catch { return "badPath"; }
    if (value.includes(":")) return "colonHash";
    if (!value || value === "." || value === ".." || /[/?#\\]/.test(value) ||
        [...value].length > 400 || [...value].some(c => c.charCodeAt(0) <= 32) ||
        encodeURIComponent(value) !== segment) return "badPath";
  }
  const [section, slug, child] = segments;
  if (section === "admin" || section === "api") return "privatePath";
  if (section === "regions" && segments.length === 3) return child === "overview" ? "alias" : "cities";
  if (section === "articles" && slug === "category" && segments.length === 3) return "categories";
  if (segments.length === 2) {
    if (section === "profiles") return "profiles";
    if (section === "regions") return "regions";
    if (section === "articles") return "articleDetails";
    if (section === "services") return "services";
  }
  return "unknownRoute";
}

function inspectXml(xml) {
  // Accept the generator's limited XML grammar, not arbitrary markup or DTDs.
  const header = /^\s*(?:<\?xml [^<>]*\?>\s*)?<urlset\s+xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">\s*/.exec(xml);
  if (!header) throw Error("Unexpected sitemap XML");
  const row = /<url>\s*<loc>([^<>]+)<\/loc>\s*(?:<lastmod>[^<>]+<\/lastmod>\s*)?(?:<changefreq>[^<>]+<\/changefreq>\s*)?(?:<priority>[^<>]+<\/priority>\s*)?<\/url>\s*/y;
  const seen = new Set();
  const stableByType = { regions: 0, cities: 0, articleDetails: 0, categories: 0, services: 0, other: 0 };
  const invalidByType = { wrongOrigin: 0, privatePath: 0, alias: 0, colonHash: 0, badPath: 0, unknownRoute: 0 };
  let profiles = 0, total = 0;
  let cursor = header[0].length;
  row.lastIndex = cursor;
  for (let match; (match = row.exec(xml));) {
    cursor = row.lastIndex;
    total++;
    const loc = match[1];
    if (seen.has(loc)) continue;
    seen.add(loc);
    const type = classify(loc);
    if (type === "profiles") profiles++;
    else if (Object.hasOwn(stableByType, type)) stableByType[type]++;
    else invalidByType[type]++;
  }
  if (!total || xml.slice(cursor).trim() !== "</urlset>") throw Error("Incomplete sitemap XML");
  const stable = Object.values(stableByType).reduce((a, b) => a + b, 0);
  // Duplicates are excess rows; each unique invalid URL has one reason.
  const duplicates = total - seen.size;
  return { seen, summary: { total, unique: seen.size, duplicates, invalid: total - profiles - stable,
    profiles, stable, stableByType, invalidByType } };
}

export function auditSitemapXml(xml) {
  return inspectXml(xml).summary;
}

export function compareCore(mainXml, coreXml) {
  const main = inspectXml(mainXml);
  const core = inspectXml(coreXml);
  const stale = [...core.seen].filter(url => !main.seen.has(url)).length;
  const missing = [...main.seen].filter(url => !core.seen.has(url) && !["profiles", "other"].includes(classify(url))).length;
  const ok = !main.summary.invalid && !core.summary.invalid && !core.summary.profiles &&
    !stale && !missing && core.seen.has(site + "/") && core.seen.has(site + "/articles");
  return { ok, main: main.summary, core: core.summary, stale, missing };
}

async function readXml(path, fetchImpl) {
  const response = await fetchImpl(site + path, {
    method: "GET", redirect: "error", credentials: "omit", signal: AbortSignal.timeout(15000),
  });
  if (response.status !== 200) throw Error("Sitemap unavailable");
  return response.text();
}

export async function fetchSitemapSummary(fetchImpl = fetch) {
  return auditSitemapXml(await readXml("/sitemap.xml", fetchImpl));
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (process.argv.includes("--compare-core")) {
      const result = compareCore(await readXml("/sitemap.xml", fetch), await readXml("/sitemap-core.xml", fetch));
      console.log(JSON.stringify(result, null, 2));
      if (!result.ok) process.exitCode = 1;
    } else {
      console.log(JSON.stringify(await fetchSitemapSummary(), null, 2));
    }
  } catch {
    console.error("Sitemap unavailable or not in the expected XML format.");
    process.exitCode = 1;
  }
}
