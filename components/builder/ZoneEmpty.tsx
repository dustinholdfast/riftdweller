"use client";

import { cn } from "@/lib/utils";

export function ZoneEmpty({
  label,
  hint,
  accentClass,
  landscape,
  onActivate,
}: {
  label: string;
  hint: string;
  accentClass: string;
  landscape?: boolean;
  onActivate: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onActivate}
      className={cn(
        "flex w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed p-3 text-center",
        landscape ? "aspect-[16/9]" : "aspect-[5/7] max-h-36",
        accentClass,
      )}
    >
      <span className="text-xs font-medium">{label}</span>
      <span className="text-[11px] text-muted-foreground">{hint}</span>
    </button>
  );
}
