"use client";

/* eslint-disable @next/next/no-img-element */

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

export function DeckRow({
  card,
  quantity,
  onIncrement,
  onDecrement,
  onRemove,
  onCrown,
  landscape = false,
  crowned = false,
}: {
  card: Card;
  quantity?: number;
  onIncrement?: () => void;
  onDecrement?: () => void;
  onRemove?: () => void;
  onCrown?: () => void;
  landscape?: boolean;
  crowned?: boolean;
}) {
  const src = card.image_thumb?.small ?? card.image_thumb?.medium ?? card.image;
  const domain = primaryDomain(card);
  const showQty = quantity != null && (onIncrement != null || onDecrement != null);

  return (
    <div className="flex items-center gap-2">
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
      <div className="min-w-0 flex-1">
        <div className="truncate text-sm leading-tight font-medium">
          {card.name}
        </div>
        <div className="truncate text-xs text-muted-foreground">
          {card.type ?? "—"}
          {card.stats?.energy != null ? ` · ${card.stats.energy}` : ""}
        </div>
      </div>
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
          <span className="w-5 text-center text-sm tabular-nums">
            {quantity}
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
