"use client";

import { CardTile } from "@/components/builder/CardTile";
import type { Card } from "@/types/card";

export function CardGrid({
  cards,
  onAdd,
  onPreview,
  onSetChampion,
}: {
  cards: Card[];
  onAdd: (card: Card, shift: boolean) => void;
  onPreview: (card: Card) => void;
  onSetChampion: (card: Card) => void;
}) {
  if (cards.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">
        No cards match these filters.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {cards.map((card) => (
        <CardTile
          key={card.id}
          card={card}
          onAdd={onAdd}
          onPreview={onPreview}
          onSetChampion={onSetChampion}
        />
      ))}
    </div>
  );
}
