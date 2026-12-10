"use client";

import { useSearchParams } from "next/navigation";

/**
 * "Back" that returns to where the user came from. A link adds ?back=/registry/tasks?tab=…, and the page it
 * opens sends its Back button there instead of its usual parent. Only /registry/… paths are accepted.
 */
export function withBack(href: string, back: string) {
  const [path, query = ""] = href.split("?");
  const params = new URLSearchParams(query);
  params.set("back", back);
  return `${path}?${params.toString()}`;
}

const labelFor = (back: string) => (back.startsWith("/registry/tasks") ? "My tasks" : undefined);

export function useBack(fallbackHref: string, fallbackLabel: string) {
  const back = useSearchParams().get("back");
  const valid = back && back.startsWith("/registry/") ? back : null;
  return {
    href: valid ?? fallbackHref,
    label: (valid && labelFor(valid)) || fallbackLabel,
    /** Carries the back target on to the next page (e.g. version page → edit page). */
    keep: (href: string) => (valid ? withBack(href, valid) : href),
  };
}
