"use client";

import { Map } from "lucide-react";
import { DeckRow } from "@/components/builder/DeckRow";
import { ZoneEmpty } from "@/components/builder/ZoneEmpty";
import { useCollectionStore } from "@/store/collectionStore";
import { useDeckStore } from "@/store/deckStore";
import { BATTLEFIELD_MAX } from "@/types/deck";

export function ZoneBattlefields({
  onEmptyCommand,
}: {
  onEmptyCommand?: () => void;
} = {}) {
  const battlefields = useDeckStore((s) => s.deck.battlefields);
  const removeBattlefield = useDeckStore((s) => s.removeBattlefield);
  const isTracking = useCollectionStore((s) => s.isTracking);
  const generation = useCollectionStore((s) => s.generation);
  const ownedByName = useCollectionStore((s) => s.ownedByName);
  void generation;

  return (
    <section className="rounded-xl border border-teal-500/55 bg-teal-500/5 p-3">
      <header className="mb-2 flex items-center gap-1.5">
        <Map className="size-3.5 text-teal-400" />
        <h3 className="text-sm font-medium">Battlefields</h3>
        <span className="ml-auto text-xs tabular-nums text-muted-foreground">
          {battlefields.length} / {BATTLEFIELD_MAX}
        </span>
      </header>
      {battlefields.length === 0 ? (
        <ZoneEmpty
          label="No Battlefields"
          hint="Add up to 3 (3 typical)."
          accentClass="border-teal-500/40 text-teal-400"
          landscape
          onActivate={() => onEmptyCommand?.()}
        />
      ) : (
        <ul className="flex flex-col gap-1.5">
          {battlefields.map((card) => (
            <li key={card.id}>
              <DeckRow
                card={card}
                landscape
                ownedCount={isTracking ? ownedByName(card.name) : undefined}
                onRemove={() => removeBattlefield(card.id)}
              />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
