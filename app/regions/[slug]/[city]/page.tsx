import type { Metadata } from "next";
import BrandMark from "@/components/BrandMark";
import Link from "next/link";
import { unstable_cache } from "next/cache";
import { notFound } from "next/navigation";
import AgeGate from "@/components/AgeGate";
import RegionNav from "@/components/RegionNav";
import MobileMenu from "@/components/MobileMenu";
import { getContentSettings, getPublishedCityCardPage, getSiteSettings, mediaUrl } from "@/lib/cms";
import { CITY_PAGE_SIZE, parseCityPage, cityPagePath } from "@/lib/city-pagination.mjs";
import { publicReadOnce } from "@/lib/public-read-scope.mjs";
import { publicRead } from "@/lib/public-read.mjs";
import { createPublicClient } from "@/lib/supabase/public";
import { withCityEditorial, cityEditorialSource, cityQuestion } from "@/lib/city-editorial.mjs";
import { socialMetadata } from "@/lib/seo-metadata";
import JsonLd from "@/components/JsonLd";
import { absoluteUrl, breadcrumbStructuredData, imageStructuredData } from "@/lib/structured-data";
import CityProfileGrid, { type CityProfileCard } from "@/components/CityProfileGrid";
import DetailHeaderActions from "@/components/DetailHeaderActions";

const withCity = (text: string, city: string) => text.replace(/\{city\}/g, city);
export const revalidate = 0;
export const dynamic = "force-dynamic";
// Cards are read live: withdrawn profiles must not survive in rendered HTML.
type CityPageProps = { params: Promise<{ slug: string; city: string }>; searchParams: Promise<{ page?: string | string[] }> };

export function generateStaticParams(): Array<{ slug: string; city: string }> {
  // Cities are managed in Supabase, not the template's neutral example data.
  // Resolve real published cities on demand; never revive neutral seed data.
  return [];
}

const getLocationCached = unstable_cache(async (regionSlug: string, citySlug: string) => {
  const supabase = createPublicClient();
  const loadRegion = () => supabase
      .from("regions")
      .select("id,slug,name,english_name,summary,image_path,cities(id,slug,name,page_title,summary,gallery_title,gallery_description,seo_title,seo_description,published)")
      .eq("slug", regionSlug)
      .eq("published", true)
      .maybeSingle();
  const result = await publicRead("city", loadRegion);
  const dbRegion = result.data;
  if (dbRegion) {
    const dbCity = (dbRegion.cities ?? []).find((item) => item.slug === citySlug && item.published) ?? null;
    return { region: { slug: dbRegion.slug, name: dbRegion.name, english: dbRegion.english_name ?? "TAIWAN", summary: dbRegion.summary ?? "", image: dbRegion.image_path ?? "/placeholders/hero.svg" }, city: dbCity && withCityEditorial(dbCity) };
  }
  // The database is the source of truth for public visibility. Falling back to
  // seed data here would make a hidden region accessible through its old URL.
  return { region: undefined, city: undefined };
}, ["public-location-v3-city-id"], { revalidate: 300, tags: ["regions"] });
const getLocation = (region: string, city: string) => publicReadOnce("profiles:city-location:" + JSON.stringify([region, city]), () => getLocationCached(region, city)) as ReturnType<typeof getLocationCached>;

export async function generateMetadata({ params, searchParams }: CityPageProps): Promise<Metadata> {
  const { slug, city: citySlug } = await params;
  const page = parseCityPage((await searchParams).page);
  if (page === null) return {};
  const location = await getLocation(slug, citySlug);
  if (!location.region || !location.city) return {};
  const title = (location.city.seo_title || `${location.city.name}成人形象介紹與預約諮詢`) + (page > 1 ? `｜第 ${page} 頁` : "");
  const description = (page > 1 ? `${location.city.name}形象清單第 ${page} 頁。` : "") +
    (location.city.seo_description || `${location.city.name}地區的成人形象展示與合法預約諮詢資訊。重視隱私、成年限定、清楚溝通與雙方同意。`);
  const url = cityPagePath(slug, citySlug, page);
  return {
    title, description,
    alternates: { canonical: url },
    ...await socialMetadata({
      url, title, description,
      image: location.region.image,
      imageAlt: `${location.city.name}地區形象照`,
    }),
  };
}

