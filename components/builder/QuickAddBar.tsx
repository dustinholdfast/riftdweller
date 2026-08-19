"use client";

import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { Card } from "@/types/card";

/** Viewport clearance for the fixed bar — toasts and last-row scroll use this. */
export const QUICK_ADD_BAR_OFFSET = "5.5rem";

export function QuickAddBar({
  card,
  onAdd,
}: {
  card: Card | null;
  onAdd: (card: Card, shift: boolean) => void;
}) {
  return (
    <div
      role="region"
      aria-label="Quick add"
      className="fixed inset-x-0 bottom-0 z-30 flex items-center gap-3 border-t bg-background/95 px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_24px_rgba(0,0,0,0.25)] backdrop-blur supports-[backdrop-filter]:bg-background/85 md:hidden"
    >
      <p className="min-w-0 flex-1 truncate text-sm font-medium">
        {card ? card.name : "Select a card"}
      </p>
      <Button
        type="button"
        size="lg"
        className="h-12 min-w-24 px-6 text-base"
        disabled={!card}
        onClick={(e) => {
          if (!card) return;
          onAdd(card, e.shiftKey);
        }}
        aria-label={card ? `Add ${card.name}` : "Add card"}
      >
        <Plus />
        Add
      </Button>
    </div>
  );
}
