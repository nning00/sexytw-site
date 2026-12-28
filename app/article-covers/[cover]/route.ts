import derivatives from "virtual:sexytw-covers";
import { currentCover } from "@/lib/cover-derivatives.mjs";
import { createPublicClient } from "@/lib/supabase/public";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ cover: string }> }) {
  const { cover } = await params;
  return currentCover(cover, async (path: string) => {
    const { data, error } = await createPublicClient({ noStore: true })
      .from("articles").select("id").eq("status", "published")
      .eq("cover_image_path", path).limit(1).abortSignal(AbortSignal.timeout(5000));
    if (error) throw Error("Cover visibility unavailable");
    return data?.length === 1;
  }, derivatives);
}
