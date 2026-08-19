"use client";

import { useState } from "react";
import { DeckNotes } from "@/components/builder/DeckNotes";
import { DeckRowCompactContext } from "@/components/builder/DeckRow";
import { DeckStats } from "@/components/builder/DeckStats";
import { TypeaheadAdd } from "@/components/builder/TypeaheadAdd";
import { ZoneBattlefields } from "@/components/builder/ZoneBattlefields";
import { ZoneChampion } from "@/components/builder/ZoneChampion";
import { ZoneLegend } from "@/components/builder/ZoneLegend";
import { ZoneMain } from "@/components/builder/ZoneMain";
import { ZoneRunes } from "@/components/builder/ZoneRunes";
import { Button } from "@/components/ui/button";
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
  const [view, setView] = useState<"cards" | "list">("cards");

  return (
    <aside
      className={cn(
        "flex h-fit flex-col gap-3 lg:sticky lg:top-[var(--builder-chrome,7.5rem)] lg:max-h-[calc(100dvh-var(--builder-chrome,7.5rem))] lg:overflow-y-auto",
        className,
      )}
    >
      <TypeaheadAdd cards={cards} onAdd={onAdd} />
      <header>
        <div
          role="group"
          aria-label="Deck view"
          className="inline-flex w-fit items-center rounded-lg bg-muted p-[3px]"
        >
          <Button
            type="button"
            size="xs"
            variant={view === "cards" ? "secondary" : "ghost"}
            aria-pressed={view === "cards"}
            onClick={() => setView("cards")}
          >
            Cards
          </Button>
          <Button
            type="button"
            size="xs"
            variant={view === "list" ? "secondary" : "ghost"}
            aria-pressed={view === "list"}
            onClick={() => setView("list")}
          >
            List
          </Button>
        </div>
      </header>
      <DeckRowCompactContext.Provider value={view === "list"}>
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
      </DeckRowCompactContext.Provider>
      <DeckNotes />
      <DeckStats />
    </aside>
  );
}
