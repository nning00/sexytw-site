import test from "node:test";
import assert from "node:assert/strict";
import { watchScrollThreshold } from "../lib/after-paint.mjs";
import { scheduleAnalytics } from "../lib/analytics-loader.mjs";
import { trackPage } from "../lib/google-analytics.mjs";

const id = "G-TEST";
function browser() {
  let seq = 0;
  const timers = new Map();
  const frames = new Map();
  const scripts = [];
  const document = Object.assign(new EventTarget(), {
    head: { appendChild: script => scripts.push(script) },
    getElementById: id => scripts.find(s => s.id === id),
    createElement: tag => ({ tag }),
    title: "Page", readyState: "loading", referrer: "",
  });
  const win = Object.assign(new EventTarget(), {
    document,
    location: new URL("https://example.test/"),
    requestAnimationFrame(fn) { frames.set(++seq, fn); return seq; },
    cancelAnimationFrame(key) { frames.delete(key); },
    setTimeout(fn, delay) { timers.set(++seq, { fn, delay }); return seq; },
    clearTimeout(key) { timers.delete(key); },
  });
  function frame() {
    for (const [key, fn] of [...frames]) { frames.delete(key); fn(); }
  }
  function tick(ms) {
    for (const [key, task] of [...timers]) {
      if (task.delay === ms && timers.delete(key)) task.fn();
    }
  }
  return { win, scripts, frame, tick, timers };
}

test("startup and scroll do not synchronously read layout; bursts coalesce and unmount cancels", () => {
  const { win, frame, tick } = browser();
  let y = 220, reads = 0;
  Object.defineProperty(win, "scrollY", { get() { reads++; return y; } });
  const changes = [];
  const stop = watchScrollThreshold(win, 220, past => changes.push(past));
  const scroll = () => win.dispatchEvent(new Event("scroll"));
  scroll(); scroll(); frame();
  assert.equal(reads, 0);
  tick(0);
  assert.equal(reads, 1);
  y = 221;
  scroll(); scroll(); frame(); tick(0);
  scroll(); frame(); tick(0);
  y = 0;
  scroll(); frame(); stop(); tick(0);
  scroll(); frame(); tick(0);
  assert.equal(reads, 3);
  assert.deepEqual(changes, [false, true]);
});

test("first view is queued once before a post-load paint, then only one tag loads", () => {
  const { win, scripts, frame, tick, timers } = browser();
  trackPage(win, id, "/");
  scheduleAnalytics(win, id);
  assert.equal(win.dataLayer.filter(args => args[1] === "page_view").length, 1);
  win.dispatchEvent(new Event("load"));
  frame(); tick(0);
  assert.equal(scripts.length, 0);
  tick(300);
  assert.equal(scripts.length, 1);
  assert.equal(scripts[0].src, "https://www.googletagmanager.com/gtag/js?id=" + id);
  assert.equal(scripts[0].fetchPriority, "low");
  assert.equal(timers.size, 0);
  scheduleAnalytics(win, id);
  win.dispatchEvent(new Event("click"));
  tick(2500);
  assert.equal(scripts.length, 1);
});

test("interactions, hidden page and timeout can start GA before the load event", () => {
  for (const event of ["pointerdown", "keydown", "click", "pagehide", "hidden", "deadline"]) {
    const { win, scripts, timers } = browser();
    scheduleAnalytics(win, id);
    if (event === "hidden") {
      win.document.visibilityState = "hidden";
      win.document.dispatchEvent(new Event("visibilitychange"));
    } else if (event === "deadline") timers.values().next().value.fn();
    else win.dispatchEvent(new Event(event));
    assert.equal(scripts.length, 1, event);
    assert.equal(timers.size, 0, event);
  }
});

test("an admin route, opt-out or cleanup cancels a pending load", () => {
  for (const state of ["admin", "opt-out", "cleanup"]) {
    const { win, frame, tick, scripts } = browser();
    win.document.readyState = "complete";
    const cancel = scheduleAnalytics(win, id);
    frame();
    if (state === "admin") win.location.pathname = "/%61dmin/content";
    if (state === "opt-out") win["ga-disable-" + id] = true;
    if (state === "cleanup") cancel();
    win.dispatchEvent(new Event("click"));
    tick(0); tick(300); tick(2500);
    assert.equal(scripts.length, 0);
  }
});