export default async function CityPage({ params, searchParams }: CityPageProps) {
  const { slug, city: citySlug } = await params;
  const page = parseCityPage((await searchParams).page);
  if (page === null) notFound();
  const { region, city } = await getLocation(slug, citySlug);
  if (!region || !city) notFound();
  const [profilePage, content, settings] = await Promise.all([getPublishedCityCardPage(city.id, page), getContentSettings(), getSiteSettings()]);
  if (page > 1 && (!profilePage.profiles.length || (page - 1) * CITY_PAGE_SIZE >= profilePage.total)) notFound();
  const profileTotal = profilePage.total;
  const source = cityEditorialSource(city);
  const question = page === 1 ? cityQuestion(city) : null;
  const profileCards: CityProfileCard[] = profilePage.profiles.map((profile) => {
    const name = profile.display_name;
    const image = mediaUrl(profile.card_image_path);
    return {
      id: profile.id,
      slug: profile.slug,
      name,
      image,
      imageAlt: `${name}合法形象展示照片`,
    };
  });
  const regionUrl = `/regions/${region.slug}`;
  const cityHome = cityPagePath(region.slug, city.slug, 1);
  const cityUrl = cityPagePath(region.slug, city.slug, page);
  const cityStructuredData = {
    "@context": "https://schema.org",
    "@graph": [
      breadcrumbStructuredData([
        { name: "首頁", path: "/" },
        { name: region.name, path: regionUrl },
        { name: city.name, path: cityHome },
        ...(page > 1 ? [{ name: `第 ${page} 頁`, path: cityUrl }] : []),
      ]),
      {
        "@type": "ItemList",
        "@id": `${absoluteUrl(cityUrl)}#profiles`,
        name: `${city.name}形象介紹`,
        numberOfItems: profileTotal,
        itemListElement: profileCards.map((profile, index) => {
          return {
            "@type": "ListItem",
            position: (page - 1) * CITY_PAGE_SIZE + index + 1,
            url: absoluteUrl(`/profiles/${profile.slug}`),
            name: profile.name,
            image: imageStructuredData(profile.image, `${profile.name}形象照片`),
          };
        }),
      },
    ],
  };

  return (
    <>
      <JsonLd data={cityStructuredData} />
      <AgeGate />
      <header className="detail-header">
        <MobileMenu />
        <Link className="brand" href="/"><BrandMark /><span>{settings.brand.name}</span></Link>
        <DetailHeaderActions backHref={regionUrl} backLabel={`返回${region.name}`} lineUrl={settings.brand.line_url} lineLabel={settings.navigation.line_cta} />
      </header>
      <RegionNav />
      <main className="city-page">
      <section className="profile-section section">
        <div className="section-heading">
          <div className="article-breadcrumbs"><Link href="/">首頁</Link><span>/</span><Link href={regionUrl}>{region.name}</Link><span>/</span>
            {page === 1 ? <strong>{city.name}</strong> : <><Link href={cityHome}>{city.name}</Link><span>/</span><strong>第 {page} 頁</strong></>}
          </div>
          <h1>{city.page_title || `${city.name}地區精選資訊`}{page > 1 && <span className="city-page-heading">第 {page} 頁</span>}</h1>
          <p>{city.gallery_description || `瀏覽${city.name}地區的成人形象介紹與公開資訊；實際內容與可安排情況，請透過正式聯絡方式確認。`}</p>
        </div>
        <div className="city-gallery-heading"><h2>{city.gallery_title || `${city.name}${content.labels.city_gallery_heading_suffix}`}</h2></div>
        <CityProfileGrid profiles={profileCards} total={profileTotal} page={page} regionSlug={slug} citySlug={citySlug} />
      </section>

      {page === 1 && <section className="city-seo section">
        <div><h2>{city.name}{content.labels.city_info_heading_suffix}</h2></div>
        <div><p>{city.summary || `${city.name}地區提供成人形象介紹與合法預約諮詢資訊，所有互動皆以成年人、自願、尊重隱私為前提。`}</p>
          {question && <div className="city-question">
            <h3>{question.title}</h3>
            <p>{question.answer}</p>
            <small>問答更新：<time dateTime={question.date}>{question.date}</time></small>
          </div>}
          {source && <p>交通資料：<a href={source.href} target="_blank" rel="noopener noreferrer">{source.label} ↗</a></p>}
          <p>{withCity(content.labels.city_info_notice, city.name)}</p></div>
      </section>}

      <section className="contact section">
        <p className="eyebrow">CONTACT</p><h2>詢問{city.name}地區資訊</h2>
        {page > 1 && <p>{withCity(content.labels.city_info_notice, city.name)}</p>}
        <p>請透過 LINE 說明地區與方便聯絡的時間；是否能安排及合法內容，均以實際回覆為準。</p>
        <a className="button primary" href={settings.brand.line_url} target="_blank" rel="noopener noreferrer">加入 LINE 諮詢</a>
      </section>
      </main>
    </>
  );
}


