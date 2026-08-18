"use client";

import { DeckNotes } from "@/components/builder/DeckNotes";
import { DeckStats } from "@/components/builder/DeckStats";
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
        "flex h-fit flex-col gap-3 md:sticky md:top-[var(--builder-chrome,7.5rem)] md:max-h-[calc(100dvh-var(--builder-chrome,7.5rem))] md:overflow-y-auto",
        className,
      )}
    >
      <ZoneLegend />
      <ZoneChampion />
      <ZoneMain />
      <ZoneRunes />
      <ZoneBattlefields />
      <DeckNotes />
      <DeckStats />
    </aside>
  );
}
