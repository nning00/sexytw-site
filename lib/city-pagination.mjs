import { publicRead } from "./public-read.mjs";
import { CITY_PAGE_SIZE, parseCityPage } from "./city-page-path.mjs";

export * from "./city-page-path.mjs";

export const cityCardFields = "profiles!inner(id,slug,display_name,card_image_path,sort_order,created_at)";

/** Caller resolves a published location first. Public RLS still applies.
 * One live read, no persistent cache: withdrawals disappear next request.
 */
export async function queryCityProfilePage(client, cityId, page) {
  if (parseCityPage(String(page)) === null) throw new Error("Invalid city page");
  const offset = (page - 1) * CITY_PAGE_SIZE;
  const { data, error, count } = await publicRead("city-page", () => client.from("profile_cities")
    .select(cityCardFields, { count: "exact" })
    .eq("city_id", cityId).eq("profiles.status", "published")
    .is("profiles.source_missing_at", null)
    // Sort parent assignments using the to-one relation, not just embedded rows.
    .order("profiles(sort_order)", { ascending: true })
    .order("profiles(created_at)", { ascending: false })
    .order("profile_id", { ascending: true })
    .range(offset, offset + CITY_PAGE_SIZE - 1));
  if (error?.code === "PGRST103") return { profiles: [], total: 0 };
  return { profiles: data.map(row => row.profiles), total: count };
}
