import { NextRequest, NextResponse } from "next/server";
import { getPublishedProfilePageForCity, mediaUrl, profileCardPath } from "@/lib/cms";

export const dynamic = "force-dynamic";
export const revalidate = 0;
const SLUG_PATTERN = /^[a-z0-9-]+$/;

export async function GET(request: NextRequest) {
  const region = request.nextUrl.searchParams.get("region")?.trim() ?? "";
  const city = request.nextUrl.searchParams.get("city")?.trim() ?? "";
  const offset = Number.parseInt(request.nextUrl.searchParams.get("offset") ?? "0", 10);
  const limit = Number.parseInt(request.nextUrl.searchParams.get("limit") ?? "24", 10);
  if (!SLUG_PATTERN.test(region) || !SLUG_PATTERN.test(city) || !Number.isFinite(offset) || !Number.isFinite(limit)) {
    return NextResponse.json({ error: "invalid-request" }, { status: 400 });
  }

  let page;
  try {
    page = await getPublishedProfilePageForCity(region, city, offset, limit);
  } catch {
    return NextResponse.json({ error: "temporarily-unavailable" }, {
      status: 503,
      headers: { "Cache-Control": "private, no-store, max-age=0", "Retry-After": "60" },
    });
  }
  const profiles = page.profiles.map((profile) => ({
    id: profile.id,
    slug: profile.slug,
    name: profile.display_name,
    image: mediaUrl(profileCardPath(profile)),
    imageAlt: `${profile.display_name}合法形象展示照片`,
  }));

  return NextResponse.json(
    { profiles, total: page.total },
    { headers: { "Cache-Control": "private, no-store, max-age=0" } },
  );
}
