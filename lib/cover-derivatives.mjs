// Immutable article uploads only. No user-controlled path is fetched at build time.
export const covers = new Map([
  ["e71c31bd-a2b0-4ff3-8970-9e11092da1b9", "409299aaf645ed11831e5b224f3d4e526445fcc0f912318eae169fbef7c8c7c9"],
  ["2d07e6af-f597-49ad-ae19-523e03151b9d", "6606a55a017bdc5c7410dbdb18bc71bd3aeb7b6f9fdc415541d5801313493046"],
  ["47fdf3df-02ed-4167-a86a-d4fa88975d1b", "93b503315a29377c853781bc902edca07f2ec72b9d66a2da13f6fc9e93179938"],
  ["5e4fa834-8cfa-484a-bcf1-d4b4a86b553c", "a04853bc3ca6112433848132b0cd20e43783f96169720b16826f476253c53f20"],
]);

export function coverPath(id) {
  return "sexytw/articles/covers/" + id + ".png";
}

// Retired covers must not be served from the deployed bundle. Recheck RLS on
// every request; when in doubt do not expose the derivative or the original.
export async function currentCover(filename, isPublic, derivatives) {
  const id = filename.endsWith(".webp") ? filename.slice(0, -5) : "";
  const headers = { "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" };
  const missing = () => new Response(null, { status: 404, headers });
  if (!covers.has(id)) return missing();
  const path = coverPath(id);
  try {
    if (!(await isPublic(path))) return missing();
    const webp = derivatives[id];
    if (!webp) {
      // Offline builds still display the original when it remains public.
      const location = "https://lsxrpubpbnshlqnnddgu.supabase.co/storage/v1/object/public/site-media/" + path;
      return new Response(null, { status: 302, headers: { ...headers, Location: location } });
    }
    const bytes = Uint8Array.from(atob(webp), c => c.charCodeAt(0));
    return new Response(bytes, { headers: { ...headers, "Content-Type": "image/webp" } });
  } catch {
    return new Response(null, { status: 503, headers: { ...headers, "Retry-After": "60" } });
  }
}
