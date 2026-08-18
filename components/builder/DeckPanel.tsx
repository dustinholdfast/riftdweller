"use client";

import { DeckNotes } from "@/components/builder/DeckNotes";
import { ZoneBattlefields } from "@/components/builder/ZoneBattlefields";
import { ZoneChampion } from "@/components/builder/ZoneChampion";
import { ZoneLegend } from "@/components/builder/ZoneLegend";
import { ZoneMain } from "@/components/builder/ZoneMain";
import { ZoneRunes } from "@/components/builder/ZoneRunes";
import { cn } from "@/lib/utils";

export function DeckPanel({ className }: { className?: string }) {
  return (
    <aside
      className={cn(
        "flex h-fit flex-col gap-3 md:sticky md:top-16 md:max-h-[calc(100dvh-4.5rem)] md:overflow-y-auto",
        className,
      )}
    >
      <ZoneLegend />
      <ZoneChampion />
      <ZoneMain />
      <ZoneRunes />
      <ZoneBattlefields />
      <DeckNotes />
    </aside>
  );
}
