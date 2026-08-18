"use client";

import { useCallback, useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { CardBrowser } from "@/components/builder/CardBrowser";
import { CardPreview } from "@/components/builder/CardPreview";
import { EmptyState } from "@/components/builder/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { useCardPool } from "@/hooks/useCardPool";
import {
  countDrifted,
  getCachedMeta,
  indexCards,
  isStale,
  loadCardPool,
  peekCardPool,
  setBlocking,
  setPool,
  setReady,
  setRefreshing,
  type CardCacheMeta,
} from "@/lib/cardPool";
import { mainProgressLabel } from "@/lib/deck";
import { useDeckStore } from "@/store/deckStore";
import type { Card } from "@/types/card";
import type { Deck } from "@/types/deck";

export function BuilderShell() {
  const { cards, ready, refreshing, blocking } = useCardPool();
  const deck = useDeckStore((s) => s.deck);
  const addCard = useDeckStore((s) => s.addCard);

  const [fatal, setFatal] = useState<unknown>(null);
  const [progress, setProgress] = useState<{ n: number; total: number } | null>(
    null,
  );
  const [cacheMeta, setCacheMeta] = useState<CardCacheMeta | null>(null);
  const [preview, setPreview] = useState<Card | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const cached = await peekCardPool();
      if (cancelled) return;
      if (cached) {
        setPool(cached.cards);
        useDeckStore.getState().hydrateFromStorage(indexCards(cached.cards));
        setReady(true);
        setCacheMeta(getCachedMeta(cached));
        const stale = isStale(cached) || (await countDrifted(cached.totalCount));
        if (!cancelled && stale) {
          setRefreshing(true);
          try {
            // allowBackground skips the cache early-return and crawls (SWR).
            const fresh = await loadCardPool({
              force: false,
              allowBackground: true,
              onProgress: (n, total) => {
                if (!cancelled) setProgress({ n, total });
              },
            });
            if (cancelled) return;
            setPool(fresh);
            useDeckStore.getState().rehydrate(indexCards(fresh));
            const rec = await peekCardPool();
            if (rec) setCacheMeta(getCachedMeta(rec));
          } finally {
            if (!cancelled) {
              setRefreshing(false);
              setProgress(null);
            }
          }
        }
      } else {
        setBlocking(true);
        try {
          const fresh = await loadCardPool({
            force: true,
            onProgress: (n, total) => {
              if (!cancelled) setProgress({ n, total });
            },
          });
          if (cancelled) return;
          setPool(fresh);
          useDeckStore.getState().hydrateFromStorage(indexCards(fresh));
          setReady(true);
          const rec = await peekCardPool();
          if (rec) setCacheMeta(getCachedMeta(rec));
        } catch (e) {
          setFatal(e);
        } finally {
          setBlocking(false);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const handleRetry = useCallback(async () => {
    setFatal(null);
    setBlocking(true);
    try {
      const fresh = await loadCardPool({
        force: true,
        onProgress: (n, total) => setProgress({ n, total }),
      });
      setPool(fresh);
      useDeckStore.getState().hydrateFromStorage(indexCards(fresh));
      setReady(true);
      const rec = await peekCardPool();
      if (rec) setCacheMeta(getCachedMeta(rec));
    } catch (e) {
      setFatal(e);
    } finally {
      setBlocking(false);
      setProgress(null);
    }
  }, []);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const fresh = await loadCardPool({
        force: true,
        onProgress: (n, total) => setProgress({ n, total }),
      });
      setPool(fresh);
      useDeckStore.getState().rehydrate(indexCards(fresh));
      const rec = await peekCardPool();
      if (rec) setCacheMeta(getCachedMeta(rec));
    } catch (e) {
      const message = e instanceof Error ? e.message : "Refresh failed";
      toast.error(message);
    } finally {
      setRefreshing(false);
      setProgress(null);
    }
  }, []);

  const handleAdd = useCallback(
    (card: Card, shift = false) => {
      const times = shift ? 3 : 1;
      let added = 0;
      let reason: string | undefined;
      for (let i = 0; i < times; i++) {
        const result = addCard(card);
        if (!result.ok) {
          reason = result.reason;
          break;
        }
        added += 1;
      }
      if (reason && added === 0) {
        toast.error(reason);
      } else if (reason) {
        toast.message(reason);
      }
    },
    [addCard],
  );

  if (!ready) {
    return (
      <EmptyState
        error={fatal}
        blocking={blocking}
        progress={progress}
        onRetry={() => {
          void handleRetry();
        }}
      />
    );
  }

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-20 border-b bg-background/95 backdrop-blur">
        <div className="mx-auto flex w-full max-w-[1600px] flex-wrap items-center gap-2 px-4 py-2">
          <h1 className="text-lg font-semibold tracking-tight">Riftdweller</h1>
          <Separator orientation="vertical" className="hidden h-5 sm:block" />
          <p className="text-sm text-muted-foreground">
            {deck.name} · {deckCardCount(deck)} cards added
          </p>
          <div className="ml-auto flex flex-wrap items-center gap-2">
            <CacheChip
              meta={cacheMeta}
              refreshing={refreshing}
              progress={progress}
              poolSize={cards.length}
            />
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => {
                void handleRefresh();
              }}
              disabled={refreshing}
            >
              <RefreshCw className={refreshing ? "animate-spin" : undefined} />
              Refresh
            </Button>
          </div>
        </div>
      </header>
      <main className="mx-auto grid w-full max-w-[1600px] flex-1 gap-4 p-4 md:grid-cols-[5fr_5fr] lg:grid-cols-[7fr_5fr]">
        <CardBrowser
          cards={cards}
          onAdd={handleAdd}
          onPreview={setPreview}
        />
        <DeckSummary deck={deck} />
      </main>
      <CardPreview
        card={preview}
        onOpenChange={(open) => {
          if (!open) setPreview(null);
        }}
        onAdd={(card) => handleAdd(card, false)}
      />
    </div>
  );
}

