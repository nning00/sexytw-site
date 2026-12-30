import type { Metadata } from "next";
import Image from "next/image";
import { articleCoverUrl, isOptimizedCover } from "@/lib/article-cover";
import Link from "next/link";
import { notFound } from "next/navigation";
import { articles } from "@/data/articles";
import { articleParagraphs, getPublishedArticle, getArticleCardIndex as getPublishedArticles, getSiteSettings, mediaUrl } from "@/lib/cms";
import SiteHeader from "@/components/SiteHeader";
import { articleCategoryName } from "@/components/ArticleCards";
import JsonLd from "@/components/JsonLd";
import { socialMetadata } from "@/lib/seo-metadata";
import { absoluteUrl, breadcrumbStructuredData, imageStructuredData, siteUrl } from "@/lib/structured-data";
import { groupArticleParagraphs } from "@/lib/article-outline.mjs";
import { formatTaipeiArticleDate } from "@/lib/article-date.mjs";

import { articleLinks, articleSources, articleTextParts } from "@/lib/article-links.mjs";
import BookingQuickGuide from "@/components/BookingQuickGuide";

export const dynamicParams = true;
export const revalidate = 300;
export function generateStaticParams() { return articles.map((article) => ({ slug: article.slug })); }

async function findArticle(slug: string) {
  return await getPublishedArticle(slug) ?? articles.find((item) => item.slug === slug) ?? null;
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const [article, settings] = await Promise.all([findArticle(slug), getSiteSettings()]);
  if (!article) return {};
  const seoTitle = ("seo_title" in article && article.seo_title) || article.title;
  const coverImage = "cover_image_path" in article && article.cover_image_path ? articleCoverUrl(article.cover_image_path) : undefined;
  return {
    title: seoTitle.includes(settings.brand.name) ? { absolute: seoTitle } : seoTitle,
    description: ("seo_description" in article && article.seo_description) || article.excerpt || "",
    alternates: { canonical: `/articles/${article.slug}` },
    ...await socialMetadata({
      url: `/articles/${article.slug}`,
      title: seoTitle,
      description: ("seo_description" in article && article.seo_description) || article.excerpt || "",
      image: coverImage,
      imageAlt: ("cover_image_alt" in article && article.cover_image_alt) || article.title,
      type: "article",
    }),
  };
}

