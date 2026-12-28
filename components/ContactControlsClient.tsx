"use client";

import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { watchScrollThreshold } from "@/lib/after-paint.mjs";

export default function ContactControlsClient({ lineUrl, brandName }: { lineUrl: string; brandName: string }) {
  const pathname = usePathname();
  const [showFloating, setShowFloating] = useState(false);
  useEffect(() => {
    if (pathname.startsWith("/admin")) return;
    const contact = document.querySelector("#contact");
    let contactVisible = false;
    let pastThreshold = false;
    const update = () => setShowFloating(pastThreshold && !contactVisible);
    const observer = contact ? new IntersectionObserver(([entry]) => {
      contactVisible = entry.isIntersecting;
      update();
    }, { threshold: 0.12 }) : null;
    if (contact && observer) observer.observe(contact);
    const stop = watchScrollThreshold(window, 220, past => {
      pastThreshold = past;
      update();
    });
    return () => {
      observer?.disconnect();
      stop();
    };
  }, [pathname]);
  if (pathname.startsWith("/admin")) return null;
  return <>
    <a className={`floating-line${showFloating ? " is-visible" : ""}`} href={lineUrl} target="_blank" rel="noopener noreferrer" aria-label={`透過 LINE 聯絡${brandName}`}><span>LINE</span><strong>點我加 LINE</strong></a>
  </>;
}
