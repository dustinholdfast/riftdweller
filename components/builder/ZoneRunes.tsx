"use client";

import { Hexagon } from "lucide-react";
import { toast } from "sonner";
import { DeckRow } from "@/components/builder/DeckRow";
import { domainColor, primaryDomain } from "@/lib/domain";
import { useDeckStore } from "@/store/deckStore";
import { RUNE_DECK_SIZE } from "@/types/deck";
import type { DeckEntry } from "@/types/deck";

export function ZoneRunes() {
  const runes = useDeckStore((s) => s.deck.runes);
  const setRuneQuantity = useDeckStore((s) => s.setRuneQuantity);
  const total = runes.reduce((n, e) => n + e.quantity, 0);

  function increment(entry: DeckEntry) {
    if (total >= RUNE_DECK_SIZE) {
      toast.error("Rune Deck is full (12).");
      return;
    }
    setRuneQuantity(entry.card.name, entry.quantity + 1);
  }

  return (
    <section className="rounded-xl border border-border bg-card p-3">
      <header className="mb-2 flex items-center gap-1.5">
        <Hexagon className="size-3.5 text-muted-foreground" />
        <h3 className="text-sm font-medium">Runes</h3>
        <span className="ml-auto text-xs tabular-nums text-muted-foreground">
          {total} / {RUNE_DECK_SIZE}
        </span>
      </header>
      {runes.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          Add Runes from the browser.
        </p>
      ) : (
        <>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {runes.map((entry) => {
              const domain = primaryDomain(entry.card);
              return (
                <span
                  key={entry.card.id}
                  className="rounded-full px-2 py-0.5 text-[11px] font-medium text-white"
                  style={{ backgroundColor: domainColor(domain) }}
                >
                  {entry.quantity}× {domain}
                </span>
              );
            })}
          </div>
          <ul className="flex flex-col gap-1.5">
            {runes.map((entry) => (
              <li key={entry.card.id}>
                <DeckRow
                  card={entry.card}
                  quantity={entry.quantity}
                  onIncrement={() => increment(entry)}
                  onDecrement={() =>
                    setRuneQuantity(entry.card.name, entry.quantity - 1)
                  }
                  onRemove={() => setRuneQuantity(entry.card.name, 0)}
                />
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
