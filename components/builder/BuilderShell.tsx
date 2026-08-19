"use client";

import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import {
  BuilderHeader,
  formatCacheAge,
} from "@/components/builder/BuilderHeader";
import { CardBrowser } from "@/components/builder/CardBrowser";
import { CardPreview } from "@/components/builder/CardPreview";
import { DeckPanel } from "@/components/builder/DeckPanel";
import { DeckStats } from "@/components/builder/DeckStats";
import { DirtyReplaceDialog } from "@/components/builder/DirtyReplaceDialog";
import { EmptyState } from "@/components/builder/EmptyState";
import { LegalityBanner } from "@/components/builder/LegalityBanner";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useCardPool } from "@/hooks/useCardPool";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import type { BrowserCommand } from "@/lib/browserCommand";
import {
  countDrifted,
  getCachedMeta,
  getCardPoolState,
  indexCards,
  isStale,
  loadCardPoolJoinable,
  markSessionBooted,
  peekCardPool,
  setBlocking,
  setPool,
  setReady,
  setRefreshing,
  type CardCacheMeta,
} from "@/lib/cardPool";
import { isHydratedDraftNonEmpty } from "@/lib/deck";
import { newId } from "@/lib/id";
import {
  decodeShare,
  encodedFromShareHash,
  hrefWithoutShareHash,
  payloadToStoredDeck,
  shouldConsumeShareHash,
} from "@/lib/share";
import { useCollectionStore } from "@/store/collectionStore";
import { capture, toastUndo, useDeckStore } from "@/store/deckStore";
import { useWishlistStore } from "@/store/wishlistStore";
import type { Card } from "@/types/card";
import type { StoredDeck } from "@/types/deck";

type MobilePane = "browse" | "deck" | "stats";

