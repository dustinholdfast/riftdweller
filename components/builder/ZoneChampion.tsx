"use client";

import { Crown } from "lucide-react";
import { DeckRow } from "@/components/builder/DeckRow";
import { ZoneEmpty } from "@/components/builder/ZoneEmpty";
import { matchChosenChampion } from "@/lib/card";
import { useCollectionStore } from "@/store/collectionStore";
import { useDeckStore } from "@/store/deckStore";

export function ZoneChampion({
  onEmptyCommand,
}: {
  onEmptyCommand?: () => void;
} = {}) {
  const legend = useDeckStore((s) => s.deck.legend);
  const champion = useDeckStore((s) => s.deck.chosenChampion);
  const setChosenChampion = useDeckStore((s) => s.setChosenChampion);
  const isTracking = useCollectionStore((s) => s.isTracking);
  const generation = useCollectionStore((s) => s.generation);
  const ownedByName = useCollectionStore((s) => s.ownedByName);
  void generation;
  const pairing = matchChosenChampion(legend, champion);

  return (
    <section className="rounded-xl border border-violet-500/55 bg-violet-500/5 p-3">
      <header className="mb-2 flex items-center gap-1.5">
        <Crown className="size-3.5 text-violet-400" />
        <h3 className="text-sm font-medium">Chosen Champion</h3>
        <span className="ml-auto text-xs tabular-nums text-muted-foreground">
          {champion ? "1 / 1" : "0 / 1"}
        </span>
      </header>
      {champion ? (
        <DeckRow
          card={champion}
          ownedCount={isTracking ? ownedByName(champion.name) : undefined}
          onRemove={() => setChosenChampion(null)}
        />
      ) : (
        <ZoneEmpty
          label="No Chosen Champion"
          hint="Crown a Unit, or browse Units."
          accentClass="border-violet-500/40 text-violet-400"
          onActivate={() => onEmptyCommand?.()}
        />
      )}
      {champion && pairing === "unknown" ? (
        <p className="mt-2 text-xs text-muted-foreground">
          Can&apos;t verify this pairing — card data has no champion tag.
        </p>
      ) : null}
    </section>
  );
}
