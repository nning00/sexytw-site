import { parseCityPage } from "./city-page-path.mjs";

function isAdmin(pathname) {
  try { return /^\/+admin(?:[/\\]|$)/i.test(decodeURIComponent(pathname)); }
  catch { return true; }
}

// Only query parameters that switch the displayed content belong in a page view.
export function publicPagePath(pathname, params) {
  if (!pathname || isAdmin(pathname)) return null;
  if (/^\/regions\/[^/]+\/(?!overview\/?$)[^/]+\/?$/.test(pathname)) {
    const pages = params.getAll("page");
    const page = pages.length === 1 ? parseCityPage(pages[0]) : null;
    if (page && page > 1) return `${pathname}?page=${page}`;
  }
  if (/^\/articles\/?$/.test(pathname) && params.getAll("view").length === 1 && params.get("view") === "featured") {
    return `${pathname}?view=featured`;
  }
  return pathname;
}

function initialReferrer(referrer, origin) {
  let url;
  try { url = new URL(referrer); } catch { return ""; }
  if (!/^https?:$/.test(url.protocol) || isAdmin(url.pathname)) return "";
  if (url.origin !== origin) return url.origin;
  const path = publicPagePath(url.pathname, url.searchParams);
  return path ? origin + path : "";
}

// Keep state for the life of this document, including React effect replays.
const sessions = new WeakMap();

export function trackPage(win, measurementId, path) {
  const disable = `ga-disable-${measurementId}`;
  const session = sessions.get(win) ?? { initialized: false, paused: false };
  sessions.set(win, session);
  if (!path || isAdmin(win.location.pathname)) {
    if (session.initialized && !win[disable]) {
      win[disable] = true;
      session.paused = true;
    }
    session.page = null;
    return;
  }
  if (session.paused) {
    win[disable] = false;
    session.paused = false;
  }
  const previous = session.page;
  if (win[disable] || previous?.page_path === path) return;
  const fields = {
    page_title: win.document.title,
    page_location: win.location.origin + path,
    page_path: path,
    page_referrer: previous === undefined
      ? initialReferrer(win.document.referrer, win.location.origin)
      : previous?.page_location ?? "",
  };
  // Queue the first event before the lazy external tag has downloaded.
  if (!session.initialized) {
    win.dataLayer ??= [];
    win.gtag ??= function () { win.dataLayer.push(arguments); };
    win.gtag("js", new Date());
  }
  win.gtag("set", fields);
  if (!session.initialized) {
    win.gtag("config", measurementId, { send_page_view: false });
    session.initialized = true;
  }
  win.gtag("event", "page_view", { send_to: measurementId, ...fields });
  session.page = fields;
}

export function trackLineClick(win, measurementId, anchor) {
  const fields = sessions.get(win)?.page;
  if (!fields || win[`ga-disable-${measurementId}`] || isAdmin(win.location.pathname)) return;
  if (!/^https?:$/.test(anchor.protocol) || !/(^|\.)line\.me$|^lin\.ee$/i.test(anchor.hostname)) return;
  win.gtag("event", "line_click", {
    send_to: measurementId,
    ...fields,
    link_url: anchor.origin + anchor.pathname,
    link_text: anchor.textContent?.trim() || "LINE",
  });
}
