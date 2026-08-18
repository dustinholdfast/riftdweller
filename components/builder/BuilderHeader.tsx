"use client";

import { useEffect, useState } from "react";
import { Database, Download, RefreshCw } from "lucide-react";
import { DeckSwitcher } from "@/components/builder/DeckSwitcher";
import { ExportModal } from "@/components/builder/ExportModal";
import { SiteNav } from "@/components/SiteNav";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import type { CardCacheMeta } from "@/lib/cardPool";
import { useDeckStore } from "@/store/deckStore";

export function BuilderHeader({
  cacheMeta,
  refreshing,
  progress,
  poolSize,
  refreshFailed = false,
  onRefresh,
}: {
  cacheMeta: CardCacheMeta | null;
  refreshing: boolean;
  progress: { n: number; total: number } | null;
  poolSize: number;
  refreshFailed?: boolean;
  onRefresh: () => void;
}) {
  const name = useDeckStore((s) => s.deck.name);
  const renameDeck = useDeckStore((s) => s.renameDeck);
  const [exportOpen, setExportOpen] = useState(false);

  return (
    <header className="border-b bg-background/95 backdrop-blur">
      <div className="mx-auto flex w-full max-w-[1600px] flex-wrap items-center gap-2 px-4 py-2">
        <SiteNav />
        <Separator orientation="vertical" className="hidden h-5 sm:block" />
        <Input
          value={name}
          onChange={(e) => renameDeck(e.target.value)}
          aria-label="Deck name"
          placeholder="Untitled Deck"
          className="h-8 max-w-56"
        />
        <DeckSwitcher />
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setExportOpen(true)}
          >
            <Download />
            Export
          </Button>
          <PoolStatus
            meta={cacheMeta}
            refreshing={refreshing}
            progress={progress}
            poolSize={poolSize}
            refreshFailed={refreshFailed}
            onRefresh={onRefresh}
          />
        </div>
      </div>
      <ExportModal open={exportOpen} onOpenChange={setExportOpen} />
    </header>
  );
}

function PoolStatus({
  meta,
  refreshing,
  progress,
  poolSize,
  refreshFailed,
  onRefresh,
}: {
  meta: CardCacheMeta | null;
  refreshing: boolean;
  progress: { n: number; total: number } | null;
  poolSize: number;
  refreshFailed: boolean;
  onRefresh: () => void;
}) {
  const online = useOnline();
  const offline = !online || refreshFailed;
  const expanded = refreshing || offline || Boolean(meta?.stale);
  const count = meta?.totalCount ?? poolSize;
  const age = meta ? formatCacheAge(meta.fetchedAt) : null;
  const label = cacheChipLabel({
    meta,
    refreshing,
    progress,
    poolSize,
    offline,
  });
  const ariaLabel = age
    ? `Card pool, ${count} cards, cached ${age}`
    : `Card pool, ${count} cards`;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size={expanded ? "sm" : "icon-sm"}
          aria-label={expanded ? undefined : ariaLabel}
          aria-live="polite"
        >
          {refreshing ? (
            <RefreshCw className="animate-spin" />
          ) : (
            <Database />
          )}
          {expanded ? label : null}
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-48">
        <DropdownMenuLabel>
          {age ? `Cached ${age}` : "No cache yet"}
        </DropdownMenuLabel>
        <DropdownMenuItem disabled>
          {count} {count === 1 ? "card" : "cards"}
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onRefresh} disabled={refreshing}>
          <RefreshCw className={refreshing ? "animate-spin" : undefined} />
          Refresh
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export function cacheChipLabel({
  meta,
  refreshing,
  progress,
  poolSize,
  offline,
}: {
  meta: CardCacheMeta | null;
  refreshing: boolean;
  progress: { n: number; total: number } | null;
  poolSize: number;
  offline: boolean;
}): string {
  if (refreshing && progress) return `Fetching ${progress.n}/${progress.total}`;
  if (refreshing) return "Fetching…";
  if (offline && meta) {
    return `Offline · cached ${formatCacheAge(meta.fetchedAt)}`;
  }
  if (offline) return `Offline · ${poolSize} cards`;
  if (meta) return `Pool ${meta.totalCount} · cached ${formatCacheAge(meta.fetchedAt)}`;
  return `${poolSize} cards`;
}

export function formatCacheAge(iso: string): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return "unknown";
  const sec = Math.max(0, Math.round((Date.now() - t) / 1000));
  if (sec < 60) return "just now";
  const min = Math.round(sec / 60);
  if (min < 60) return `${min}m ago`;
  const hr = Math.round(min / 60);
  if (hr < 48) return `${hr}h ago`;
  return `${Math.round(hr / 24)}d ago`;
}

function useOnline(): boolean {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const sync = () => setOnline(navigator.onLine);
    sync();
    window.addEventListener("online", sync);
    window.addEventListener("offline", sync);
    return () => {
      window.removeEventListener("online", sync);
      window.removeEventListener("offline", sync);
    };
  }, []);
  return online;
}
