"use client";

/* eslint-disable @next/next/no-img-element */

import { useEffect, useRef } from "react";
import { Crown, Search } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { domainColor, primaryDomain } from "@/lib/domain";
import type { Card } from "@/types/card";

const LONG_PRESS_MS = 450;

export function CardTile({
  card,
  onAdd,
  onPreview,
  onSetChampion,
}: {
  card: Card;
  onAdd: (card: Card, shift: boolean) => void;
  onPreview: (card: Card) => void;
  onSetChampion: (card: Card) => void;
}) {
  const timer = useRef<number | null>(null);
  const didLongPress = useRef(false);
  const src = card.image_thumb?.medium ?? card.image;
  const domain = primaryDomain(card);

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

  return (
    <article className="group relative overflow-hidden rounded-lg border bg-card text-left shadow-sm">
      <div
        role="button"
        tabIndex={0}
        aria-label={`Add ${card.name}`}
        className="cursor-pointer outline-none transition hover:ring-2 hover:ring-ring focus-visible:ring-2 focus-visible:ring-ring"
        onClick={(e) => {
          if (didLongPress.current) {
            didLongPress.current = false;
            return;
          }
          onAdd(card, e.shiftKey);
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            onAdd(card, e.shiftKey);
          }
        }}
        onPointerDown={() => {
          didLongPress.current = false;
          clearTimer();
          timer.current = window.setTimeout(() => {
            didLongPress.current = true;
            onPreview(card);
          }, LONG_PRESS_MS);
        }}
        onPointerUp={clearTimer}
        onPointerLeave={clearTimer}
        onPointerCancel={clearTimer}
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
              <span className="text-sm font-medium">{card.name}</span>
              <span className="text-xs text-muted-foreground">
                {card.type ?? "Unknown"}
              </span>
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
        </div>
        <div className="flex items-start gap-1.5 p-2">
          <span
            className="mt-1 size-2 shrink-0 rounded-full"
            style={{ backgroundColor: domainColor(domain) }}
            title={domain}
          />
          <div className="min-w-0">
            <div className="truncate text-sm leading-tight font-medium">
              {card.name}
            </div>
            <div className="truncate text-xs text-muted-foreground">
              {card.type ?? "—"} · {card.set_id}
            </div>
          </div>
        </div>
      </div>
      <div className="pointer-events-none absolute inset-x-0 top-0 aspect-[5/7]">
        {card.type === "Unit" ? (
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type="button"
                size="icon-xs"
                variant="secondary"
                className="pointer-events-none absolute bottom-1 left-1 z-10 opacity-0 transition group-focus-within:pointer-events-auto group-focus-within:opacity-100 group-hover:pointer-events-auto group-hover:opacity-100 [@media(hover:none)]:pointer-events-auto [@media(hover:none)]:opacity-100"
                onClick={() => onSetChampion(card)}
                aria-label={`Set ${card.name} as Chosen Champion`}
              >
                <Crown />
              </Button>
            </TooltipTrigger>
            <TooltipContent>Set as Chosen Champion</TooltipContent>
          </Tooltip>
        ) : null}
        <Tooltip>
          <TooltipTrigger asChild>
            <Button
              type="button"
              size="icon-xs"
              variant="secondary"
              className="pointer-events-auto absolute right-1 bottom-1 z-10 opacity-0 transition group-focus-within:opacity-100 group-hover:opacity-100"
              onClick={() => onPreview(card)}
              aria-label={`Preview ${card.name}`}
            >
              <Search />
            </Button>
          </TooltipTrigger>
          <TooltipContent>Preview</TooltipContent>
        </Tooltip>
      </div>
    </article>
  );
}
