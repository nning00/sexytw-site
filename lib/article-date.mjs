const taipeiDate = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Taipei",
  calendar: "gregory",
  numberingSystem: "latn",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/** Format a publication date for display only; never change its stored timestamp.
 * @param {string | null | undefined} value
 */
export function formatTaipeiArticleDate(value) {
  if (typeof value !== "string" || !value.trim()) return "";
  const input = value.trim();
  const dateOnly = /^\d{4}-\d{2}-\d{2}$/.test(input);
  // Date-only template content is already a calendar date. Timestamps must
  // contain an explicit offset so the server's local timezone cannot affect it.
  if (!dateOnly && !/(?:Z|[+-]\d{2}:\d{2})$/i.test(input)) return "";
  const date = new Date(dateOnly ? `${input}T00:00:00Z` : input);
  if (!Number.isFinite(date.getTime())) return "";
  if (dateOnly) return date.toISOString().slice(0, 10) === input ? input : "";
  const parts = taipeiDate.formatToParts(date);
  return ["year", "month", "day"].map((type) => parts.find((part) => part.type === type)?.value).join("-");
}