export function BuilderShell() {
  const { cards, ready, refreshing, blocking } = useCardPool();
  const addCard = useDeckStore((s) => s.addCard);
  const setChosenChampion = useDeckStore((s) => s.setChosenChampion);
  const mdUp = useMediaQuery("(min-width: 768px)");
  const pathname = usePathname();

  const [fatal, setFatal] = useState<unknown>(null);
  const [progress, setProgress] = useState<{ n: number; total: number } | null>(
    null,
  );
  const [refreshFailed, setRefreshFailed] = useState(false);
  const [cacheMeta, setCacheMeta] = useState<CardCacheMeta | null>(null);
  const [preview, setPreview] = useState<Card | null>(null);
  const [pane, setPane] = useState<MobilePane>("browse");
  const [intent, setIntent] = useState<BrowserCommand | null>(null);
  const [pendingShare, setPendingShare] = useState<StoredDeck | null>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const chromeRef = useRef<HTMLDivElement>(null);
  const bootHydratedRef = useRef(false);
  const pendingHashRef = useRef<string | null>(null);
  const inFlightHashRef = useRef<string | null>(null);

  const stripShareHash = useCallback(() => {
    if (typeof window === "undefined") return;
    if (!window.location.hash.startsWith("#d=")) return;
    history.replaceState(
      null,
      "",
      hrefWithoutShareHash(
        window.location.pathname,
        window.location.search,
        window.location.hash,
      ),
    );
  }, []);

  const finishShareConsume = useCallback(() => {
    inFlightHashRef.current = null;
    pendingHashRef.current = null;
    stripShareHash();
  }, [stripShareHash]);

  const applySharedDeck = useCallback(
    (stored: StoredDeck) => {
      const index = indexCards(getCardPoolState().cards);
      if (index.byId.size === 0) return;
      capture("Loaded shared deck");
      useDeckStore.getState().applyStored(stored, index, { dirty: true });
      toastUndo("Loaded shared deck");
      setPendingShare(null);
      finishShareConsume();
    },
    [finishShareConsume],
  );

  const consumeShareHash = useCallback(() => {
    if (typeof window === "undefined") return;
    const hash = pendingHashRef.current ?? window.location.hash;
    if (!shouldConsumeShareHash(window.location.pathname, hash)) return;
    if (!getCardPoolState().ready) return;
    if (!bootHydratedRef.current) return;
    const index = indexCards(getCardPoolState().cards);
    if (index.byId.size === 0) return;
    if (inFlightHashRef.current === hash) return;

    const encoded = encodedFromShareHash(hash);
    if (encoded == null) {
      finishShareConsume();
      return;
    }

    let payload;
    try {
      payload = decodeShare(encoded);
    } catch {
      toast.error("Couldn't read share link.");
      finishShareConsume();
      return;
    }

    inFlightHashRef.current = hash;
    const stored = payloadToStoredDeck(
      payload,
      newId(),
      new Date().toISOString(),
    );
    if (isHydratedDraftNonEmpty(useDeckStore.getState().deck)) {
      setPendingShare(stored);
      return;
    }
    applySharedDeck(stored);
  }, [applySharedDeck, finishShareConsume]);

  const consumeShareHashRef = useRef(consumeShareHash);
  consumeShareHashRef.current = consumeShareHash;

  useLayoutEffect(() => {
    const chrome = chromeRef.current;
    const shell = shellRef.current;
    if (!chrome || !shell) return;
    const apply = () => {
      shell.style.setProperty("--builder-chrome", `${chrome.offsetHeight}px`);
    };
    apply();
    const ro = new ResizeObserver(apply);
    ro.observe(chrome);
    return () => ro.disconnect();
  }, [ready]);

  useEffect(() => {
    pendingHashRef.current = window.location.hash;
    let cancelled = false;
    (async () => {
      const cached = await peekCardPool();
      if (cancelled) return;
      if (cached) {
        setPool(cached.cards);
        const cachedIndex = indexCards(cached.cards);
        useDeckStore.getState().hydrateFromStorage(cachedIndex);
        useCollectionStore.getState().hydrateFromStorage(cachedIndex);
        useWishlistStore.getState().hydrateFromStorage(cachedIndex);
        markSessionBooted();
        setReady(true);
        bootHydratedRef.current = true;
        if (!cancelled) consumeShareHashRef.current();
        setCacheMeta(getCachedMeta(cached));
        const stale = isStale(cached) || (await countDrifted(cached.totalCount));
        if (!cancelled && stale) {
          setRefreshing(true);
          try {
            let fellBack = false;
            const fresh = await loadCardPoolJoinable({
              force: false,
              allowBackground: true,
              onProgress: (n, total) => {
                if (!cancelled) setProgress({ n, total });
              },
              onFallback: () => {
                fellBack = true;
              },
            });
            if (cancelled) return;
            setPool(fresh);
            const freshIndex = indexCards(fresh);
            useDeckStore.getState().rehydrate(freshIndex);
            useCollectionStore.getState().rehydrate(freshIndex);
            useWishlistStore.getState().rehydrate(freshIndex);
            const rec = await peekCardPool();
            if (rec) setCacheMeta(getCachedMeta(rec));
            setRefreshFailed(fellBack);
            if (fellBack) {
              toast.message(
                rec
                  ? `Showing cached pool from ${formatCacheAge(rec.fetchedAt)}.`
                  : "Showing cached pool.",
              );
            }
          } catch (e) {
            if (!cancelled) {
              setRefreshFailed(true);
              const message = e instanceof Error ? e.message : "Refresh failed";
              toast.error(message);
            }
          } finally {
            if (!cancelled) {
              setRefreshing(false);
              setProgress(null);
            }
          }
        }
      } else {
        setBlocking(true);
        setProgress(null);
        try {
          const fresh = await loadCardPoolJoinable({
            force: true,
            onProgress: (n, total) => {
              if (!cancelled) setProgress({ n, total });
            },
          });
          if (cancelled) return;
          setPool(fresh);
          const firstIndex = indexCards(fresh);
          useDeckStore.getState().hydrateFromStorage(firstIndex);
          useCollectionStore.getState().hydrateFromStorage(firstIndex);
          useWishlistStore.getState().hydrateFromStorage(firstIndex);
          markSessionBooted();
          setReady(true);
          bootHydratedRef.current = true;
          if (!cancelled) consumeShareHashRef.current();
          const rec = await peekCardPool();
          if (rec) setCacheMeta(getCachedMeta(rec));
        } catch (e) {
          setFatal(e);
        } finally {
          setBlocking(false);
          setProgress(null);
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
    setProgress(null);
    try {
      const fresh = await loadCardPoolJoinable({
        force: true,
        onProgress: (n, total) => setProgress({ n, total }),
      });
      setPool(fresh);
      const retryIndex = indexCards(fresh);
      useDeckStore.getState().hydrateFromStorage(retryIndex);
      useCollectionStore.getState().hydrateFromStorage(retryIndex);
      useWishlistStore.getState().hydrateFromStorage(retryIndex);
      markSessionBooted();
      setReady(true);
      bootHydratedRef.current = true;
      consumeShareHash();
      const rec = await peekCardPool();
      if (rec) setCacheMeta(getCachedMeta(rec));
    } catch (e) {
      setFatal(e);
    } finally {
      setBlocking(false);
      setProgress(null);
    }
  }, [consumeShareHash]);

  useEffect(() => {
    function onHashChange() {
      pendingHashRef.current = window.location.hash;
      consumeShareHash();
    }
    window.addEventListener("hashchange", onHashChange);
    return () => window.removeEventListener("hashchange", onHashChange);
  }, [consumeShareHash]);

  useEffect(() => {
    if (pathname !== "/" || !ready) return;
    pendingHashRef.current = window.location.hash;
    consumeShareHash();
  }, [pathname, ready, consumeShareHash]);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    setProgress(null);
    try {
      let fellBack = false;
      const fresh = await loadCardPoolJoinable({
        force: true,
        onProgress: (n, total) => setProgress({ n, total }),
        onFallback: () => {
          fellBack = true;
        },
      });
      setPool(fresh);
      const refreshIndex = indexCards(fresh);
      useDeckStore.getState().rehydrate(refreshIndex);
      useCollectionStore.getState().rehydrate(refreshIndex);
      useWishlistStore.getState().rehydrate(refreshIndex);
      const rec = await peekCardPool();
      if (rec) setCacheMeta(getCachedMeta(rec));
      setRefreshFailed(fellBack);
      if (fellBack) {
        toast.message(
          rec
            ? `Showing cached pool from ${formatCacheAge(rec.fetchedAt)}.`
            : "Showing cached pool.",
        );
      }
    } catch (e) {
      setRefreshFailed(true);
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
      const revert = capture(`Added ${card.name}`);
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
      if (added === 0) {
        revert();
        if (reason) toast.error(reason);
        return;
      }
      toastUndo(
        added === 1 ? `Added ${card.name}` : `Added ${card.name} × ${added}`,
      );
      if (reason) toast.message(reason);
    },
    [addCard],
  );

  const handleSetChampion = useCallback(
    (card: Card) => {
      setChosenChampion(card);
    },
    [setChosenChampion],
  );

  const dispatchCommand = useCallback((cmd: BrowserCommand) => {
    setIntent(cmd);
    if (!mdUp) setPane("browse");
  }, [mdUp]);

  const handleIntentConsumed = useCallback(() => {
    setIntent(null);
  }, []);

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

  const showStats = !mdUp && pane === "stats";

  return (
    <div ref={shellRef} className="flex min-h-screen flex-col">
      <div ref={chromeRef} className="sticky top-0 z-20 bg-background">
        <BuilderHeader
          cacheMeta={cacheMeta}
          refreshing={refreshing}
          progress={progress}
          poolSize={cards.length}
          refreshFailed={refreshFailed}
          onRefresh={() => {
            void handleRefresh();
          }}
        />
        <LegalityBanner onIssueActivate={dispatchCommand} />
      </div>
      <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col gap-4 p-4">
        {!mdUp ? (
          <Tabs
            value={pane}
            onValueChange={(value) => setPane(value as MobilePane)}
          >
            <TabsList className="w-full">
              <TabsTrigger value="browse">Browse</TabsTrigger>
              <TabsTrigger value="deck">Deck</TabsTrigger>
              <TabsTrigger value="stats">Stats</TabsTrigger>
            </TabsList>
          </Tabs>
        ) : null}
        <div className="grid min-w-0 flex-1 gap-4 md:grid-cols-[minmax(0,5fr)_minmax(0,5fr)] lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div
            className={
              pane === "browse" ? "min-w-0" : "hidden min-w-0 md:block"
            }
          >
            <CardBrowser
              cards={cards}
              onAdd={handleAdd}
              onPreview={setPreview}
              onSetChampion={handleSetChampion}
              intent={intent}
              onIntentConsumed={handleIntentConsumed}
              showQuickAdd={!mdUp}
            />
          </div>
          <div
            className={pane === "deck" ? "min-w-0" : "hidden min-w-0 md:block"}
          >
            <DeckPanel
              cards={cards}
              onAdd={handleAdd}
              onEmptyCommand={dispatchCommand}
            />
          </div>
          {showStats ? <DeckStats /> : null}
        </div>
      </main>
      <CardPreview
        card={preview}
        onOpenChange={(open) => {
          if (!open) setPreview(null);
        }}
        onAdd={(card) => handleAdd(card, false)}
      />
      <DirtyReplaceDialog
        open={pendingShare != null}
        onOpenChange={(open) => {
          if (!open) {
            setPendingShare(null);
            finishShareConsume();
          }
        }}
        title="Replace the current list?"
        description="You can Undo once from the toast."
        confirmLabel="Replace"
        onConfirm={() => {
          if (!pendingShare) return;
          applySharedDeck(pendingShare);
        }}
      />
    </div>
  );
}
