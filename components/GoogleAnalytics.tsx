"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect } from "react";
import { publicPagePath, trackLineClick, trackPage } from "@/lib/google-analytics.mjs";
import { scheduleAnalytics } from "@/lib/analytics-loader.mjs";

export default function GoogleAnalytics({ measurementId }: { measurementId: string }) {
  if (!measurementId) return null;
  return <Suspense fallback={null}><PageAnalytics measurementId={measurementId} /></Suspense>;
}

function PageAnalytics({ measurementId }: { measurementId: string }) {
  const path = publicPagePath(usePathname(), useSearchParams());

  useEffect(() => {
    trackPage(window, measurementId, path);
    if (!path) return;
    const cancelLoad = scheduleAnalytics(window, measurementId);
    const onClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target.closest<HTMLAnchorElement>("a[href]") : null;
      if (target) trackLineClick(window, measurementId, target);
    };
    document.addEventListener("click", onClick);
    return () => {
      cancelLoad?.();
      document.removeEventListener("click", onClick);
    };
  }, [measurementId, path]);

  return null;
}
