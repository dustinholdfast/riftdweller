"use client";

import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { useDeckStore } from "@/store/deckStore";

export function DeckNotes() {
  const notes = useDeckStore((s) => s.deck.notes ?? "");
  const setNotes = useDeckStore((s) => s.setNotes);

  return (
    <section className="flex flex-col gap-1.5">
      <Label htmlFor="deck-notes" className="text-sm">
        Notes
      </Label>
      <textarea
        id="deck-notes"
        value={notes}
        onChange={(e) => setNotes(e.target.value)}
        placeholder="Sideboard thoughts, matchup notes…"
        rows={3}
        className={cn(
          "min-h-20 w-full min-w-0 resize-y rounded-lg border border-input bg-transparent px-2.5 py-2 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm dark:bg-input/30",
        )}
      />
    </section>
  );
}
