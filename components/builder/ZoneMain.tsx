"use client";

import { useMemo } from "react";
import { Swords } from "lucide-react";
import { toast } from "sonner";
import { DeckRow } from "@/components/builder/DeckRow";
import { ZoneEmpty } from "@/components/builder/ZoneEmpty";
import { mainNameCounts, normalizeCardName } from "@/lib/card";
import { mainProgressLabel, mainSlotsRemaining } from "@/lib/deck";
import { useCollectionStore } from "@/store/collectionStore";
import { useDeckStore } from "@/store/deckStore";
import { MAX_COPIES_BY_NAME } from "@/types/deck";
import type { DeckEntry } from "@/types/deck";

const TYPE_ORDER: Record<string, number> = { Unit: 0, Spell: 1, Gear: 2 };

export function ZoneMain({
  onEmptyCommand,
}: {
  onEmptyCommand?: () => void;
} = {}) {
  const deck = useDeckStore((s) => s.deck);
  const setMainQuantity = useDeckStore((s) => s.setMainQuantity);
  const setChosenChampion = useDeckStore((s) => s.setChosenChampion);
  const isTracking = useCollectionStore((s) => s.isTracking);
  const generation = useCollectionStore((s) => s.generation);
  const ownedByName = useCollectionStore((s) => s.ownedByName);
  void generation;

  const rows = useMemo(() => sortMain(deck.main), [deck.main]);
  const champKey = deck.chosenChampion
    ? normalizeCardName(deck.chosenChampion.name)
    : null;

  function setQuantity(entry: DeckEntry, qty: number) {
    if (qty === entry.quantity) return;
    if (qty < 1) {
      setMainQuantity(entry.card.name, 0);
      return;
    }
    const nameQty =
      mainNameCounts(deck).get(normalizeCardName(entry.card.name)) ?? 0;
    const others = nameQty - entry.quantity;
    if (others + qty > MAX_COPIES_BY_NAME) {
      toast.error(`At most ${MAX_COPIES_BY_NAME} copies of ${entry.card.name}.`);
      return;
    }
    const delta = qty - entry.quantity;
    if (delta > 0 && mainSlotsRemaining(deck) < delta) {
      toast.error("Main Deck is full (40).");
      return;
    }
    setMainQuantity(entry.card.name, qty);
  }

  return (
    <section className="rounded-xl border border-slate-500/45 bg-slate-500/5 p-3">
      <header className="mb-2 flex items-center gap-1.5">
        <Swords className="size-3.5 text-slate-300" />
        <h3 className="text-sm font-medium">Main</h3>
        <span className="ml-auto text-xs tabular-nums text-muted-foreground">
          {mainProgressLabel(deck)}
        </span>
      </header>
      {rows.length === 0 ? (
        <ZoneEmpty
          label="Main is empty"
          hint="Click a Unit, Spell, or Gear."
          accentClass="border-slate-500/40 text-slate-300"
          onActivate={() => onEmptyCommand?.()}
        />
      ) : (
        <ul className="flex flex-col gap-1.5">
          {rows.map((entry) => {
            const key = normalizeCardName(entry.card.name);
            return (
              <li key={entry.card.id}>
                <DeckRow
                  card={entry.card}
                  quantity={entry.quantity}
                  crowned={champKey === key}
                  onIncrement={() => setQuantity(entry, entry.quantity + 1)}
                  onDecrement={() =>
                    setMainQuantity(entry.card.name, entry.quantity - 1)
                  }
                  onSetQuantity={(qty) => setQuantity(entry, qty)}
                  onRemove={() => setMainQuantity(entry.card.name, 0)}
                  ownedCount={
                    isTracking ? ownedByName(entry.card.name) : undefined
                  }
                  onCrown={
                    entry.card.type === "Unit"
                      ? () => setChosenChampion(entry.card)
                      : undefined
                  }
                />
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

function sortMain(entries: DeckEntry[]): DeckEntry[] {
  return [...entries].sort((a, b) => {
    const ta = TYPE_ORDER[a.card.type ?? ""] ?? 9;
    const tb = TYPE_ORDER[b.card.type ?? ""] ?? 9;
    if (ta !== tb) return ta - tb;
    return a.card.name.localeCompare(b.card.name);
  });
}
