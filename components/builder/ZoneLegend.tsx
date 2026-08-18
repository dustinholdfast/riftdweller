"use client";

import { Sparkles } from "lucide-react";
import { DeckRow } from "@/components/builder/DeckRow";
import { ZoneEmpty } from "@/components/builder/ZoneEmpty";
import { useCollectionStore } from "@/store/collectionStore";
import { useDeckStore } from "@/store/deckStore";

export function ZoneLegend({
  onEmptyCommand,
}: {
  onEmptyCommand?: () => void;
} = {}) {
  const legend = useDeckStore((s) => s.deck.legend);
  const setLegend = useDeckStore((s) => s.setLegend);
  const isTracking = useCollectionStore((s) => s.isTracking);
  const generation = useCollectionStore((s) => s.generation);
  const ownedByName = useCollectionStore((s) => s.ownedByName);
  void generation;

  return (
    <section className="rounded-xl border border-amber-500/55 bg-amber-500/5 p-3">
      <header className="mb-2 flex items-center gap-1.5">
        <Sparkles className="size-3.5 text-amber-400" />
        <h3 className="text-sm font-medium">Legend</h3>
        <span className="ml-auto text-xs tabular-nums text-muted-foreground">
          {legend ? "1 / 1" : "0 / 1"}
        </span>
      </header>
      {legend ? (
        <DeckRow
          card={legend}
          ownedCount={isTracking ? ownedByName(legend.name) : undefined}
          onRemove={() => setLegend(null)}
        />
      ) : (
        <ZoneEmpty
          label="No Legend"
          hint="Add a Legend from the browser."
          accentClass="border-amber-500/40 text-amber-400"
          onActivate={() => onEmptyCommand?.()}
        />
      )}
    </section>
  );
}
