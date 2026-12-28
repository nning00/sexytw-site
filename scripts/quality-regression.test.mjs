import { test } from "node:test";
import assert from "node:assert/strict";
import { sitemapObservation } from "../lib/sitemap-observation.mjs";
import { profileSummary } from "../lib/profile-summary.mjs";
import { covers, coverPath, currentCover } from "../lib/cover-derivatives.mjs";

test("cover derivatives disappear on replacement, unpublishing, ambiguous access or unknown paths", async () => {
  let active, lookups = 0;
  const visible = async path => { lookups++; return path === active; };
  for (const id of covers.keys()) {
    active = coverPath(id);
    const data = { [id]: btoa("webp") };
    const filename = id + ".webp";
    const ok = await currentCover(filename, visible, data);
    assert.equal(await ok.text(), "webp");
    assert.match(ok.headers.get("Cache-Control"), /no-store/);
    const original = await currentCover(filename, visible, {});
    assert.equal(original.status, 302);
    assert.equal(original.headers.get("Location"), "https://lsxrpubpbnshlqnnddgu.supabase.co/storage/v1/object/public/site-media/" + active);
    active = "other";
    assert.equal((await currentCover(filename, visible, data)).status, 404);
    active = null;
    assert.equal((await currentCover(filename, visible, {})).status, 404);
    const failed = await currentCover(filename, async () => { throw Error("internal"); }, data);
    assert.equal(failed.status, 503);
    assert.equal(await failed.text(), "");
  }
  assert.equal(lookups, 4 * covers.size);
  assert.equal((await currentCover("../other.webp", visible, {})).status, 404);
  assert.equal(lookups, 4 * covers.size);
});

test("public profile metadata distinguishes namesakes without storing new data", () => {
  const profile = {
    display_name: "甲", seo_title: "地區｜甲｜編號001",
    seo_description: "地區資訊｜甲。查看公開照片、基本資料、服務地區與聯絡前注意事項；實際安排請以正式聯絡及安全確認為準。",
    card_image_path: "a", profile_images: [{storage_path:"a"}, {storage_path:"b"}],
  };
  const first = profileSummary(profile);
  assert.equal(first.caption, "編號001 · 公開照片 2 張");
  assert.notEqual(first.description, profileSummary({...profile, seo_title: "地區｜甲｜編號002"}).description);
  assert.equal(profileSummary({...profile,seo_description:"編輯文字"}).description, "編輯文字");
  assert.equal(profileSummary({...profile,seo_title:null}).description, profile.seo_description);
});

test("sitemap log distinguishes inspection, crawler claim and error without URL, headers or IDs", () => {
  const request = agent => new Request("https://sexytw.cc/sitemap.xml?q=private", { headers:{"user-agent":agent,"cookie":"private"} });
  const ok = new Response("<xml/>",{headers:{"Content-Type":"application/xml", "X-Sexytw-Sitemap-URLs":"1707"}});
  assert.equal(sitemapObservation(request("browser"),ok), null);
  const bot = sitemapObservation(request("Googlebot private"),ok);
  assert.equal(bot.verifiedSearch,false);
  assert.equal(bot.urls,1707);
  assert.equal(JSON.stringify(bot).includes("private"),false);
  const inspect = Object.assign(request("Google-InspectionTool"),{cf:{verifiedBotCategory:"Search Engine Crawler"}});
  assert.equal(sitemapObservation(inspect,ok).agent,"inspection");
  assert.equal(sitemapObservation(inspect,ok).verifiedSearch,true);
  assert.equal(sitemapObservation(request("browser"),new Response(null,{status:503})).status,503);
});
