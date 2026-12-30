import { mediaUrl } from "./media-url";
import { covers, coverPath } from "./cover-derivatives.mjs";

// A replacement upload gets a new path and is never sent to the old derivative.
function derivativeId(path: string) {
  const id = path.slice(path.lastIndexOf("/") + 1, -4);
  return covers.has(id) && path === coverPath(id) ? id : null;
}

export function isOptimizedCover(path: string) {
  // Local WebPs are ready to display. Routing them through /_next/image
  // would only redirect the browser back to the same file.
  return /^\/article-covers\/[a-z0-9-]+\.webp$/.test(path) || derivativeId(path) !== null;
}

export function articleCoverUrl(path: string) {
  const id = derivativeId(path);
  return id ? "/article-covers/" + id + ".webp" : mediaUrl(path);
}
