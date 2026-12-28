"use client";

import Link from "next/link";
import { useSyncExternalStore } from "react";
import { cityReturnPath } from "@/lib/city-page-path.mjs";

function subscribe(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  window.addEventListener("popstate", onChange);
  return () => {
    window.removeEventListener("hashchange", onChange);
    window.removeEventListener("popstate", onChange);
  };
}

function cityPath() {
  return cityReturnPath(window.location.hash);
}

export default function ProfileBackLink({ className }: { className?: string }) {
  const city = useSyncExternalStore(subscribe, cityPath, () => null);
  return <Link className={className} href={city ?? "/#gallery"} prefetch={false}>
    {city ? "返回城市列表" : "返回首頁相簿"}
  </Link>;
}