function CacheChip({
  meta,
  refreshing,
  progress,
  poolSize,
}: {
  meta: CardCacheMeta | null;
  refreshing: boolean;
  progress: { n: number; total: number } | null;
  poolSize: number;
}) {
  let label = `${poolSize} cards`;
  if (refreshing && progress) {
    label = `Refreshing ${progress.n}/${progress.total}`;
  } else if (refreshing) {
    label = "Refreshing…";
  } else if (meta) {
    label = `Cached ${formatCacheAge(meta.fetchedAt)} · ${meta.totalCount} cards`;
  }

  return (
    <Badge variant={refreshing || meta?.stale ? "outline" : "secondary"}>
      {label}
    </Badge>
  );
}

function DeckSummary({ deck }: { deck: Deck }) {
  const runeCount = deck.runes.reduce((n, e) => n + e.quantity, 0);

  return (
    <aside className="h-fit rounded-xl border bg-card p-4 md:sticky md:top-16">
      <h2 className="font-medium">{deck.name}</h2>
      <p className="text-sm text-muted-foreground">
        {deckCardCount(deck)} cards added
      </p>
      <Separator className="my-3" />
      <dl className="space-y-2 text-sm">
        <div>
          <dt className="text-muted-foreground">Legend</dt>
          <dd>{deck.legend?.name ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Chosen Champion</dt>
          <dd>{deck.chosenChampion?.name ?? "—"}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Main</dt>
          <dd>{mainProgressLabel(deck)}</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Runes</dt>
          <dd>{runeCount} / 12</dd>
        </div>
        <div>
          <dt className="text-muted-foreground">Battlefields</dt>
          <dd>{deck.battlefields.length} / 3</dd>
        </div>
      </dl>
    </aside>
  );
}

function deckCardCount(deck: Deck): number {
  return (
    (deck.legend ? 1 : 0) +
    (deck.chosenChampion ? 1 : 0) +
    deck.main.reduce((n, e) => n + e.quantity, 0) +
    deck.runes.reduce((n, e) => n + e.quantity, 0) +
    deck.battlefields.length
  );
}

function formatCacheAge(iso: string): string {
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
