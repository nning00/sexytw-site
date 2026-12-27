export const CITY_PAGE_SIZE = 20;
export const MAX_CITY_PAGE = 100000;

/** @param {string | string[] | undefined} value */
export function parseCityPage(value) {
  if (value === undefined) return 1;
  if (typeof value !== "string" || !/^[1-9]\d{0,5}$/.test(value)) return null;
  const page = Number(value);
  return page <= MAX_CITY_PAGE ? page : null;
}

/** @param {string} region @param {string} city @param {number} page */
export function cityPagePath(region, city, page) {
  const base = `/regions/${encodeURIComponent(region)}/${encodeURIComponent(city)}`;
  return page === 1 ? base : `${base}?page=${page}`;
}

// Only the fragment changes: a profile always has one crawlable URL.
/** @param {string} region @param {string} city @param {number} page */
export function cityOriginHash(region, city, page) {
  const origin = `#from-city=${encodeURIComponent(region)}/${encodeURIComponent(city)}`;
  return page === 1 ? origin : `${origin}&page=${page}`;
}

/** @param {string} hash */
export function cityReturnPath(hash) {
  const match = /^#from-city=([a-z0-9-]{1,64})\/([a-z0-9-]{1,64})(?:&page=(\d{1,6}))?$/.exec(hash);
  if (!match) return null;
  const page = parseCityPage(match[3]);
  return page === null ? null : `${cityPagePath(match[1], match[2], page)}#profiles`;
}

/** A bounded window, with first/last pages always reachable by real links. */
export function cityPageNumbers(current, total) {
  return [...new Set([1, total, current - 1, current, current + 1])]
    .filter(page => page >= 1 && page <= total).sort((a, b) => a - b);
}

// Current catalogues have fewer than 500 pages per city. A bounded directory
// gives crawlers direct links without forcing dozens of next-page hops.
export function cityPageDirectory(total) {
  if (!Number.isSafeInteger(total) || total < 1 || total > 500) return [];
  return Array.from({ length: total }, (_, index) => index + 1);
}
