import test from "node:test";
import assert from "node:assert/strict";
import { cityEditorialSource, cityQuestion, withCityEditorial } from "../lib/city-editorial.mjs";

const cities = {
  taipei: "台北", "new-taipei": "新北", keelung: "基隆", taoyuan: "桃園", hsinchu: "新竹",
  miaoli: "苗栗", taichung: "台中", changhua: "彰化", nantou: "南投", yunlin: "雲林",
  chiayi: "嘉義", tainan: "台南", kaohsiung: "高雄", pingtung: "屏東",
  yilan: "宜蘭", hualien: "花蓮", taitung: "台東", penghu: "澎湖",
};

function publishedFields(slug, name) {
  return {
    slug, name,
    page_title: `${name}地區定點及外約資訊`,
    seo_title: `${name}外送茶及定點｜LINE預約｜全套服務`,
    seo_description: `${name}外送茶首選，嚴選真人實照高評價優質外送，告別網路照騙。提供快速、安全保密的線上預約服務，價格透明、滿意再消費。現在聯繫享首次預約推薦優惠，體驗專屬私密兩人時光，定點及外約全台都有！`,
    summary: `${name}找茶怕踩雷？免額外房費、省時免久等，優質定點與外送茶一次到位！線上預約方便保密，人氣嚴選、真人實照絕無照騙，價格透明公開，堅持滿意才消費。我們的${name}外送茶用真實口碑說話，讓您看滿意、聊得來再消費，享受最安心的真實體驗！`,
    gallery_description: `瀏覽${name}地區定點茶與外送茶介紹；若需確認當日可預約狀況或實際內容，歡迎私訊 LINE 線上預約，由專人為您保密安排。`,
  };
}

test("all 18 published city templates get distinct copy and a matching transit source", () => {
  const rows = Object.entries(cities).map(([slug, name]) => Object.freeze(publishedFields(slug, name)));
  const updated = rows.map(withCityEditorial);
  for (const field of ["page_title", "seo_title", "seo_description", "summary", "gallery_description"]) {
    const variants = updated.map((row, i) => {
      assert.notEqual(row[field], rows[i][field], row.slug + ":" + field);
      return row[field].replaceAll(row.name, "");
    });
    assert.equal(new Set(variants).size, 18);
  }
  for (const city of updated) {
    assert.ok(city.page_title.includes(city.name) && city.seo_title.includes(city.name));
    const { href, label } = cityEditorialSource(city);
    assert.equal(new URL(href).protocol, "https:");
    assert.ok(label);
    assert.deepEqual(withCityEditorial(city), city);
  }
});

test("city questions are specific to the matching reviewed first-page copy", () => {
  for (const [slug, key] of [["taichung", "烏日"], ["tainan", "永康"]]) {
    const city = withCityEditorial(publishedFields(slug, cities[slug]));
    assert.ok(cityQuestion(city).answer.includes(key));
    assert.equal(cityQuestion({...city, summary: "已更新介紹"}), null);
    assert.equal(cityQuestion({...city, slug: "unknown"}), null);
  }
});

test("partial rows, new edits, visibility and unknown cities are preserved", () => {
  const original = publishedFields("taipei", "台北");
  const partial = { slug: original.slug, name: original.name, summary: original.summary, published: false };
  assert.deepEqual(Object.keys(withCityEditorial(partial)), Object.keys(partial));
  assert.equal(withCityEditorial(partial).published, false);
  for (const custom of ["自行編輯", original.summary + "。", "", null, undefined]) {
    const edited = withCityEditorial({ ...original, summary: custom, seo_title: "另訂標題" });
    assert.equal(edited.summary, custom);
    assert.equal(edited.seo_title, "另訂標題");
    assert.notEqual(edited.page_title, original.page_title);
    assert.equal(cityEditorialSource(edited), null);
  }
  for (const unknown of [null, undefined, { ...original, name: "新名稱" }, { ...original, slug: "toString" }]) {
    assert.equal(withCityEditorial(unknown), unknown);
    assert.equal(cityEditorialSource(unknown), null);
  }
});
