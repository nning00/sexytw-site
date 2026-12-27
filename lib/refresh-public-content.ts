export async function refreshPublicContent(tags: string[], indexNowPaths: string[] = []) {
  const response = await fetch("/api/admin/revalidate", {
    method: "POST",
    redirect: "error",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ tags, indexNowPaths }),
  });

  const body = response.ok && !response.redirected ? await response.json().catch(() => null) : null;
  if (!body || typeof body !== "object" || !("revalidated" in body) || body.revalidated !== true) {
    throw new Error("網站快取更新失敗，請重新整理後再試一次。");
  }
}
