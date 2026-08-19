"use client";

/* eslint-disable @next/next/no-img-element */

import { createContext, useContext, type KeyboardEvent } from "react";
import { Crown, Minus, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { domainColor, primaryDomain } from "@/lib/domain";
import { cn } from "@/lib/utils";
import type { Card } from "@/types/card";

export const DeckRowCompactContext = createContext(false);

export function DeckRow({
  card,
  quantity,
  onIncrement,
  onDecrement,
  onRemove,
  onSetQuantity,
  onCrown,
  landscape = false,
  crowned = false,
  ownedCount,
  compact: compactProp,
}: {
  card: Card;
  quantity?: number;
  onIncrement?: () => void;
  onDecrement?: () => void;
  onRemove?: () => void;
  onSetQuantity?: (qty: number) => void;
  onCrown?: () => void;
  landscape?: boolean;
  crowned?: boolean;
  ownedCount?: number;
  compact?: boolean;
}) {
  const compactFromCtx = useContext(DeckRowCompactContext);
  const compact = compactProp ?? compactFromCtx;
  const src = card.image_thumb?.small ?? card.image_thumb?.medium ?? card.image;
  const domain = primaryDomain(card);
  const showQty = quantity != null && (onIncrement != null || onDecrement != null);

  function handleKeyDown(e: KeyboardEvent<HTMLDivElement>) {
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    switch (e.key) {
      case "+":
      case "=":
        if (!onIncrement) return;
        e.preventDefault();
        onIncrement();
        break;
      case "-":
        if (!onDecrement) return;
        e.preventDefault();
        onDecrement();
        break;
      case "1":
      case "2":
      case "3":
        if (quantity == null || !onSetQuantity) return;
        e.preventDefault();
        onSetQuantity(Number(e.key));
        break;
      case "Backspace":
        if (onDecrement) {
          e.preventDefault();
          onDecrement();
        } else if (onRemove) {
          e.preventDefault();
          onRemove();
        }
        break;
      case "c":
      case "C":
        if (!onRemove) return;
        e.preventDefault();
        onRemove();
        break;
      default:
        break;
    }
  }

  return (
    <div
      role="group"
      tabIndex={0}
      aria-label={
        ownedCount != null && quantity != null
          ? `${card.name}, ${ownedCount} owned, ${quantity} in deck`
          : quantity != null
            ? `${card.name}, ${quantity}`
            : card.name
      }
      onKeyDown={handleKeyDown}
      className="flex items-center gap-2 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
    >
      {compact ? null : (
        <div
          className={cn(
            "shrink-0 overflow-hidden rounded bg-muted",
            landscape ? "aspect-[16/9] w-16" : "aspect-[5/7] w-9",
          )}
        >
          {src ? (
            <img src={src} alt="" className="size-full object-cover" />
          ) : (
            <div
              className="flex size-full items-center justify-center"
              style={{ backgroundColor: domainColor(domain) }}
            />
          )}
        </div>
      )}
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm leading-tight font-medium">
          {card.name}
        </div>
        <div className="truncate text-xs text-muted-foreground">
          {card.type ?? "—"}
          {card.stats?.energy != null ? ` · ${card.stats.energy}` : ""}
        </div>
      </div>
      {ownedCount != null && !showQty ? (
        <span
          className={cn(
            "min-w-[2.5rem] text-center text-sm tabular-nums",
            ownedCount < 1 && "text-amber-500",
          )}
        >
          {ownedCount}/1
        </span>
      ) : null}
      {showQty ? (
        <div className="flex items-center gap-0.5">
          <Button
            type="button"
            size="icon-xs"
            variant="outline"
            onClick={onDecrement}
            disabled={!onDecrement}
            aria-label={`Decrease ${card.name}`}
          >
            <Minus />
          </Button>
          <span
            className={cn(
              "min-w-[2.5rem] text-center text-sm tabular-nums",
              ownedCount != null &&
                quantity != null &&
                ownedCount < quantity &&
                "text-amber-500",
            )}
          >
            {ownedCount != null && quantity != null
              ? `${ownedCount}/${quantity}`
              : quantity}
          </span>
          <Button
            type="button"
            size="icon-xs"
            variant="outline"
            onClick={onIncrement}
            disabled={!onIncrement}
            aria-label={`Increase ${card.name}`}
          >
            <Plus />
          </Button>
        </div>
      ) : null}
      {onCrown ? (
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              size="icon-xs"
              variant={crowned ? "secondary" : "ghost"}
              onClick={onCrown}
              aria-label={`Set ${card.name} as Chosen Champion`}
              aria-pressed={crowned}
            >
              <Crown />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Set as Chosen Champion</TooltipContent>
        </Tooltip>
      ) : null}
      {onRemove ? (
        <Button
          type="button"
          size="icon-xs"
          variant="ghost"
          onClick={onRemove}
          aria-label={`Remove ${card.name}`}
        >
          <X />
        </Button>
      ) : null}
    </div>
  );
}
