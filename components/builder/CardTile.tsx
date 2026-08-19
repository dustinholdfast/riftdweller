"use client";

/* eslint-disable @next/next/no-img-element */

import { memo, useEffect, useRef } from "react";
import { Crown, Heart, Minus, Plus, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { normalizeCardName } from "@/lib/card";
import { domainColor, primaryDomain } from "@/lib/domain";
import { cn } from "@/lib/utils";
import { useCollectionStore } from "@/store/collectionStore";
import { useWishlistStore } from "@/store/wishlistStore";
import type { Card } from "@/types/card";

const LONG_PRESS_MS = 450;

export const CardTile = memo(function CardTile({
  card,
  onAdd,
  onPreview,
  onSetChampion,
  onSelect,
  selected = false,
  ownedQty: ownedQtyProp,
  ownedMode,
  showStepper = false,
  onIncrement,
  onDecrement,
}: {
  card: Card;
  onAdd?: (card: Card, shift: boolean) => void;
  onPreview: (card: Card) => void;
  onSetChampion?: (card: Card) => void;
  onSelect?: (card: Card) => void;
  selected?: boolean;
  ownedQty?: number;
  ownedMode?: "name" | "id";
  showStepper?: boolean;
  onIncrement?: (shift: boolean) => void;
  onDecrement?: () => void;
}) {
  const timer = useRef<number | null>(null);
  const didLongPress = useRef(false);
  const src = card.image_thumb?.medium ?? card.image;
  const domain = primaryDomain(card);
  const storeQty = useCollectionStore((s) => {
    if (ownedQtyProp != null) return ownedQtyProp;
    if (ownedMode === "id") return s.index.byId.get(card.id) ?? 0;
    if (ownedMode === "name") {
      return s.isTracking ? s.ownedByName(card.name) : undefined;
    }
    return undefined;
  });
  const increment = useCollectionStore((s) => s.increment);
  const decrement = useCollectionStore((s) => s.decrement);
  const ownedQty = ownedQtyProp ?? storeQty;
  const wantQty = useWishlistStore((s) => {
    if (!s.isTracking) return undefined;
    return s.index.byName.get(normalizeCardName(card.name)) ?? 0;
  });
  const printingWanted = useWishlistStore(
    (s) => s.index.byId.get(card.id) ?? 0,
  );
  const incrementWant = useWishlistStore((s) => s.increment);
  const bump =
    onIncrement ??
    (showStepper ? (shift: boolean) => increment(card.id, shift ? 3 : 1) : undefined);
  const drop =
    onDecrement ?? (showStepper ? () => decrement(card.id) : undefined);

  function clearTimer() {
    if (timer.current != null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
  }

  useEffect(() => {
    return () => {
      if (timer.current != null) {
        window.clearTimeout(timer.current);
        timer.current = null;
      }
    };
  }, []);

  const setCaption = `${card.set_id} #${card.collector_number}${
    card.variant ? ` ${card.variant}` : ""
  }`;
  const addable = onAdd != null;
  const selectable = onSelect != null;
  const interactive = addable || selectable;
  const pointerHandlers = {
    onPointerDown: () => {
      didLongPress.current = false;
      clearTimer();
      timer.current = window.setTimeout(() => {
        didLongPress.current = true;
        onPreview(card);
      }, LONG_PRESS_MS);
    },
    onPointerUp: clearTimer,
    onPointerLeave: clearTimer,
    onPointerCancel: clearTimer,
  };

  return (
    <article
      className={cn(
        "group relative overflow-hidden rounded-lg border bg-card text-left shadow-sm",
        selected && "ring-2 ring-ring",
      )}
      data-selected={selected ? "true" : undefined}
      title={`${card.name} · ${setCaption}`}
    >
      <div
        role={interactive ? "button" : undefined}
        tabIndex={interactive ? 0 : undefined}
        aria-label={
          addable
            ? `Add ${card.name}`
            : selectable
              ? `Select ${card.name}`
              : undefined
        }
        aria-pressed={selectable ? selected : undefined}
        className={
          interactive
            ? "cursor-pointer outline-none transition hover:ring-2 hover:ring-ring focus-visible:ring-2 focus-visible:ring-ring"
            : undefined
        }
        onFocus={selectable ? () => onSelect(card) : undefined}
        onClick={
          interactive
            ? (e) => {
                if (didLongPress.current) {
                  didLongPress.current = false;
                  return;
                }
                if (addable) onAdd(card, e.shiftKey);
                else onSelect?.(card);
              }
            : undefined
        }
        onKeyDown={
          interactive
            ? (e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  if (addable) onAdd(card, e.shiftKey);
                  else onSelect?.(card);
                }
              }
            : undefined
        }
        {...pointerHandlers}
      >
        <div className="relative aspect-[5/7] bg-muted">
          {src ? (
            <img
              src={src}
              alt=""
              loading="lazy"
              className="size-full object-cover"
            />
          ) : (
            <div className="flex size-full flex-col items-center justify-center gap-1 p-2 text-center">
              <div className="flex items-center justify-center gap-1">
                <span className="text-sm font-medium">{card.name}</span>
                {ownedQty != null && ownedQty > 0 && !showStepper ? (
                  <Badge
                    variant="secondary"
                    className="shrink-0"
                    title={`Own ${ownedQty}`}
                  >
                    {ownedQty}
                  </Badge>
                ) : null}
                {wantQty != null && wantQty > 0 ? (
                  <Badge
                    variant="outline"
                    className="shrink-0"
                    title={`Want ${wantQty}`}
                  >
                    W {wantQty}
                  </Badge>
                ) : null}
              </div>
              <span className="text-xs text-muted-foreground">
                {card.type ?? "Unknown"}
              </span>
              {showStepper ? (
                <span className="text-[10px] text-muted-foreground">
                  {setCaption}
                </span>
              ) : null}
              <span
                className="rounded-full px-2 py-0.5 text-[10px] font-medium text-white"
                style={{ backgroundColor: domainColor(domain) }}
              >
                {domain}
              </span>
            </div>
          )}
          {card.is_banned ? (
            <span className="absolute top-1 left-1 rounded bg-destructive px-1.5 py-0.5 text-[10px] font-semibold uppercase text-white">
              Banned
            </span>
          ) : null}
          {card.stats?.energy != null ? (
            <Badge className="absolute top-1 right-1" variant="secondary">
              {card.stats.energy}
            </Badge>
          ) : null}
          {src ? (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end gap-1 bg-gradient-to-t from-black/80 to-transparent px-1.5 pb-1.5 pt-8">
              <div className="min-w-0 flex-1">
                <div className="truncate text-[11px] font-medium text-white">
                  {card.name}
                </div>
                {showStepper ? (
                  <div className="truncate text-[10px] text-white/80">
                    {setCaption}
                  </div>
                ) : null}
              </div>
              {ownedQty != null && ownedQty > 0 && !showStepper ? (
                <Badge
                  variant="secondary"
                  className="shrink-0"
                  title={`Own ${ownedQty}`}
                >
                  {ownedQty}
                </Badge>
              ) : null}
              {wantQty != null && wantQty > 0 ? (
                <Badge
                  variant="outline"
                  className="shrink-0 border-white/70 bg-black/40 text-white"
                  title={`Want ${wantQty}`}
                >
                  W {wantQty}
                </Badge>
              ) : null}
            </div>
          ) : null}
        </div>
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-0 aspect-[5/7]">
        {card.type === "Unit" && onSetChampion ? (
          <Button
            type="button"
            size="icon-xs"
            variant="secondary"
            title="Set as Chosen Champion"
            className="pointer-events-none absolute top-8 left-1 z-10 opacity-0 transition group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100 [@media(hover:none)]:pointer-events-auto [@media(hover:none)]:opacity-100"
            onClick={() => onSetChampion(card)}
            aria-label={`Set ${card.name} as Chosen Champion`}
          >
            <Crown />
          </Button>
        ) : null}
        <Button
          type="button"
          size="icon-xs"
          variant="secondary"
          title={printingWanted > 0 ? "Wanted" : "Want this printing"}
          aria-pressed={printingWanted > 0}
          className={`pointer-events-none absolute left-1 z-10 opacity-0 transition group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100 [@media(hover:none)]:pointer-events-auto [@media(hover:none)]:opacity-100 ${
            card.type === "Unit" && onSetChampion ? "top-16" : "top-8"
          }`}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            incrementWant(card.id, e.shiftKey ? 3 : 1);
          }}
          aria-label={`Want ${card.name}`}
        >
          <Heart className={printingWanted > 0 ? "fill-current" : undefined} />
        </Button>
        <Button
          type="button"
          size="icon-xs"
          variant="secondary"
          title="Preview"
          className="pointer-events-auto absolute top-8 right-1 z-10 opacity-0 transition group-focus-within:opacity-100 group-hover:opacity-100"
          onClick={() => onPreview(card)}
          aria-label={`Preview ${card.name}`}
        >
          <Search />
        </Button>
      </div>
      {showStepper || bump || drop ? (
        <div className="flex items-center justify-center gap-1 border-t px-2 py-1.5">
          <Button
            type="button"
            size="icon-xs"
            variant="outline"
            onClick={drop}
            disabled={!drop}
            aria-label={`Decrease owned ${card.name}`}
          >
            <Minus />
          </Button>
          <span className="min-w-6 text-center text-sm tabular-nums">
            {ownedQty ?? 0}
          </span>
          <Button
            type="button"
            size="icon-xs"
            variant="outline"
            onClick={(e) => bump?.(e.shiftKey)}
            disabled={!bump}
            aria-label={`Increase owned ${card.name}`}
          >
            <Plus />
          </Button>
        </div>
      ) : null}
    </article>
  );
});
