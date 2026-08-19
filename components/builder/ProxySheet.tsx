"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { useDeckStore } from "@/store/deckStore";
import type { Card } from "@/types/card";
import type { Deck } from "@/types/deck";

/** Legend ×1, Champion ×1, each main/rune qty, each battlefield ×1. */
export function flattenProxyPrintings(deck: Deck): Card[] {
  const cards: Card[] = [];
  if (deck.legend) cards.push(deck.legend);
  if (deck.chosenChampion) cards.push(deck.chosenChampion);
  for (const { card, quantity } of deck.main) {
    for (let i = 0; i < quantity; i++) cards.push(card);
  }
  for (const { card, quantity } of deck.runes) {
    for (let i = 0; i < quantity; i++) cards.push(card);
  }
  for (const card of deck.battlefields) cards.push(card);
  return cards;
}

export function ProxySheet() {
  const deck = useDeckStore((s) => s.deck);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    document.documentElement.classList.add("proxy-print");
    return () => {
      document.documentElement.classList.remove("proxy-print");
    };
  }, []);

  if (!mounted) return null;

  const printings = flattenProxyPrintings(deck);

  return createPortal(
    <div id="proxy-sheet" className="hidden print:block" aria-hidden="true">
      {printings.map((card, i) => (
        <div key={`${card.id}-${i}`} className="proxy-cell">
          {card.image ? (
            <img
              src={card.image}
              alt={card.name}
              loading="eager"
              className="h-full w-full object-contain"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center p-2 text-center text-sm">
              {card.name}
            </div>
          )}
        </div>
      ))}
    </div>,
    document.body,
  );
}
