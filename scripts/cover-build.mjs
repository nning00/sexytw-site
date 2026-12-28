import { createRequire } from "node:module";
import { createHash } from "node:crypto";
import { covers, coverPath } from "../lib/cover-derivatives.mjs";

// Virtual server module, never a public asset or a binary in Git history.
export async function prepareCovers() {
  const result = {};
  const require = createRequire(import.meta.url);
  const sharp = createRequire(require.resolve("next/package.json"))("sharp");
  for (const [id, expected] of covers) {
    try {
      const source = "https://lsxrpubpbnshlqnnddgu.supabase.co/storage/v1/object/public/site-media/" + coverPath(id);
      const res = await fetch(source, { redirect: "error", signal: AbortSignal.timeout(12000) });
      if (!res.ok || Number(res.headers.get("content-length")) > 3000000) continue;
      const data = new Uint8Array(await res.arrayBuffer());
      if (createHash("sha256").update(data).digest("hex") !== expected) continue;
      const bytes = await sharp(data).resize({ width: 1200, withoutEnlargement: true }).webp({ quality: 82 }).toBuffer();
      result[id] = bytes.toString("base64");
    } catch {
      console.warn("Cover optimization unavailable; retaining original for published article.");
    }
  }
  console.log("Optimized article covers: " + Object.keys(result).length + "/" + covers.size);
  return result;
}