export default async function ArticlePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [article, publishedArticles, settings] = await Promise.all([
    findArticle(slug),
    getPublishedArticles(),
    getSiteSettings(),
  ]);
  if (!article) notFound();
  const date = formatTaipeiArticleDate("published_at" in article && article.published_at ? article.published_at : "date" in article ? article.date : "");
  const chapters = "sections" in article
    ? article.sections.map(([title, text], index) => ({ title, blocks: [{ id: "article-section-" + (index + 1), heading: "", text }] }))
    : groupArticleParagraphs(article.slug, articleParagraphs(article.content));
  const readingLinks = chapters.flatMap(chapter => chapter.title ? [{ id: chapter.blocks[0].id, label: chapter.title }] : []);
  const categorySlug = "article_categories" in article ? article.article_categories?.slug : undefined;
  const coverImage = "cover_image_path" in article ? article.cover_image_path : null;
  const coverAlt = "cover_image_alt" in article ? article.cover_image_alt || article.title : article.title;
  const articleImages = "article_images" in article ? article.article_images ?? [] : [];
  const cards = [...publishedArticles, ...articles];
  const { contextual: contextualLinks, related: relatedArticles } = articleLinks(article, cards);
  const sources = articleSources(article.slug);
  const updated = "updated_at" in article ? formatTaipeiArticleDate(article.updated_at) : "";
  const categoryName = articleCategoryName(article as never);
  const articleUrl = absoluteUrl(`/articles/${article.slug}`);
  const imageData = coverImage ? imageStructuredData(articleCoverUrl(coverImage), coverAlt) : undefined;
  const breadcrumbItems = [
    { name: "首頁", path: "/" },
    { name: "全部文章", path: "/articles" },
    ...(categorySlug ? [{ name: categoryName, path: `/articles/category/${categorySlug}` }] : []),
    { name: article.title, path: `/articles/${article.slug}` },
  ];
  const articleStructuredData = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Article",
        "@id": `${articleUrl}#article`,
        headline: article.title,
        description: ("seo_description" in article && article.seo_description) || article.excerpt || undefined,
        articleSection: categoryName,
        datePublished: "published_at" in article ? article.published_at || undefined : article.date || undefined,
        dateModified: "updated_at" in article ? article.updated_at || article.published_at || undefined : article.date || undefined,
        mainEntityOfPage: { "@type": "WebPage", "@id": articleUrl },
        url: articleUrl,
        inLanguage: "zh-Hant",
        author: { "@id": `${siteUrl}/#organization` },
        publisher: { "@id": `${siteUrl}/#organization` },
        image: imageData,
      },
      breadcrumbStructuredData(breadcrumbItems),
    ],
  };

  return (<><SiteHeader /><main className="article-page">
      <JsonLd data={articleStructuredData} />
      <article className="article-shell">
        <div className="article-breadcrumbs"><Link href="/">首頁</Link><span>/</span><Link href="/articles">全部文章</Link>{categorySlug && <><span>/</span><Link href={`/articles/category/${categorySlug}`}>{categoryName}</Link></>}</div>
        <p className="eyebrow">{categoryName}</p>
        <h1>{article.title}</h1>
        <p className="article-date">發布日期：{date}{updated > date && date && <> · 更新日期：<time dateTime={updated}>{updated}</time></>}</p>
        <p className="article-lead">{article.excerpt}</p>
        <BookingQuickGuide slug={article.slug} />
        {readingLinks.length > 1 && <nav className="article-toc" aria-label="文章段落導覽"><details><summary>文章目錄（{readingLinks.length} 節）</summary><ol>{readingLinks.map(item => <li key={item.id}><a href={`#${item.id}`}>{item.label}</a></li>)}</ol></details></nav>}
        {coverImage && <figure className="article-cover"><Image unoptimized={isOptimizedCover(coverImage)} src={articleCoverUrl(coverImage)} alt={coverAlt} fill sizes="(max-width: 560px) calc(100vw - 50px), 740px" priority /></figure>}
        {chapters.map(chapter => <section className="article-chapter" id={chapter.blocks[0].id} key={chapter.blocks[0].id}>
          {chapter.title && <h2>{chapter.title}</h2>}
          {chapter.blocks.map((block, index) => <div className="article-paragraph" id={index ? block.id : undefined} key={block.id}>
            {block.heading && <h3>{block.heading}</h3>}
            {block.text && <p style={{ overflowWrap: "anywhere" }}>{articleTextParts(block.text, cards).map((part, i) =>
              typeof part === "string" ? part : <a key={i} href={part.href} rel="noreferrer" style={{ textDecoration: "underline", textUnderlineOffset: "0.2em" }}>{part.label}</a>
            )}</p>}
          </div>)}
        </section>)}
        {articleImages.length > 0 && <section className="article-body-gallery" aria-label="文章圖片">
          {articleImages.map((image, index) => <figure key={image.id || `${image.storage_path}-${index}`}>
            <Image src={mediaUrl(image.storage_path)} alt={image.alt_text || `${article.title}文章圖片 ${index + 1}`} fill sizes="(max-width: 560px) calc(100vw - 50px), 740px" />
          </figure>)}
        </section>}
        {sources.length > 0 && <section className="article-context-links" aria-labelledby="article-source-title">
          <h2 id="article-source-title">官方資料查詢</h2>
          <ul>{sources.map((item) => <li key={item.href}><a href={item.href} rel="noreferrer">{item.label}</a></li>)}</ul>
        </section>}
        {contextualLinks.length > 0 && <section className="article-context-links" aria-labelledby="article-context-links-title">
          <h2 id="article-context-links-title">相關指南</h2>
          <ul>{contextualLinks.map((item) => <li key={item.href}><Link href={item.href}>{item.label}</Link></li>)}</ul>
        </section>}
        <div className="article-notice">本文為一般安全與資訊說明，不構成法律意見；實際活動請遵守所在地法規。</div>
        <div className="article-line-contact">
          <p>想進一步了解相關資訊？歡迎透過 LINE 與我們聯絡。</p>
          <a className="button primary" href={settings.brand.line_url} target="_blank" rel="noopener noreferrer">LINE 點選聯絡</a>
        </div>
        <div className="article-browse-actions">{categorySlug && <Link className="button secondary" href={`/articles/category/${categorySlug}`}>瀏覽同類文章</Link>}<Link className="button primary" href="/articles">瀏覽全部文章</Link></div>
      </article>
      {relatedArticles.length > 0 && <section className="article-related">
        <div className="article-related-heading"><p className="eyebrow">MORE ARTICLES</p><h2>延伸閱讀</h2><p>繼續瀏覽其他實用文章與注意事項。</p></div>
        <div className="article-related-grid">
          {relatedArticles.map((item) => <Link href={`/articles/${item.slug}`} key={item.slug}>
            <span>{articleCategoryName(item as never)}</span>
            <h3>{item.title}</h3>
            <p>{item.excerpt || "點擊查看完整文章內容與相關說明。"}</p>
            <strong>閱讀文章 →</strong>
          </Link>)}
        </div>
      </section>}
    </main></>);
}

