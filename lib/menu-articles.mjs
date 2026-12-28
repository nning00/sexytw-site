/** @param {string} text */
export function menuSearchText(text) {
  return text.normalize("NFKC").trim().toLowerCase().replaceAll("臺", "台");
}

/** @param {{slug: string, title: string}[]} articles @param {string} query */
export function menuArticles(articles, query) {
  const term = menuSearchText(query);
  return term
    ? articles.filter(article => menuSearchText(article.title).includes(term))
    : articles.slice(0, 12);
}
