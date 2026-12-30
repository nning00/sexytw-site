import test from "node:test";
import assert from "node:assert/strict";
import { auditSitemapXml, compareCore, fetchSitemapSummary } from "./audit-sitemap.mjs";

const site = "https://sexytw.cc";
const fixture = (...paths) => `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${paths.map(path => `<url><loc>${path.startsWith("/") ? site + path : path}</loc>${path.startsWith("/profiles/") ? "<lastmod>2026-01-01T00:00:00.000Z</lastmod>" : ""}<changefreq>weekly</changefreq><priority>0.7</priority></url>`).join("\n")}
</urlset>`;

test("core comparison catches withdrawals and missing articles without exposing any URLs", () => {
  const base = ["/", "/articles", "/regions/north"];
  const main = fixture(...base, "/privacy", "/terms", "/profiles/one");
  assert.equal(compareCore(main, fixture(...base)).ok, true);
  const stale = compareCore(main, fixture(...base, "/articles/removed"));
  assert.equal(stale.ok, false);
  assert.equal(stale.stale, 1);
  assert.doesNotMatch(JSON.stringify(stale), /removed/);
  assert.equal(compareCore(main, fixture(...base, "/profiles/one")).ok, false);
  assert.equal(compareCore(main, fixture(...base, "/")).ok, false);
  assert.equal(compareCore(fixture(...base, "/articles/new"), fixture(...base)).missing, 1);
});

test("prebuilt URL shapes split cleanly without assuming live catalogue sizes", () => {
  const report = auditSitemapXml(fixture("/", "/privacy", "/terms", "/articles",
    "/regions/north", "/regions/north/taipei", "/articles/category/example",
    "/articles/guide", "/services/" + encodeURIComponent("案例%"), "/profiles/one", "/profiles/two"));
  assert.deepEqual(report.stableByType, {regions: 1, cities: 1, articleDetails: 1, categories: 1, services: 1, other: 4});
  assert.equal(report.profiles, 2);
  assert.equal(report.stable, 9);
  assert.equal(report.invalid, 0);
  assert.equal(report.total, report.unique);
  assert.equal(report.total, report.stable + report.profiles);
});

test("duplicates and unique invalid URLs do not inflate either group or leak URLs", () => {
  const report = auditSitemapXml(fixture("/", "/", "/profiles/example", "/profiles/example",
    "/regions/north/overview", "/regions/north/overview", "/articles/x:hash", "/profiles/a%3Ab",
    "http://sexytw.cc/", "https://sexytw.cc.invalid/", "https://name@sexytw.cc/", "/admin", "/api/internal",
    "/articles/%2F", "/profiles/%", "/terms?test=1", "/articles/../admin", "/profiles/x#test", "/unknown"));
  assert.deepEqual(report.invalidByType, {wrongOrigin: 3, privatePath: 2, alias: 1, colonHash: 2, badPath: 5, unknownRoute: 1});
  assert.equal(report.duplicates, 3);
  assert.equal(report.unique, report.total - 3);
  assert.equal(report.invalid, 17);
  assert.equal(report.profiles, 1);
  assert.equal(report.stable, 1);
  assert.doesNotMatch(JSON.stringify(report), /sexytw|example|internal/);
});

test("partial documents, duplicate loc tags and HTML fail instead of producing partial counts", () => {
  for (const xml of ["<html></html>", fixture(), fixture("/").slice(0, -2),
    fixture("/").replace("</loc>", "</loc><loc>extra</loc>")]) {
    assert.throws(() => auditSitemapXml(xml), /sitemap XML/);
  }
});

test("one public GET only, no credentials, redirects, retries or URL probes", async () => {
  let calls = 0;
  const summary = await fetchSitemapSummary(async (url, options) => {
    calls++;
    assert.equal(url, site + "/sitemap.xml");
    assert.equal(options.method, "GET");
    assert.equal(options.credentials, "omit");
    assert.equal(options.redirect, "error");
    assert.equal(options.headers, undefined);
    assert.ok(options.signal instanceof AbortSignal);
    return new Response(fixture("/", "/profiles/test"));
  });
  assert.equal(calls, 1);
  assert.equal(summary.total, 2);
  await assert.rejects(fetchSitemapSummary(async () => {
    calls++;
    return new Response("unavailable", {status: 503});
  }), /Sitemap unavailable/);
  assert.equal(calls, 2);
});
