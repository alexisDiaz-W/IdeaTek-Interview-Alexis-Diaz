"use client";

import { useRouter } from "next/navigation";

type FollowEvent = CustomEvent<{ href?: string; external?: boolean }>;

/** Lets Cloudscape links/buttons with `href` navigate client-side through the Next router. */
export function useFollow(): (event: FollowEvent) => void {
  const router = useRouter();
  return (event) => {
    const { href, external } = event.detail;
    if (!href || external) return;
    event.preventDefault();
    router.push(href);
  };
}
