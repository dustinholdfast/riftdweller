"use client";

import { useMediaQuery } from "@/hooks/useMediaQuery";

/** Matches CardGrid Tailwind breakpoints: 2 / sm:3 / md:2 / lg:3 / xl:4 */
export function useGridColumns(): number {
  const xl = useMediaQuery("(min-width: 1280px)");
  const lg = useMediaQuery("(min-width: 1024px)");
  const md = useMediaQuery("(min-width: 768px)");
  const sm = useMediaQuery("(min-width: 640px)");
  if (xl) return 4;
  if (lg) return 3;
  if (md) return 2;
  if (sm) return 3;
  return 2;
}
