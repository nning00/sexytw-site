import { afterPaint } from "./after-paint.mjs";
import { publicPagePath } from "./google-analytics.mjs";

// trackPage has already queued the initial page_view. Let the first screen
// paint before starting the third-party loader, but don't wait for a slow
// image or a timer if someone interacts or leaves early.
export function scheduleAnalytics(win, measurementId) {
  const doc = win.document;
  const id = "site-gtag-" + measurementId;
  const allowed = () => !win["ga-disable-" + measurementId]
    && publicPagePath(win.location.pathname, new URLSearchParams(win.location.search))
    && !doc.getElementById(id);
  if (!/^G-[A-Z0-9]+$/.test(measurementId) || !allowed()) return;

  const early = ["pointerdown", "keydown", "click", "pagehide"];
  const deadline = win.setTimeout(start, 2500);
  let cancelPaint;
  let delay;
  let stopped = false;
  function stop() {
    stopped = true;
    cancelPaint?.();
    win.clearTimeout(deadline);
    win.clearTimeout(delay);
    win.removeEventListener("load", loaded);
    doc.removeEventListener("visibilitychange", visibility);
    for (const type of early) win.removeEventListener(type, start, true);
  }
  function start() {
    if (stopped) return;
    stop();
    // Route/opt-out may have changed while the loader was pending.
    if (!allowed()) return;
    const script = doc.createElement("script");
    script.id = id;
    script.async = true;
    script.fetchPriority = "low";
    script.referrerPolicy = "origin";
    script.src = "https://www.googletagmanager.com/gtag/js?id=" + measurementId;
    script.onerror = () => script.remove();
    doc.head.appendChild(script);
  }
  function loaded() {
    cancelPaint = afterPaint(win, () => { delay = win.setTimeout(start, 300); });
  }
  function visibility() {
    if (doc.visibilityState === "hidden") start();
  }
  for (const type of early) win.addEventListener(type, start, { capture: true, passive: true });
  doc.addEventListener("visibilitychange", visibility);
  if (doc.readyState === "complete") loaded();
  else win.addEventListener("load", loaded, { once: true });
  return stop;
}
