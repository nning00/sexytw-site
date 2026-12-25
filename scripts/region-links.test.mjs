import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

const read = (path) => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const regionPath = '`/regions/${region.slug}`';
const cityPath = '`/regions/${region.slug}/${city.slug}`';

for (const [path, regionLinks] of [
  ["app/page.tsx", 2], // Quick links and directory headings
  ["components/SiteFooter.tsx", 1],
  ["components/RegionNavClient.tsx", 1],
  ["components/MobileMenuClient.tsx", 1],
]) {
  test(`${path}: region labels target the parent and city links keep their own URLs`, () => {
    const source = read(path);
    assert.equal(source.split("href={" + regionPath + "}").length - 1, regionLinks);
    assert.ok(source.includes("href={" + cityPath + "}"));
    assert.doesNotMatch(source, /\/overview|firstCity|cities\[0\]/);
  });
}

test("city back link, visible breadcrumb and schema share the region canonical", () => {
  const source = read("app/regions/[slug]/[city]/page.tsx");
  assert.ok(source.includes("const regionUrl = " + regionPath));
  assert.match(source, /backHref=\{regionUrl\}/);
  assert.match(source, /href=\{regionUrl\}>\{region\.name\}/);
  assert.match(source, /name: region\.name, path: regionUrl/);
  assert.ok(read("app/regions/[slug]/page.tsx").includes("canonical: " + regionPath));
  assert.match(read("app/regions/[slug]/overview/page.tsx"), /generateMetadata.*from "\.\.\/page"/);
});
