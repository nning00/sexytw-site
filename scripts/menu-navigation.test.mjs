import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { menuArticles, menuSearchText } from "../lib/menu-articles.mjs";
import { cityOriginHash, cityReturnPath } from "../lib/city-page-path.mjs";

test("menu searches the full title index while a blank query shows only the original twelve", () => {
  const articles = Array.from({ length: 30 }, (_, n) => ({ slug: String(n), title: "文章 " + n }));
  articles[28].title = "遊戲點數退款";
  articles[29].title = "用 Google 查核網路照片";
  assert.deepEqual(menuArticles(articles, "　"), articles.slice(0, 12));
  assert.deepEqual(menuArticles(articles, "遊戲點數"), [articles[28]]);
  assert.deepEqual(menuArticles(articles, " 網路照片 "), [articles[29]]);
  assert.deepEqual(menuArticles(articles, "ＧＯＯＧＬＥ"), [articles[29]]);
  assert.equal(menuArticles(articles, "文章").length, 28);
  assert.deepEqual(menuArticles(articles, "不存在"), []);
  assert.equal(menuSearchText(" 臺北 "), "台北");
});

test("navigation query requests only published slugs and titles, not just the first twelve", () => {
  const cms = readFileSync(new URL("../lib/cms.ts", import.meta.url), "utf8");
  const nav = cms.slice(cms.indexOf("async function getPublicNavigationUncached"), cms.indexOf("async function getPublishedArticleUncached"));
  assert.match(nav, /\.from\("articles"\)\s*\.select\("slug,title"\)\s*\.eq\("status", "published"\)/);
  assert.doesNotMatch(nav, /\.limit\(12\)/);
});

test("profile back links preserve the city list page, accepting old fragments", () => {
  assert.equal(cityOriginHash("north", "taipei", 1), "#from-city=north/taipei");
  assert.equal(cityReturnPath("#from-city=north/taipei"), "/regions/north/taipei#profiles");
  for (const page of [2, 3, 5, 100000]) {
    const hash = cityOriginHash("north", "new-taipei", page);
    assert.equal(cityReturnPath(hash), `/regions/north/new-taipei?page=${page}#profiles`);
  }
});

test("reject untrusted paths and malformed page parameters", () => {
  for (const item of ["", "//example.org", "../taipei", "north/%2ftaipei", "north/taipei?next=/admin", "north/taipei/../admin"]) {
    assert.equal(cityReturnPath("#from-city=" + item), null);
  }
  for (const page of ["0", "-1", "01", "1e2", "100001", "2&page=3", "2#outside", ""]) {
    assert.equal(cityReturnPath("#from-city=north/taipei&page=" + page), null);
  }
});
