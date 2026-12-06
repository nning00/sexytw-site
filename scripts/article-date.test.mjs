import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import test from "node:test";
import { formatTaipeiArticleDate } from "../lib/article-date.mjs";

const examples = [
  ["2026-12-04T18:21:07.842+00:00", "2026-12-05"],
  ["2026-12-04T18:21:44.668+00:00", "2026-12-05"],
  ["2026-12-04T18:22:41.981+00:00", "2026-12-05"],
  ["2026-12-04T18:23:08.209+00:00", "2026-12-05"],
  ["2026-12-04T15:59:59.999Z", "2026-12-04"],
  ["2026-12-04T16:00:00Z", "2026-12-05"],
  ["2026-12-04T18:26:24.163192+00:00", "2026-12-05"],
  ["2026-12-05T02:21:07.842+08:00", "2026-12-05"],
  ["2026-12-04T10:21:07.842-08:00", "2026-12-05"],
  ["2026-01-31T16:00:00Z", "2026-02-01"],
  ["2026-12-31T16:00:00Z", "2027-01-01"],
  ["2028-02-28T16:00:00Z", "2028-02-29"],
  ["2028-02-29T16:00:00Z", "2028-03-01"],
  ["2026-12-04", "2026-12-04"],
  [" 2026-12-04T18:21:07Z ", "2026-12-05"],
];
for (const [input, expected] of examples) {
  test(`${input} displays as ${expected} in Taiwan`, () => {
    assert.equal(formatTaipeiArticleDate(input), expected);
  });
}

for (const input of [null, undefined, "", " ", "invalid", "2026-02-30", "2026-13-01", "2026-12-04T18:21:07", "invalidZ"]) {
  test(`missing, invalid or timezone-ambiguous value ${String(input)} does not throw`, () => {
    assert.equal(formatTaipeiArticleDate(input), "");
  });
}

test("rendering is independent of the server's timezone", () => {
  const code = `import { formatTaipeiArticleDate } from ${JSON.stringify(new URL("../lib/article-date.mjs", import.meta.url).href)}; process.stdout.write(formatTaipeiArticleDate("2026-12-04T18:21:07Z"));`;
  for (const TZ of ["UTC", "Asia/Taipei", "America/Los_Angeles"]) {
    assert.equal(execFileSync(process.execPath, ["--input-type=module", "-e", code], { env: { ...process.env, TZ }, encoding: "utf8" }), "2026-12-05");
  }
});

test("article renderer uses the formatter but retains original structured timestamps", () => {
  const page = readFileSync(new URL("../app/articles/[slug]/page.tsx", import.meta.url), "utf8");
  assert.match(page, /const date = formatTaipeiArticleDate\(/);
  assert.doesNotMatch(page, /article\.published_at\.slice\(0,\s*10\)/);
  assert.match(page, /datePublished: "published_at" in article \? article\.published_at \|\| undefined/);
  assert.match(page, /dateModified: "updated_at" in article \? article\.updated_at \|\| article\.published_at/);
});
