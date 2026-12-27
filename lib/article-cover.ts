import { mediaUrl } from "./media-url";
import { covers, coverPath } from "./cover-derivatives.mjs";

// A replacement upload gets a new path and is never sent to the old derivative.
export function isOptimizedCover(path: string) {
  const id = path.slice(path.lastIndexOf("/") + 1, -4);
  return covers.has(id) && path === coverPath(id);
}

export function articleCoverUrl(path: string) {
  const id = path.slice(path.lastIndexOf("/") + 1, -4);
  return isOptimizedCover(path) ? "/article-covers/" + id + ".webp" : mediaUrl(path);
}
