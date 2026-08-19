"use client";

import { DeckNotes } from "@/components/builder/DeckNotes";
import { DeckStats } from "@/components/builder/DeckStats";
import { TypeaheadAdd } from "@/components/builder/TypeaheadAdd";
import { ZoneBattlefields } from "@/components/builder/ZoneBattlefields";
import { ZoneChampion } from "@/components/builder/ZoneChampion";
import { ZoneLegend } from "@/components/builder/ZoneLegend";
import { ZoneMain } from "@/components/builder/ZoneMain";
import { ZoneRunes } from "@/components/builder/ZoneRunes";
import type { BrowserCommand } from "@/lib/browserCommand";
import { cn } from "@/lib/utils";
import type { Card } from "@/types/card";

export function DeckPanel({
  className,
  cards,
  onAdd,
  onEmptyCommand,
}: {
  className?: string;
  cards: Card[];
  onAdd: (card: Card, shift: boolean) => void;
  onEmptyCommand?: (cmd: BrowserCommand) => void;
}) {
  return (
    <aside
      className={cn(
        "flex h-fit flex-col gap-3 lg:sticky lg:top-[var(--builder-chrome,7.5rem)] lg:max-h-[calc(100dvh-var(--builder-chrome,7.5rem))] lg:overflow-y-auto",
        className,
      )}
    >
      <TypeaheadAdd cards={cards} onAdd={onAdd} />
      <ZoneLegend
        onEmptyCommand={
          onEmptyCommand ? () => onEmptyCommand({ types: ["Legend"] }) : undefined
        }
      />
      <ZoneChampion
        onEmptyCommand={
          onEmptyCommand ? () => onEmptyCommand({ types: ["Unit"] }) : undefined
        }
      />
      <ZoneMain
        onEmptyCommand={
          onEmptyCommand
            ? () => onEmptyCommand({ types: ["Unit", "Spell", "Gear"] })
            : undefined
        }
      />
      <ZoneRunes
        onEmptyCommand={
          onEmptyCommand ? () => onEmptyCommand({ types: ["Rune"] }) : undefined
        }
      />
      <ZoneBattlefields
        onEmptyCommand={
          onEmptyCommand
            ? () => onEmptyCommand({ types: ["Battlefield"] })
            : undefined
        }
      />
      <DeckNotes />
      <DeckStats />
    </aside>
  );
}
