"use client";

import { useLayoutEffect, useRef } from "react";
import { useVirtualizer } from "@tanstack/react-virtual";
import { CardTile } from "@/components/builder/CardTile";
import { useGridColumns } from "@/hooks/useGridColumns";
import { cn } from "@/lib/utils";
import type { Card } from "@/types/card";

export const ROW_ESTIMATE_ART = 292;
export const ROW_ESTIMATE_STEPPER = 336;
/** 2-col tiles are wider; slight over-estimate so unmeasured rows do not overlap. */
export const ROW_ESTIMATE_ART_2COL = 440;
export const ROW_ESTIMATE_STEPPER_2COL = 484;
/** 3-col sm full-bleed can exceed the 4-col base. */
export const ROW_ESTIMATE_ART_3COL = 356;
export const ROW_ESTIMATE_STEPPER_3COL = 400;
const OVERSCAN = 5;

export function estimateRowSize(showStepper: boolean, columns: number): number {
  if (columns <= 2) {
    return showStepper ? ROW_ESTIMATE_STEPPER_2COL : ROW_ESTIMATE_ART_2COL;
  }
  if (columns === 3) {
    return showStepper ? ROW_ESTIMATE_STEPPER_3COL : ROW_ESTIMATE_ART_3COL;
  }
  return showStepper ? ROW_ESTIMATE_STEPPER : ROW_ESTIMATE_ART;
}

export function CardGrid({
  cards,
  onAdd,
  onPreview,
  onSetChampion,
  onSelect,
  selectedId,
  ownedMode,
  showStepper = false,
  className,
  reserveBottom,
}: {
  cards: Card[];
  onAdd?: (card: Card, shift: boolean) => void;
  onPreview: (card: Card) => void;
  onSetChampion?: (card: Card) => void;
  onSelect?: (card: Card) => void;
  selectedId?: string;
  ownedMode?: "name" | "id";
  showStepper?: boolean;
  className?: string;
  reserveBottom?: string;
}) {
  const columns = useGridColumns();
  const scrollRef = useRef<HTMLDivElement>(null);
  const rowCount = cards.length === 0 ? 0 : Math.ceil(cards.length / columns);

  const virtualizer = useVirtualizer({
    count: rowCount,
    getScrollElement: () => scrollRef.current,
    estimateSize: () => estimateRowSize(showStepper, columns),
    overscan: OVERSCAN,
  });

  useLayoutEffect(() => {
    virtualizer.measure();
  }, [columns, cards.length, showStepper, virtualizer]);

  if (cards.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">
        No cards match these filters.
      </p>
    );
  }

  return (
    <div
      ref={scrollRef}
      className={cn(
        "min-h-[24rem] max-h-[calc(100dvh-var(--builder-chrome,8rem)-10rem)] overflow-y-auto",
        className,
      )}
    >
      <div
        className="relative w-full"
        style={{ height: virtualizer.getTotalSize() }}
      >
        {virtualizer.getVirtualItems().map((row) => {
          const start = row.index * columns;
          const slice = cards.slice(start, start + columns);
          return (
            <div
              key={row.key}
              data-index={row.index}
              ref={virtualizer.measureElement}
              className="absolute top-0 left-0 w-full pb-2 sm:pb-3"
              style={{ transform: `translateY(${row.start}px)` }}
            >
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                {slice.map((card) => (
                  <CardTile
                    key={card.id}
                    card={card}
                    onAdd={onAdd}
                    onPreview={onPreview}
                    onSetChampion={onSetChampion}
                    onSelect={onSelect}
                    selected={selectedId === card.id}
                    ownedMode={ownedMode}
                    showStepper={showStepper}
                  />
                ))}
              </div>
            </div>
          );
        })}
      </div>
      {reserveBottom ? (
        <div
          aria-hidden
          data-reserve-bottom
          className="shrink-0"
          style={{ height: reserveBottom }}
        />
      ) : null}
    </div>
  );
}
