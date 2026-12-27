// Only enrich the importer's generated text, never free-form editorial copy.
const templateEnd = "。查看公開照片、基本資料、服務地區與聯絡前注意事項；實際安排請以正式聯絡及安全確認為準。";

export function profileSummary(profile) {
  const original = profile.seo_description?.trim() || "";
  const code = profile.seo_title?.match(/｜編號(\d{1,20})$/)?.[1];
  if (!code || !original.endsWith(templateEnd) || !original.includes("資訊｜" + profile.display_name)) {
    return { description: original, caption: "" };
  }
  const photos = new Set([profile.card_image_path, ...(profile.profile_images ?? []).map(item => item.storage_path)].filter(Boolean));
  const caption = [`編號${code}`, photos.size ? `公開照片 ${photos.size} 張` : ""].filter(Boolean).join(" · ");
  const lead = original.slice(0, -templateEnd.length);
  return {
    description: `${lead}。${caption}。同名資料請以頁面編號和相簿辨認，地區及其他細節請以實際回覆為準。`,
    caption,
  };
}
