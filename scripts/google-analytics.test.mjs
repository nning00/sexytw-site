import test from "node:test";
import assert from "node:assert/strict";
import { publicPagePath, trackLineClick, trackPage } from "../lib/google-analytics.mjs";

const id = "G-TEST";
const origin = "https://example.test";
const line = Object.assign(new URL("https://line.me/ti/p/team?secret=1#secret"), { textContent: " 加 LINE " });

function fixture(referrer = "") {
  const win = { document: { title: "Public page", referrer } };
  function visit(path) {
    win.location = new URL(path, origin);
    trackPage(win, id, publicPagePath(win.location.pathname, win.location.searchParams));
  }
  function events(name) {
    return win.dataLayer.filter(args => args[0] === "event" && args[1] === name).map(args => args[2]);
  }
  return { win, visit, events };
}

test("admin boot, route changes, late clicks and back to the same public page", () => {
  const { win, visit, events } = fixture("https://example.test/admin/content?secret=1");
  for (const path of ["/admin", "/admin/login", "/%61dmin/seo", "/admin%2Farticles"]) {
    visit(path);
    trackLineClick(win, id, line);
    assert.equal(win.dataLayer, undefined);
    assert.equal(win.gtag, undefined);
  }
  visit("/articles");
  win.location = new URL("/admin", origin);
  trackLineClick(win, id, line);
  visit("/admin/content");
  visit("/admin/seo");
  assert.equal(win[`ga-disable-${id}`], true);
  trackLineClick(win, id, line);
  visit("/articles");
  assert.equal(win[`ga-disable-${id}`], false);
  assert.deepEqual(events("page_view").map(e => e.page_referrer), ["", ""]);
  assert.equal(events("line_click").length, 0);
  assert.equal(win.dataLayer.filter(args => args[0] === "config").length, 1);
  assert.doesNotMatch(JSON.stringify(win.dataLayer), /secret|admin/);
});

test("queue initial view once, track real page and featured changes, strip other query data", () => {
  const { win, visit, events } = fixture("https://search.test/private?q=secret");
  const city = "/regions/north/taipei";
  visit(city);
  visit(city);
  assert.equal(win.dataLayer[0][0], "js");
  const config = win.dataLayer.find(args => args[0] === "config");
  assert.equal(config[1], id);
  assert.equal(config[2].send_page_view, false);
  assert.equal(events("page_view").length, 1);
  for (const q of ["page=1", "page=01", "page=2&page=3", "page=100001", "view=featured", "token=secret#secret"]) {
    visit(city + "?" + q);
  }
  visit(city + "?secret=1&page=2#secret");
  visit(city + "?page=2");
  visit("/articles?page=2");
  visit("/articles?view=featured&secret=1");
  visit("/articles");
  const paths = [city, city + "?page=2", "/articles", "/articles?view=featured", "/articles"];
  const views = events("page_view");
  assert.deepEqual(views.map(e => e.page_path), paths);
  assert.deepEqual(views.map(e => e.page_location), paths.map(p => origin + p));
  assert.deepEqual(views.map(e => e.page_referrer), ["https://search.test", ...paths.slice(0, -1).map(p => origin + p)]);
  assert.doesNotMatch(JSON.stringify(win.dataLayer), /secret|private/);
});

test("LINE clicks use the current public page and sanitized URLs only", () => {
  const { win, visit, events } = fixture(origin + "/articles?view=featured&secret=1");
  visit("/regions/north/taipei?page=2&secret=1");
  trackLineClick(win, id, new URL("https://line.me.example.test/"));
  trackLineClick(win, id, new URL("https://example.test/?target=line.me"));
  trackLineClick(win, id, line);
  const clicks = events("line_click");
  assert.equal(clicks.length, 1);
  assert.equal(clicks[0].page_path, "/regions/north/taipei?page=2");
  assert.equal(clicks[0].page_referrer, origin + "/articles?view=featured");
  assert.equal(clicks[0].link_url, "https://line.me/ti/p/team");
  assert.equal(clicks[0].link_text, "加 LINE");
  assert.doesNotMatch(JSON.stringify(win.dataLayer), /secret/);
});

test("existing opt-out stays active across admin and public navigation", () => {
  const { win, visit } = fixture();
  win[`ga-disable-${id}`] = true;
  visit("/");
  visit("/admin");
  visit("/");
  assert.equal(win[`ga-disable-${id}`], true);
  assert.equal(win.dataLayer, undefined);
});
