# Riftdweller — Collection Tracker

| Field | Value |
| --- | --- |
| **Document** | Implementation-ready design for the collection tracker (PRs C1–C4) |
| **Author** | Design Doc Writer |
| **Date** | 2026-08-18 |
| **Status** | Draft (revised 2026-08-18 after design review) |
| **Parent** | [`DESIGN.md`](/home/hermes/riftdweller/DESIGN.md) (MVP builder, revised 2026-08-18) |
| **Handoff** | [`HANDOFF.md`](/home/hermes/riftdweller/HANDOFF.md) §10 nice-to-have: “Collection tracker (owned quantities)” |
| **Audience** | Senior engineers implementing C1–C4 against the live App Router tree |
| **Product locks** | User-confirmed 2026-08-18 (count by printing + name rollup; warn never block; `/collection` route). Do not reopen. |

---

## Overview

Riftdweller’s MVP is a local-first constructed deck builder at `/`. Players already persist decks as ID + quantity lists (`StoredDeck` in `localStorage`), hydrate them from the IndexedDB card pool, and see live legality via `validateDeck` / `bannerState`. What they cannot do is record **which printings they physically own** and see that overlay while theorycrafting.

This design adds a **first-class binder**, not a second deck. Owned quantities live in their own Zustand store and their own `localStorage` key. The collection page at `/collection` reuses the existing card grid as a quantity editor. The builder at `/` stays theorycraft-legal: tiles and deck rows **show** owned vs needed, and a new `owned-short` warning turns the banner amber when a list asks for more copies than the binder holds. Exceeding owned never rejects `addCard`. An empty binder is treated as “not tracking yet,” so new users are not permanently amber. After the first quantity is set, warnings apply only to **names the user has started counting** (`ownedByName > 0`), plus **one** summary line for fully-unowned names in the deck — the first `+` must not dump forty amber rows.

Implementation is four independently mergeable PRs (C1 types/store, C2 `/collection` UI, C3 builder overlay + warning, C4 export/import + README). C4 does not depend on C3.

---

## Background & Motivation

### Current state (live tree, 2026-08-18)

The MVP in `/home/hermes/riftdweller` already ships the pieces a binder must plug into:

| Concern | Where it lives today |
| --- | --- |
| App Router, single user route `/` | [`app/page.tsx`](/home/hermes/riftdweller/app/page.tsx) → [`BuilderShell`](/home/hermes/riftdweller/components/builder/BuilderShell.tsx) |
| Header chrome (name, switcher, export, cache chip) | [`BuilderHeader`](/home/hermes/riftdweller/components/builder/BuilderHeader.tsx) — brand is a bare `<h1>Riftdweller</h1>`, no nav |
| Card grid | [`CardBrowser`](/home/hermes/riftdweller/components/builder/CardBrowser.tsx) + [`CardSearch`](/home/hermes/riftdweller/components/builder/CardSearch.tsx) / [`CardFilters`](/home/hermes/riftdweller/components/builder/CardFilters.tsx) / [`CardGrid`](/home/hermes/riftdweller/components/builder/CardGrid.tsx) / [`CardTile`](/home/hermes/riftdweller/components/builder/CardTile.tsx). Click body → `onAdd`. |
| Deck rows | [`DeckRow`](/home/hermes/riftdweller/components/builder/DeckRow.tsx) used by `ZoneMain` / `ZoneRunes` / `ZoneLegend` / `ZoneChampion` / `ZoneBattlefields` |
| Legality | [`lib/validation.ts`](/home/hermes/riftdweller/lib/validation.ts) `validateDeck` + `bannerState` + `ACTIONABLE_WARNING_CODES` (`banned-card`, `battlefield-count-low`, `champion-tag-mismatch`) |
| Deck persistence | [`lib/storage.ts`](/home/hermes/riftdweller/lib/storage.ts) keys `riftdweller:decks:v1` / `riftdweller:draft:v1`. IDs + qty only. `hydrateDeck` → `stubCard` for missing IDs. `localStore()` is a **private** helper (not exported). |
| Deck store | [`store/deckStore.ts`](/home/hermes/riftdweller/store/deckStore.ts). Hydrate **after** pool ready. No `window` / LS at module scope. Draft autosave 300 ms. |
| Pool | [`lib/cardPool.ts`](/home/hermes/riftdweller/lib/cardPool.ts) IndexedDB `riftdweller:cards:v1`. `indexCards()` builds `CardIndex.{byId, byName}`. Only `BuilderShell` crawls; [`useCardPool`](/home/hermes/riftdweller/hooks/useCardPool.ts) is a subscriber. |
| Name rollup | [`normalizeCardName`](/home/hermes/riftdweller/lib/card.ts) — `trim().toLowerCase().replace(/\s+/g, " ")`. Reprints `ogn-030-298` / `ven-168-166` (`Jinx, Demolitionist`) already share a name bucket in `mainNameCounts`. |
| IDs | [`lib/id.ts`](/home/hermes/riftdweller/lib/id.ts) `newId()` exists because `crypto.randomUUID` is missing on non-secure HTTP (`http://hermes:3002`). Collection is a singleton — **do not call it**. |
| Export | [`lib/export.ts`](/home/hermes/riftdweller/lib/export.ts) + [`ExportModal`](/home/hermes/riftdweller/components/builder/ExportModal.tsx). Deck text is `qty<space>name` (no set). |
| Confirm dialogs | [`DeckSwitcher`](/home/hermes/riftdweller/components/builder/DeckSwitcher.tsx) already uses shadcn `Dialog` for dirty-replace / delete. |
| First-run / fatal pool | [`EmptyState`](/home/hermes/riftdweller/components/builder/EmptyState.tsx) — `BuilderShell` returns it when `!ready`. |

HANDOFF listed collection as a nice-to-have and the MVP design explicitly deferred it. The builder therefore has no concept of ownership. A player can assemble a legal Jinx list they do not own, and nothing on the tile or row says so.

### Pain points this wave solves

1. No on-device record of owned printings (OGN Jinx vs VEN reprint vs star).
2. No “do I own 3 `Jinx, Demolitionist`?” answer for the builder. Copy limit is by name; ownership must roll up the same way.
3. No place to edit quantities that is **not** a deck. Hanging a binder off `deckStore` would couple theorycraft to inventory and dirty/persist on every `addCard`.
4. New users must not be punished for never opening the binder. Empty collection ≠ “own zero of everything.” The first owned copy must not treat every other deck name as “own zero.”

### What this is not

This is not a second `StoredDeck`, not a wishlist, not foil-aware, not priced, not multi-binder, and not an account. The binder never calls `addCardToDeck`. Tokens stay hidden unless **Show tokens**; if shown they may be owned. There is **no** constructed 3-copy cap in the binder.

---

## Goals & Non-Goals

### Goals (this wave)

- Persist a singleton binder: quantity per `card.id`, omit zeros, schema v1. Unknown future schema is refused and **never overwritten**.
- Derive `ownedByName` via `normalizeCardName` so reprints/alt-arts/stars sum.
- `/collection` route with header nav `Riftdweller · Builder · Collection`. Reuse `CardSearch` / `CardFilters` / `CardGrid`. Click does **not** add to a deck. Tile: stepper only (`−` / qty / `+`, qty includes 0). Facet: All / Owned / Missing.
- Side panel: unique printings, unique names, set completion (visibility toggles only), domain mix. **Not** a legality banner.
- Builder overlay (C3): name-rollup badge on the `CardTile` name row when `> 0`; deck rows `owned / in-deck`. Warning `owned-short` is amber, `isLegal` stays `true`. Empty binder ⇒ no `owned-short`. After tracking starts: per-name shorts only where `ownedByName > 0`, plus one summary for names not in the binder.
- Export / import JSON (`StoredCollection`) and text `qty name (SET #)` per printing. Import merge or replace with confirm. Deck-format lines without `(SET #)` are not a collection import.
- Same SSR / boot rules as decks: no `localStorage` at module scope; hydrate after the pool is ready. C2 does **not** rewrite `BuilderShell`’s boot effect.

### Non-Goals (do not sneak into C1–C4)

- Wishlist, prices, foil/condition, multiple binders, cloud sync, accounts.
- Blocking `addCard` when unowned. Theorycraft remains legal.
- Constructed 3-copy cap, domain identity, or zone routing inside the binder.
- Shareable collection URLs, service worker, Playwright.
- Changing deck JSON/text export format.
- Calling `newId()` or giving the binder an id.
- Hanging owned counts off `deckStore`.
- Virtualizing the grid (same rule as MVP PR 5).
- Extracting `usePoolBoot` from `BuilderShell` (rejected for this wave; see Alternatives).

---

## Key Decisions

| # | Decision | Rationale |
| --- | --- | --- |
| C-K1 | **Count by printing + name rollup.** Store `{ cardId, quantity }[]`. `CollectionIndex.byId` is per printing; `byName` is `normalizeCardName` → sum. Builder may **call** only `ownedByName(name)` for qty decisions. | User lock 2026-08-18. Matches how `mainNameCounts` already treats `ogn-030-298` vs `ven-168-166`. |
| C-K2 | **Warn, never block.** `owned-short` is a warning in `ACTIONABLE_WARNING_CODES`. `validateDeck`’s `isLegal` is unchanged. `addCard` / `setMainQuantity` stay legality-only. | User lock. Collection is inventory, not a format. |
| C-K3 | **New `/collection` route.** Builder stays at `/`. Shared `SiteNav`. Builder chrome (deck switcher, cache chip, Refresh, deck Export) stays on `/` only. | User lock. A binder is a different verb (edit qty) than a deck (add to zone). |
| C-K4 | **Separate `store/collectionStore.ts` + `riftdweller:collection:v1`.** Pool stays in IndexedDB. Do not use `zustand/persist` on hydrated `Card`s. | Same split as decks. Inventory as sibling fields on `deckStore` would still dirty/persist on every `addCard`. Inventory hung on `Deck` would snapshot on Save As. |
| C-K5 | **Empty binder ⇒ not tracking.** `isTracking ⇔ owned.length > 0`. No `owned-short`, no deck-row fraction, no builder badges until the user sets any qty. Clearing the last qty returns to not-tracking. | User lock. Empty ≠ “own zero of everything.” |
| C-K6 | **`validateDeck` stays legality-pure.** `ownedShortIssues` lives in `lib/collection.ts`. `LegalityBanner` concatenates. `"owned-short"` is added to `ACTIONABLE_WARNING_CODES` in `lib/validation.ts`. | `validateDeck` must not import the collection store. |
| C-K7 | **Missing IDs after a pool refresh stay as qty + `stubCard`. Not a token.** Grid is the live pool; orphans surface in the stats panel. | Matches `hydrateDeck` / `isHydrationStub`. `isNonConstructed(stub) === false`. |
| C-K8 | **No 3-copy cap in the binder. Clamp at `MAX_OWNED_QTY = 99`.** Tokens hidden unless Show tokens; ownable if shown. Clamp toast lives in the **store** (shared by tile and import). | Binder is not constructed. 99 is a UI/storage guard. |
| C-K9 | **Collection is a singleton. Do not call `newId()`.** | One binder per origin. `lib/id.ts` stays deck-only. |
| C-K10 | **LS I/O joins `lib/storage.ts`; domain math lives in `lib/collection.ts`.** Reuse the **private** `localStore()` helper inside `lib/storage.ts`; **do not export it.** `collectionStore` imports `readCollection` / `writeCollection` only. | Avoids a second LS wrapper and keeps `window` access in one file. |
| C-K11 | **Do not extract `usePoolBoot` in this wave.** C1 adds collection hydrate/rehydrate next to the five existing deck calls in `BuilderShell`. C2 `CollectionShell` has a **slim boot**: peek + hydrate if the pool is not already `ready`; no SWR; no Refresh; no rewrite of `BuilderShell`’s effect. | Extracting the builder boot is the highest-regression change in the wave and the proposed `bootPromise` no-op is Strict-Mode-unsafe. Slim collection boot is independently reviewable. |
| C-K12 | **Set completion denominator is visibility only** (`showVariants` / `showTokens`). Search, set/domain/rarity/type, and All/Owned/Missing change the **grid only**. | Completing OGN must not require starring alt-arts. Typing “jinx” must not collapse `OGN 142 / 298` to `OGN 1 / 1`. |
| C-K13 | **Need is computed across every zone** (Legend 1 + Champion 1 + Main qty + Runes qty + each Battlefield 1), rolled up by `normalizeCardName`. Emission is C-K19, not “one issue per short name.” | “Needed” is what the open list actually contains. |
| C-K14 | **Text export is per printing: `qty name (SET #<num>[ <variant>])`.** Import is upsert-by-id (merge) or wipe (replace), confirmed. Additive merge is rejected. Parse uses the **rightmost** `(SET #…)` token. 0 or 2+ card matches → skip (do not guess). Deck text without `(SET #)` is not a collection import. | Deck text cannot round-trip printings. `Recruit (NX)` must not be eaten by a left-greedy set token. |
| C-K15 | **No feature flag.** Shipping C2 makes `/collection` reachable; C3 turns on builder overlay. Empty binder is the off switch. | Local-first app, no users in prod. |
| C-K16 | **Zustand subscription for overlay.** Builder tiles/rows/banner must subscribe to `isTracking` **and** a value that changes on every qty commit (`owned`, `index`, or monotonic `generation`). `ownedByName` is a stable closure and is **not** a sufficient selector. Reading `index` as a hook dep is allowed; calling `setQuantity` / deciding from `byId` in the builder is not. | Otherwise the first increment that sets `isTracking` re-renders once, then badges and `2/3` fractions go stale. |
| C-K17 | **`readCollection` returns a result type** (`ok` / `missing` / `corrupt` / `unsupported`). `missing` and `corrupt` → empty binder, persist allowed. `unsupported` → toast, in-memory empty, `persistLocked = true`. Everyday writers (`setQuantity` / `increment` / `decrement` / `mergeIn` / `clear`) no-op and do not touch the key. **Confirmed C4 Replace** of a parsed v1 `StoredCollection` is the recovery hatch: `replaceAll` sets `persistLocked = false` then `commit(incoming, true)`. Importing a **file** whose own schema is unknown still toasts and does not write. | Migration promised a future v2 reader can still see the key. A hard lock on `commit` would also block the only in-app recovery (Replace). Treating unknown schema as `null` then `setQuantity` would silently wipe it. |
| C-K18 | **Boot pairing and session flag.** `hydrateFromStorage` on first paint and Retry. `rehydrate` on SWR and manual Refresh (in-memory `owned`, not a re-read of LS — do not drop a 300 ms unflushed qty). Session `booted` is set only after a **successful** `setPool` + hydrate. In-flight `loadCardPool` is **joinable** (new callers await the same promise; they do not skip). Per-mount `cancelled` for local progress/fatal. After `useCardPool().ready`, a later `/collection` mount paints and hydrates collection only if `!hydrated`; it does **not** start SWR. | Matches live `BuilderShell` pairing. Strict Mode remounts must not no-op the second effect. |
| C-K19 | **First-qty cliff = Option B.** Once `isTracking`, emit a named `owned-short` only when `ownedByName(name) > 0` and `need > have`. Fully-unowned names in the deck collapse to **one** summary issue (`12 cards not in binder`). Cap named lines at `MAX_NAMED_OWNED_SHORT = 8`, then `N more names short of binder.` Empty binder still off. Messages use the deck-facing **display name** (`Jinx, Demolitionist`), never the normalized key. | Empty ≠ own zero. The first Fury Rune must not amber every Main name. `LegalityBanner` is `max-h-16`. |
| C-K20 | **Set-completion / domain-mix inputs are typed and visibility-scoped.** `setCompletion(entries, visibilityCards(pool, toggles))`. `domainMix(entries)` skips stubs. Do not pass the post-search/facet grid. | Locks C-K12 in the helper signature so the UI cannot “accidentally” pass `visible` from `filterAndSortCards(query, facets)`. |

---

## Proposed Design

### High-level architecture

```mermaid
flowchart LR
  subgraph Routes["App Router"]
    BuilderPage["app/page.tsx<br/>server thin"]
    CollPage["app/collection/page.tsx<br/>server thin + metadata"]
  end

  subgraph Client["Browser (local-first)"]
    SiteNav["SiteNav<br/>Builder · Collection"]
    BShell["BuilderShell<br/>owns SWR + Refresh"]
    CShell["CollectionShell<br/>slim peek + hydrate"]
    DeckStore["store/deckStore.ts"]
    CollStore["store/collectionStore.ts"]
    Pool["In-memory CardPool"]
    LSDeck["localStorage<br/>riftdweller:decks:v1<br/>riftdweller:draft:v1"]
    LSColl["localStorage<br/>riftdweller:collection:v1"]
    IDB["IndexedDB<br/>riftdweller:cards:v1"]
  end

  BuilderPage --> BShell
  CollPage --> CShell
  BShell --> SiteNav
  CShell --> SiteNav
  BShell --> DeckStore
  BShell -->|"ownedByName + owned/generation"| CollStore
  CShell --> CollStore
  BShell --> Pool
  CShell --> Pool
  DeckStore --> LSDeck
  CollStore --> LSColl
  Pool --> IDB
```

Two client shells, one pool singleton, two stores, two LS keys. The builder never **decides** from `CollectionIndex.byId`. The collection page never calls `useDeckStore.addCard`.

### Runtime boot

`BuilderShell` keeps today’s effect ([`BuilderShell.tsx`](/home/hermes/riftdweller/components/builder/BuilderShell.tsx) lines 72–206). Collection calls are **siblings** of the existing deck calls. There are **five** sites; copy hydrate vs rehydrate from the neighboring deck call:

| # | Site (live) | Deck call today | Collection call |
| --- | --- | --- | --- |
| 1 | Cached IDB paint (~L79) | `hydrateFromStorage` | `hydrateFromStorage` |
| 2 | SWR finish (~L99) | `rehydrate` | `rehydrate` |
| 3 | First-run empty IDB (~L135) | `hydrateFromStorage` | `hydrateFromStorage` |
| 4 | `handleRetry` (~L162) | `hydrateFromStorage` | `hydrateFromStorage` |
| 5 | `handleRefresh` (~L187) | `rehydrate` | `rehydrate` |

`rehydrate` remaps in-memory `owned` through the new `CardIndex`. It does **not** call `readCollection()`. A 300 ms unflushed stepper click survives SWR/Refresh.

```mermaid
sequenceDiagram
  participant U as User
  participant B as BuilderShell
  participant C as CollectionShell
  participant P as cardPool.ts
  participant D as deckStore
  participant Col as collectionStore
  participant IDB as IndexedDB

  alt Land on /
    U->>B: RSC mounts shell
    B->>B: useEffect, cancelled flag
    B->>P: peekCardPool()
    alt IDB has cards
      P-->>B: cached cards
      B->>D: hydrateFromStorage(index)
      B->>Col: hydrateFromStorage(index)
      B->>B: setReady + markSessionBooted
      alt stale or count drift
        B->>P: joinable loadCardPool allowBackground
        P-->>B: fresh cards
        B->>D: rehydrate(index)
        B->>Col: rehydrate(index)
      end
    else IDB empty
      B->>B: EmptyState
      B->>P: joinable loadCardPool force
      P-->>B: cards
      B->>D: hydrateFromStorage(index)
      B->>Col: hydrateFromStorage(index)
      B->>B: setReady + markSessionBooted
    end
  else Land on /collection
    U->>C: RSC mounts shell
    C->>C: useEffect, cancelled flag
    alt useCardPool.ready or sessionBooted
      C->>Col: hydrateFromStorage only if !hydrated
      Note over C: no peek crawl, no SWR, no Refresh
    else
      C->>P: peekCardPool()
      alt cache hit
        P-->>C: cached cards
        C->>P: setPool + setReady + markSessionBooted
        C->>Col: hydrateFromStorage(index)
        Note over C: no SWR
      else IDB empty
        C->>C: EmptyState
        C->>P: Retry joins loadCardPool force
        P-->>C: cards
        C->>P: setPool + setReady + markSessionBooted
        C->>Col: hydrateFromStorage(index)
      end
    end
  end
```

**Rules (non-negotiable):**

- `app/collection/page.tsx` is a server component: export `metadata.title = "Collection · Riftdweller"` and render `<CollectionShell />`. No pool, no store, no LS.
- `store/collectionStore.ts` **must not** touch `localStorage` at module scope. All LS goes through `readCollection` / `writeCollection` in `lib/storage.ts`, which use the **private** `localStore()` helper (not exported).
- `useCardPool` remains a subscriber. `BuilderShell` remains the only SWR / Refresh / first-run crawler. `CollectionShell` starts **no SWR and no Refresh**. Cold empty IDB on `/collection` shows `EmptyState`; Retry calls the existing `loadCardPool({ force: true })` via a **joinable** wrapper (see below) — not a second crawler.
- Session `booted` (`markSessionBooted()` in `lib/cardPool.ts`) is set only after a successful `setPool` + at least one store hydrate. A later `/collection` mount that sees `ready` or `booted` paints and, if `!collection.hydrated`, calls `hydrateFromStorage`. It does not start a second SWR.
- Joinable crawl:

```ts
// lib/cardPool.ts — add beside loadCardPool. Do not change loadCardPool’s contract.
let crawlInFlight: Promise<Card[]> | null = null;
let sessionBooted = false;

export function isSessionBooted(): boolean {
  return sessionBooted;
}
export function markSessionBooted(): void {
  sessionBooted = true;
}

/** New callers await the same promise. They do not skip. */
export function loadCardPoolJoinable(
  opts?: Parameters<typeof loadCardPool>[0],
): Promise<Card[]> {
  if (crawlInFlight) return crawlInFlight;
  crawlInFlight = loadCardPool(opts).finally(() => {
    crawlInFlight = null;
  });
  return crawlInFlight;
}
```

`BuilderShell`’s existing `loadCardPool` call sites switch to `loadCardPoolJoinable` in **C1** (one-line swap, same opts). That is not an extract of the effect.

- Per-mount `cancelled` stays on both shells for local `progress` / `fatal`. Strict Mode: effect runs, cleanup sets `cancelled`, effect runs again; the second run peeks/joins and applies state if `!cancelled`. There is **no** module-level `bootPromise` that makes the second mount a no-op.
- `hydrateFromStorage` is skipped when `hydrated === true` (do not re-read LS over in-memory edits). `rehydrate` is the pool-refresh path.
- Collection page has **no** cache chip and **no** Refresh. Force refresh stays on `/`.
- Preview (`getCard`) and filter seed (`getFilters`) may hit `/api/proxy` exactly as on `/` (parent K22). Collection starts no **pool crawl** of its own except EmptyState Retry through `loadCardPoolJoinable`.
- `newId()` is not used.

### Data flow: printing vs name

```mermaid
flowchart TD
  LS["StoredCollection.owned<br/>ogn-030-298 × 2<br/>ven-168-166 × 1<br/>ogn-030-a × 1"]
  Hydrate["hydrateCollection(stored, CardIndex)"]
  ById["byId<br/>ogn-030-298 → 2<br/>ven-168-166 → 1<br/>ogn-030-a → 1"]
  ByName["byName<br/>jinx, demolitionist → 4"]
  Builder["Builder CardTile / DeckRow / owned-short<br/>ownedByName('Jinx, Demolitionist') === 4"]
  CollPage["/collection tile stepper<br/>ownedById(card.id)"]

  LS --> Hydrate
  Hydrate --> ById
  Hydrate --> ByName
  ByName --> Builder
  ById --> CollPage
```

Worked example (fixtures already in [`test/fixtures/cards.ts`](/home/hermes/riftdweller/test/fixtures/cards.ts)):

| Printing | `card.id` | `name` | qty |
| --- | --- | --- | --- |
| OGN base | `ogn-030-298` | Jinx, Demolitionist | 2 |
| VEN reprint | `ven-168-166` | Jinx, Demolitionist | 1 |
| OGN alt-art | `ogn-030-a` (`variant: "a"`) | Jinx, Demolitionist | 1 |

`ownedByName("Jinx, Demolitionist") === 4`. `ownedByName("Jinx, Rebel") === 0`. A builder tile for either Jinx Demo printing shows name-row badge `4`. The collection tile for `ogn-030-298` shows stepper `2` (no separate chip).

### Repository additions

```
riftdweller/
├── app/
│   ├── page.tsx                      # unchanged role; still <BuilderShell />
│   └── collection/
│       └── page.tsx                  # server thin + metadata → <CollectionShell />
├── components/
│   ├── SiteNav.tsx                   # Riftdweller · Builder · Collection
│   ├── builder/
│   │   ├── BuilderHeader.tsx         # h1 replaced by <SiteNav />
│   │   ├── BuilderShell.tsx          # five hydrate/rehydrate siblings; C3 overlay
│   │   ├── EmptyState.tsx            # reused by CollectionShell
│   │   ├── CardTile.tsx              # onAdd optional; collection stepper; C3 name-row badge
│   │   ├── CardGrid.tsx              # onAdd / onSetChampion optional
│   │   ├── CardPreview.tsx           # onAdd optional
│   │   ├── DeckRow.tsx               # optional ownedCount; wider qty slot
│   │   └── LegalityBanner.tsx        # merge ownedShortIssues (C3)
│   └── collection/
│       ├── CollectionShell.tsx       # C2; slim boot + EmptyState
│       ├── CollectionHeader.tsx
│       ├── CollectionBrowser.tsx
│       ├── CollectionStats.tsx
│       └── CollectionTransferModal.tsx   # C4 only
├── lib/
│   ├── collection.ts
│   ├── cardPool.ts                   # + loadCardPoolJoinable, sessionBooted
│   ├── storage.ts                    # + COLLECTION_KEY, result-typed read
│   └── validation.ts                 # ACTIONABLE_WARNING_CODES += owned-short (C3)
├── store/
│   └── collectionStore.ts
├── types/
│   └── collection.ts
└── test/
    ├── collection.test.ts
    ├── collectionStore.test.ts
    ├── collection-browser.test.ts    # C2
    ├── collection-export.test.ts     # C4
    └── validation.test.ts            # C3 bannerState
```

No `hooks/usePoolBoot.ts`.

### Routing

| Path | Role |
| --- | --- |
| `/` | Builder. Unchanged product. Gains `SiteNav` + (C3) owned overlay. |
| `/collection` | Binder. Thin server page (`metadata.title = "Collection · Riftdweller"`) + `CollectionShell`. |
| `/api/proxy/*` | Unchanged. Collection starts no pool crawl of its own (no SWR / Refresh). EmptyState Retry and `CardPreview` / `getFilters` use the existing proxy the same way `/` does. |

No `loading.tsx` that wipes the grid — `EmptyState` handles first crawl on both routes.

### Collection page component tree

```
RootLayout (server, unchanged)
└── CollectionPage (server; metadata.title = "Collection · Riftdweller")
    └── CollectionShell ("use client")
        ├── EmptyState                 # when !ready (fatal / blocking crawl / retry)
        └── (ready)
            ├── CollectionHeader
            │   ├── SiteNav
            │   └── (C4) Import / Export buttons
            ├── main (lg: grid 7fr / 3fr)
            │   ├── CollectionBrowser
            │   │   ├── CardSearch
            │   │   ├── CardFilters     # Show variants / Show tokens
            │   │   ├── OwnershipFacet  # All / Owned / Missing
            │   │   └── CardGrid → CardTile[]   # stepper mode, no add
            │   └── CollectionStats
            │       ├── unique printings
            │       ├── unique names
            │       ├── set completion  # visibilityCards(), not the grid
            │       ├── domain mix
            │       └── orphaned printings (stubs)
            └── CardPreview             # onAdd omitted; may getCard() when online
```

`CollectionShell` uses the same `!ready` gate as `BuilderShell` (`if (!ready) return <EmptyState … />`). Desktop / tablet: 7fr browser + 3fr sticky stats. `< md`: **Browse / Stats** segmented control (no Deck tab). Reuse `useMediaQuery("(min-width: 768px)")`.

### Shared nav

New `components/SiteNav.tsx`:

```tsx
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";

export function SiteNav() {
  const path = usePathname();
  return (
    <nav aria-label="Primary" className="flex items-center gap-2">
      <Link href="/" className="text-lg font-semibold tracking-tight">
        Riftdweller
      </Link>
      <Separator orientation="vertical" className="hidden h-5 sm:block" />
      <NavLink href="/" active={path === "/"}>
        Builder
      </NavLink>
      <NavLink href="/collection" active={path === "/collection"}>
        Collection
      </NavLink>
    </nav>
  );
}
```

`BuilderHeader` replaces the `<h1>Riftdweller</h1>` with `<SiteNav />` and keeps the deck name input, `DeckSwitcher`, Export, cache chip, Refresh. `CollectionHeader` is `SiteNav` plus (C4) Import / Export. Do not lift deck chrome onto `/collection`.

### CollectionShell slim boot (C2)

Do **not** copy the SWR / Refresh / cache-chip machinery. Normative sketch:

```ts
export function CollectionShell() {
  const { cards, ready, blocking } = useCardPool();
  const hydrated = useCollectionStore((s) => s.hydrated);
  const persistLocked = useCollectionStore((s) => s.persistLocked);
  const [fatal, setFatal] = useState<unknown>(null);
  const [progress, setProgress] = useState<{ n: number; total: number } | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      if (ready || isSessionBooted()) {
        if (!useCollectionStore.getState().hydrated) {
          useCollectionStore.getState().hydrateFromStorage(indexCards(getCardPoolState().cards));
        }
        return;
      }
      const cached = await peekCardPool();
      if (cancelled) return;
      if (cached) {
        setPool(cached.cards);
        useCollectionStore.getState().hydrateFromStorage(indexCards(cached.cards));
        setReady(true);
        markSessionBooted();
        return; // no SWR
      }
      setBlocking(true);
      try {
        const fresh = await loadCardPoolJoinable({
          force: true,
          onProgress: (n, total) => {
            if (!cancelled) setProgress({ n, total });
          },
        });
        if (cancelled) return;
        setPool(fresh);
        useCollectionStore.getState().hydrateFromStorage(indexCards(fresh));
        setReady(true);
        markSessionBooted();
      } catch (e) {
        if (!cancelled) setFatal(e);
      } finally {
        if (!cancelled) setBlocking(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [ready]);

  if (!ready) {
    return (
      <EmptyState
        error={fatal}
        blocking={blocking}
        progress={progress}
        onRetry={() => { /* same loadCardPoolJoinable({ force: true }) path */ }}
      />
    );
  }
  // …header + browser + stats
}
```

If `persistLocked`, show a persistent toast / banner on this page (*“Couldn't read collection (unsupported version). Import → Replace a v1 file to recover.”*) and disable steppers. Everyday writers do not write LS. **Import / Export stay enabled** so C4 Replace can recover the key.

C2 test: under React `StrictMode`, a cached IDB peek still reaches `ready === true` (second effect is not a no-op).

### CardTile / CardGrid changes

Today `CardTile` always treats the body as `Add ${card.name}` ([`CardTile.tsx`](/home/hermes/riftdweller/components/builder/CardTile.tsx) lines 52–70). Collection must not do that.

```ts
export function CardTile({
  card,
  onAdd,            // optional — omit on /collection
  onPreview,
  onSetChampion,    // optional — omit on /collection
  ownedQty,         // C3 builder only: name-rollup. Badge on the name row when > 0
  onIncrement,      // collection stepper
  onDecrement,
}: { /* … */ }): JSX.Element;
```

**One matrix (locked):**

| Surface | Body | Owned chip | Stepper | Crown |
| --- | --- | --- | --- | --- |
| Builder `/` | `role="button"` `aria-label={Add ${name}}` `onAdd` (unchanged) | C3: name-row `Badge` when `isTracking && ownedByName > 0`. Tooltip `Own N`. | none | Units, unchanged |
| Collection `/collection` | **Non-button** `<div>` (no `role="button"`, no `cursor-pointer` add ring, **no** `aria-label="Add …"`). Long-press + magnifier still preview. | **none** — qty lives in the stepper | `−` / qty / `+` always, including `0` | hidden |

Stepper lives **outside** any add target so `+`/`−` cannot bubble into `onAdd`. When `onAdd` is omitted, **do not call** `onAdd` (unguarded `onAdd(card, e.shiftKey)` must not exist).

`+` increments by 1; Shift+`+` increments by 3. `−` at 1 removes the printing. Clamp at 99 is enforced and toasted in the **store**, not the tile. Collection `+`/`−` are already focusable buttons; **no extra tile keymap** (deck-row `+`/`-`/`1-3` is not required on binder tiles).

`CardGrid` / `CardPreview`: `onAdd` and `onSetChampion` optional. Collection preview has no “Add to deck” footer button.

`CardBrowser` stays builder-only. `CollectionBrowser` reuses exported `filterAndSortCards`.

C2 acceptance: clicking a Unit tile on `/` still calls `addCard`. Collection body click does not throw and does not increment.

### Ownership facet

Applied **after** `filterAndSortCards` (search + set/domain/rarity/type + Show variants/tokens):

```ts
export type OwnershipFacet = "all" | "owned" | "missing";

export function applyOwnershipFacet(
  cards: Card[],
  facet: OwnershipFacet,
  byId: Map<string, number>,
): Card[] {
  if (facet === "all") return cards;
  return cards.filter((c) => {
    const n = byId.get(c.id) ?? 0;
    return facet === "owned" ? n > 0 : n === 0;
  });
}
```

- **Owned** / **Missing** are per **printing** (`card.id`), not per name.
- Tokens still require **Show tokens** before they can appear in any facet.
- UI: three-choice `Tabs` above the count line (`{visible} of {pool} cards`).
- Facet + search **do not** feed `setCompletion`.

### Collection stats (not a legality banner)

```ts
/** Pool after Show variants / Show tokens only. Empty query, no set/domain/rarity/type, no ownership facet. */
export function visibilityCards(
  pool: Card[],
  opts: { showVariants: boolean; showTokens: boolean },
): Card[] {
  return filterAndSortCards(pool, "", {
    sets: [],
    factions: [],
    rarities: [],
    types: [],
    showVariants: opts.showVariants,
    showTokens: opts.showTokens,
    sort: "name",
  });
}

export interface SetCompletionRow {
  setId: string;
  owned: number; // unique owned ids that are in `visible` and share setId
  total: number; // visible ids with this setId
}

export function setCompletion(
  entries: CollectionEntry[],
  visible: Card[], // MUST be visibilityCards(pool, toggles)
): SetCompletionRow[];

/** Sum of owned qty by primaryDomain. Skip stubs. Reuse DomainCount from DomainPie.tsx (export it). */
export function domainMix(entries: CollectionEntry[]): DomainCount[];
```

`DomainCount` / the pip list live in [`DomainPie.tsx`](/home/hermes/riftdweller/components/builder/DomainPie.tsx) and are file-private today. C2 **exports** `DomainCount` (and optionally `CountList`) from that file — a three-line extract, not a visual rewrite. CollectionStats must **not** pass a fake `Deck`. If the extract is awkward, duplicate the ~15-line pip list and note it in the C2 PR; do not invent a fake deck.

| Metric | Definition |
| --- | --- |
| Unique printings | `index.byId.size` (qty ≥ 1, includes orphans) |
| Unique names | `index.byName.size` |
| Set completion | `setCompletion(entries, visibilityCards(pool, { showVariants, showTokens }))`. Stubs (`set_id === ""`) excluded. |
| Domain mix | `domainMix(entries)` |
| Orphaned printings | `isHydrationStub` entries. List `id × qty` with a `−` to drop. |

Example set row (illustrative): `OGN  142 / 298`. Empty binder: all zeros, helper copy *“Set quantities to start tracking. The builder will warn when a list needs more copies than you own — only for names you have counted, plus a summary of the rest.”*

Do **not** render `LegalityBanner` on `/collection`.

Unit-test: hide variants → alt-art leaves both owned and total; type “jinx” / select Owned → percents **unchanged**.

### Builder overlay (C3)

**Subscription (normative).** Every overlay consumer does:

```tsx
const isTracking = useCollectionStore((s) => s.isTracking);
const generation = useCollectionStore((s) => s.generation); // or `s.owned` / `s.index`
const ownedByName = useCollectionStore((s) => s.ownedByName);
void generation; // must be read so Zustand re-renders on qty commits
```

Do **not** subscribe only to `s.isTracking` and `s.ownedByName` (function identity is stable).

**Tiles.** `CardBrowser` passes `ownedQty={isTracking ? ownedByName(card.name) : undefined}`. Badge on the **name row** (not on the art — energy already sits at `top-1 right-1`). Only when `ownedQty > 0`. Tooltip: `Own 4`.

**Deck rows.** When `isTracking`, every zone row shows `owned / in-deck`.

| Zone | `in-deck` | Display |
| --- | --- | --- |
| Main / Runes | `entry.quantity` | `−  2/3  +` in a `min-w-[2.5rem]` `tabular-nums` slot (today’s `w-5` cannot fit `2/3`) |
| Legend / Champion / Battlefield | `1` | always `owned/1` (e.g. `2/1`, `1/1`, `0/1`). Amber **iff** `owned < 1`. |

`DeckRow` gains `ownedCount?: number`. When `ownedCount != null` and `quantity != null`, render `${ownedCount}/${quantity}`; if `ownedCount < quantity` apply `text-amber-500`. `aria-label`: `${name}, ${ownedCount} owned, ${quantity} in deck`.

Wire-up: `ZoneMain`, `ZoneRunes`, `ZoneLegend`, `ZoneChampion`, `ZoneBattlefields`. Qty decision helper is `ownedByName` only.

**Warning.** See [Validation](#validation-owned-short).

C3 test: mount a builder tile (or a small harness that reads `ownedByName`), `increment` a printing, assert the already-mounted badge/fraction updates.

---

## API / Interface Changes

No server/proxy changes. Client interfaces only.

### New types — `types/collection.ts`

```ts
import type { Card } from "@/types/card";

export interface StoredCollection {
  schemaVersion: 1;
  updatedAt: string; // ISO
  owned: { cardId: string; quantity: number }[]; // qty >= 1; omit zeros
}

export interface CollectionIndex {
  byId: Map<string, number>;
  byName: Map<string, number>; // normalizeCardName → sum
}

export interface CollectionEntry {
  card: Card; // pool hit or stubCard(id)
  quantity: number; // >= 1
}

export const MAX_OWNED_QTY = 99;
export const MAX_NAMED_OWNED_SHORT = 8;
export const COLLECTION_SCHEMA_VERSION = 1 as const;
```

Do not add `id` / `name` / `createdAt` to `StoredCollection`. It is a singleton.

### `lib/collection.ts` (normative)

```ts
export function emptyStoredCollection(now = new Date().toISOString()): StoredCollection {
  return { schemaVersion: 1, updatedAt: now, owned: [] };
}

export function isTracking(owned: { quantity: number }[]): boolean {
  return owned.some((e) => e.quantity >= 1);
}

export function ownedByName(index: CollectionIndex, name: string): number {
  return index.byName.get(normalizeCardName(name)) ?? 0;
}

export function ownedById(index: CollectionIndex, cardId: string): number {
  return index.byId.get(cardId) ?? 0;
}

export function buildCollectionIndex(entries: CollectionEntry[]): CollectionIndex { /* … */ }

export function hydrateCollection(
  stored: StoredCollection,
  cardIndex: CardIndex,
): CollectionEntry[] {
  return stored.owned
    .filter((e) => Number.isFinite(e.quantity) && e.quantity >= 1)
    .map((e) => ({
      card: cardIndex.byId.get(e.cardId) ?? stubCard(e.cardId),
      quantity: e.quantity,
    }));
}

/** Clamp and drop zeros. Non-finite → omit. qty > 99 → 99. qty < 1 → omit. */
export function setOwnedQuantity(
  owned: { cardId: string; quantity: number }[],
  cardId: string,
  qty: number,
): { cardId: string; quantity: number }[] {
  const without = owned.filter((e) => e.cardId !== cardId);
  if (!Number.isFinite(qty)) return without;
  const next = Math.min(MAX_OWNED_QTY, Math.floor(qty));
  if (!Number.isInteger(next) || next < 1) return without;
  return [...without, { cardId, quantity: next }];
}

export function wasClamped(requested: number): boolean {
  return Number.isFinite(requested) && requested > MAX_OWNED_QTY;
}

/** Needed copies in the open deck, all five zones. Key = normalizeCardName. */
export function deckNeedByName(deck: Deck): Map<string, number> { /* Legend 1, Champion 1, main qty, rune qty, each BF 1 */ }

/** First deck-facing raw name per normalized key (Legend, then Champion, then Main, …). */
export function deckDisplayNameByKey(deck: Deck): Map<string, string> { /* first-write-wins on raw card.name */ }

/**
 * Empty / not-tracking ⇒ []. Never sets isLegal false.
 * Option B (C-K19): named issue only when have > 0 && need > have.
 * Fully-unowned names ⇒ one summary. Cap named lines at MAX_NAMED_OWNED_SHORT.
 * Messages interpolate displayName, not the normalized key.
 */
export function ownedShortIssues(
  deck: Deck,
  index: CollectionIndex,
  tracking: boolean,
): ValidationIssue[] {
  if (!tracking) return [];
  const display = deckDisplayNameByKey(deck);
  const named: ValidationIssue[] = [];
  let unownedNames = 0;
  for (const [key, need] of deckNeedByName(deck)) {
    const have = index.byName.get(key) ?? 0;
    const displayName = display.get(key) ?? key;
    if (have > 0 && need > have) {
      named.push({
        code: "owned-short",
        severity: "warning",
        message: `Own ${have} ${displayName}; deck uses ${need}.`,
        cardNames: [displayName],
      });
    } else if (have === 0 && need > 0) {
      unownedNames += 1;
    }
  }
  const issues: ValidationIssue[] = named.slice(0, MAX_NAMED_OWNED_SHORT);
  const overflow = named.length - issues.length;
  if (overflow > 0) {
    issues.push({
      code: "owned-short",
      severity: "warning",
      message: `${overflow} more names short of binder.`,
    });
  }
  if (unownedNames > 0) {
    issues.push({
      code: "owned-short",
      severity: "warning",
      message:
        unownedNames === 1
          ? "1 card not in binder."
          : `${unownedNames} cards not in binder.`,
    });
  }
  return issues;
}
```

`visibilityCards`, `setCompletion`, and `domainMix` are exported from this file with the signatures above.

### Storage — add to `lib/storage.ts`

Reuse the **private** `localStore()`. Do not export it. Do not open a second LS wrapper.

```ts
export const COLLECTION_KEY = "riftdweller:collection:v1";

export type CollectionRead =
  | { status: "ok"; value: StoredCollection }
  | { status: "missing" }
  | { status: "corrupt" }
  | { status: "unsupported"; raw: string };

export function isStoredCollection(value: unknown): value is StoredCollection {
  // schemaVersion === 1
  // typeof updatedAt === "string"
  // Array.isArray(owned) && every {
  //   cardId: string,
  //   quantity: number && Number.isFinite(quantity) && Number.isInteger(quantity) && quantity >= 1
  // }
}

export function readCollection(): CollectionRead {
  const raw = localStore()?.getItem(COLLECTION_KEY);
  if (!raw) return { status: "missing" };
  try {
    const parsed: unknown = JSON.parse(raw);
    if (isStoredCollection(parsed)) return { status: "ok", value: parsed };
    if (isRecord(parsed) && typeof parsed.schemaVersion === "number" && parsed.schemaVersion !== 1) {
      return { status: "unsupported", raw };
    }
    return { status: "corrupt" };
  } catch {
    return { status: "corrupt" };
  }
}

export function writeCollection(col: StoredCollection): boolean {
  const store = localStore();
  if (!store) return false;
  try {
    store.setItem(COLLECTION_KEY, JSON.stringify(col));
    return true;
  } catch {
    return false;
  }
}
```

| `readCollection` | In-memory | `persistLocked` | Everyday writers (`setQuantity` / `increment` / `decrement` / `mergeIn` / `clear`) | Confirmed `replaceAll` (C4 Replace Dialog) |
| --- | --- | --- | --- | --- |
| `ok` | that binder | `false` | writes v1 | writes v1 |
| `missing` | empty | `false` | writes v1 (starts tracking) | writes v1 |
| `corrupt` | empty | `false` | writes v1 (same as a missing draft) | writes v1 |
| `unsupported` | empty | **`true`** | **no-op; raw key unchanged** | **unlocks**: `persistLocked = false`, then `commit(incoming, true)` |

C1 unit test: plant `{ schemaVersion: 2, updatedAt: "…", owned: [{ cardId: "x", quantity: 1 }] }`, call `hydrateFromStorage` then `setQuantity`, assert `localStorage.getItem(COLLECTION_KEY)` is the original raw string.

### Collection store — `store/collectionStore.ts`

Mirror `deckStore` habits: `create` with no persist middleware, debounce writes, never read LS at import time.

```ts
export const COLLECTION_AUTOSAVE_MS = 300;

export interface CollectionStore {
  owned: { cardId: string; quantity: number }[];
  entries: CollectionEntry[];
  index: CollectionIndex;
  updatedAt: string;
  hydrated: boolean;
  isTracking: boolean;
  persistLocked: boolean;
  generation: number; // monotonic; ++ on every successful commit

  hydrateFromStorage: (cardIndex: CardIndex) => void;
  rehydrate: (cardIndex: CardIndex) => void;
  setQuantity: (cardId: string, qty: number) => void; // uses lastCardIndex
  increment: (cardId: string, delta?: number) => void;
  decrement: (cardId: string) => void;
  replaceAll: (owned: { cardId: string; quantity: number }[]) => void;
  mergeIn: (owned: { cardId: string; quantity: number }[]) => void; // upsert by cardId
  clear: () => void;

  ownedByName: (name: string) => number;
}
```

Implementation notes:

- Module-level `lastCardIndex: CardIndex` (not in the Zustand snapshot).
- `hydrateFromStorage`: if `hydrated` already, **return** (do not re-read LS over in-memory edits). Otherwise `readCollection()`:
  - `ok` → commit that owned, `persistLocked = false`, `hydrated = true`, **no persist write**.
  - `missing` / `corrupt` → commit `[]`, `persistLocked = false`, `hydrated = true`, no write.
  - `unsupported` → commit `[]`, `persistLocked = true`, `hydrated = true`, `isTracking = false`, **no write**. Collection UI toasts.
- `rehydrate(index)`: `lastCardIndex = index`; rebuild `entries` / `index` from current `owned`. Does not read or write LS. Does not clear `persistLocked`.
- `commit(owned, persist)` — everyday persist path. **Does not** clear `persistLocked`.

```ts
function commit(owned: { cardId: string; quantity: number }[], persist: boolean) {
  if (persist && get().persistLocked) return; // everyday writers
  const updatedAt = new Date().toISOString();
  const entries = hydrateCollection({ schemaVersion: 1, updatedAt, owned }, lastCardIndex);
  const index = buildCollectionIndex(entries);
  set({
    owned,
    entries,
    index,
    updatedAt,
    isTracking: trackingOf(owned),
    hydrated: true,
    generation: get().generation + 1,
  });
  if (persist) scheduleWrite({ schemaVersion: 1, updatedAt, owned });
}
```

- Debounce writes with `COLLECTION_AUTOSAVE_MS = 300`. Export `cancelCollectionAutosave()` for tests.
- `writeCollection` returning `false` → `toast.error("Couldn't save collection (storage full or blocked).")`.
- `increment` / `setQuantity` / `decrement` / `mergeIn` / `clear`: if `persistLocked`, toast *“Couldn't read collection (unsupported version).”* and return. Do **not** write. If `wasClamped(requested)` on an unlocked store → `toast.message("At most 99 copies of a printing.")` then store 99.
- `mergeIn` (C4): upsert by id (replace that id’s qty, keep others). Stays locked while `persistLocked` — do not merge into a binder we could not read.
- `clear`: `commit([], true)` — returns to not-tracking. Stays locked while `persistLocked` (emptying the in-memory stub must not clobber the unreadable key).
- `replaceAll` (C4) is the **only** persist unlock. Called only after the Replace Dialog confirm, and only with a parsed v1 `StoredCollection` (or text that resolved to `{ cardId, quantity }[]`):

```ts
replaceAll: (owned) => {
  // Explicit wipe of an unreadable live key. Incoming must already be v1-valid.
  set({ persistLocked: false });
  commit(owned, true);
},
```

  Import UI must not call `replaceAll` when the **file** itself fails `isStoredCollection` / text parse. That path toasts and leaves `persistLocked` and the live key alone.
- `setQuantity` / `increment` / `decrement` do **not** take a `CardIndex` argument; they use `lastCardIndex` set by hydrate/rehydrate.

Builder files may import `useCollectionStore` and call `s.ownedByName` / read `s.isTracking`, `s.owned`, `s.index`, `s.generation`. They must not call `setQuantity`.

### Validation (`owned-short`)

```ts
export const ACTIONABLE_WARNING_CODES = new Set([
  "banned-card",
  "battlefield-count-low",
  "champion-tag-mismatch",
  "owned-short", // C3
]);
```

`validateDeck` **does not** grow a `collection` option. `LegalityBanner`:

```tsx
const deck = useDeckStore((s) => s.deck);
const isTracking = useCollectionStore((s) => s.isTracking);
const generation = useCollectionStore((s) => s.generation);
const collIndex = useCollectionStore((s) => s.index);

const result = useMemo(() => {
  const legal = validateDeck(deck);
  const extra = ownedShortIssues(deck, collIndex, isTracking);
  return { ...legal, issues: [...legal.issues, ...extra] };
}, [deck, collIndex, isTracking, generation]);
```

`legal.isLegal` is preserved. Empty binder ⇒ `extra === []`. Option B keeps a full Jinx list + one owned Fury Rune to **one named rune short** (if the deck’s rune count exceeds 1) **plus one summary**, not ~40 named rows.

### Export / import (C4)

New functions in `lib/collection.ts` (keep `lib/export.ts` deck-only).

**JSON.** Pretty-printed `StoredCollection`. Filename `riftdweller-collection.json`. Do not embed `Card` objects.

**Text.** One printing per line, UTF-8:

```
# Riftdweller collection
# Updated 2026-08-18T12:00:00.000Z

3 Jinx, Demolitionist (OGN #30)
1 Jinx, Demolitionist (VEN #168)
1 Jinx, Demolitionist (OGN #30 a)
1 Recruit (NX) (OGN #272)
1 Loose Cannon (OGN #301)
```

(`2 Fury Rune (OGN #0)` is a `makeCard` default collector, **not** a live number — do not use it as a spec example.)

Grammar (locked). The set token is the **rightmost** ` (SET #<num>[ <variant>])`:

```
line       := qty SP name SP tail
tail       := '(' set SP '#' collector [ SP variant ] ')'   # matched from the end
qty        := [1-9][0-9]*
set        := [A-Za-z0-9]+
collector  := [0-9]+
variant    := \S+          # omitted when card.variant === ""
```

```ts
const TAIL = /\s+\(([A-Za-z0-9]+)\s+#(\d+)(?:\s+(\S+))?\)$/;
// "1 Recruit (NX) (OGN #272)" → name = "Recruit (NX)", set = OGN, collector = 272
```

- `#` and `//` full-line comments and blank lines are ignored.
- Sort: `set_id` → `collector_number` → `variant` → `name`.
- Variant `star` exports as `star` (not `*`). Alt-art `a` as `a`. Rune `r01` as `r01`.
- **Deck text without `(SET #)` is not a collection import.** `3 Jinx, Demolitionist` (builder export) does not match `TAIL` → unknown, skipped. Document this in the modal description and README.

**Parse / resolve** against the current `CardIndex`:

1. Regex-parse with `TAIL` from the end.
2. Find cards whose `normalizeCardName(name)` matches **and** `set_id` equals (case-insensitive) **and** `collector_number === collector` **and** `variant` equals (`""` if omitted).
3. 1 match → that `cardId`. **0 or 2+ matches → skip** (unknown vs ambiguous). Do **not** upsert a guess from `index.byName` insertion order.
4. JSON import uses `isStoredCollection`. A **file** with unknown schema → toast, do not write, do not call `replaceAll`, do not flip `persistLocked`. The live key (v1 or v2) stays as-is.
5. A **valid v1** file (or resolved text) + user-confirmed **Replace** → `replaceAll(incoming)` even if the live key is unsupported. That is the recovery hatch (C-K17). Valid v1 + **Merge** while `persistLocked` → toast, no write (`mergeIn` stays locked).

**Merge vs replace.** `CollectionTransferModal` (shadcn `Dialog`):

- Tabs: Text / JSON. Preview textarea. Copy / Download (export). Paste / file input (import).
- Confirm **Merge** (“Update listed printings, keep the rest”) vs **Replace** (“Wipe the binder and load this file”). While `persistLocked`, Merge is disabled or immediately refused with the unsupported-version toast; Replace stays available and its copy says the current binder could not be read.
- Result toast: `Merged 12 printings, skipped 3 unknown, 1 ambiguous.` / `Replaced collection (84 printings).`
- Unresolved lines never become tokens and never invent ids.
- Qty `100` on a parsed line clamps in the store and shares the 99 toast.

---

## Data Model Changes

No server database. One new client key.

| Key | Storage | Value | Writer |
| --- | --- | --- | --- |
| `riftdweller:cards:v1` | IndexedDB | `CardCacheRecord` | unchanged |
| `riftdweller:decks:v1` | localStorage | `StoredDeck[]` | unchanged |
| `riftdweller:draft:v1` | localStorage | `StoredDeck` | unchanged |
| **`riftdweller:collection:v1`** | **localStorage** | **`StoredCollection`** | **`collectionStore` via `writeCollection`** |

`riftdweller:ui:v1` appears in parent `DESIGN.md` as an optional UI-prefs idea. It is **not** implemented in the live tree (`lib/storage.ts` has no reader). Do not treat it as a live key. Reserved / unimplemented; this wave does not add it.

### Size estimate

| Scenario | Entries | Approx. JSON |
| --- | --- | --- |
| Empty / not tracking | 0 | ~70 B |
| Typical constructed collection (~200 printings) | 200 | ~8–12 KB |
| Full pool, qty 3 each (~1,180 cards) | 1,180 | ~50–70 KB |

Well under the ~5 MB `localStorage` budget. Index rebuild is O(n) with n ≤ 1,180; target < 1 ms. `ownedShortIssues` is O(deck names) ≈ 50; validation budget stays < 5 ms.

### Migration

`schemaVersion: 1` only. Unknown version → `readCollection` returns `unsupported`, `persistLocked = true`, raw key **unchanged** by hydrate or everyday writers. Toast: *“Couldn't read collection (unsupported version).”* A later v2 adds a reader, not a silent overwrite. Do **not** bump the LS key unless a future schema is unreadable in place (`riftdweller:collection:v2`).

The only in-app overwrite of an unsupported live key is C4 **Replace** of a parsed v1 payload (`replaceAll` unlocks, then writes). Clearing site data is the out-of-app hatch.

Clearing the last owned printing writes `{ schemaVersion: 1, updatedAt, owned: [] }` and flips `isTracking` off (only when `!persistLocked`; `clear` itself is locked).

### Hydration stubs

Identical to decks: `stubCard` / `isHydrationStub` / `isNonConstructed(stub) === false`. Until the next `rehydrate`, a stub’s `name` is the id, so it does not roll into `jinx, demolitionist`. After the pool grows that id, `rehydrate` moves the qty into the real name bucket.

---

## Alternatives Considered

### 1. Hang owned counts off `deckStore`

| | On `Deck` object | Sibling fields on `deckStore` | Separate `collectionStore` (chosen) |
| --- | --- | --- | --- |
| Save As | Would snapshot inventory into the cloned list | Would not snapshot, but every `addCard` would dirty/persist the binder path or need a second persist | Isolated autosave |
| `ownedByName` API | Easy to leak `byId` into add-card | Same store, easy to couple | Builder contract is one method |
| Testing | Deck fixtures carry inventory | Every deckStore test needs a collection fixture | C1 is reviewable without UI |

Rejected: user lock plus the dirty/persist coupling. (Inventory on `Deck` would snapshot on Save As; inventory as sibling fields on `deckStore` would still dirty/persist on every `addCard` unless a parallel persist path is invented — at which point it is a second store.)

### 2. Count only by name (no per-printing qty)

Rejected: user lock C-K1. Loses set completion and `(SET #)` export.

### 3. Block `addCard` when unowned

Rejected: user lock C-K2.

### 4. Collection as a modal / tab on `/`

Rejected: user lock C-K3.

### 5. IndexedDB for the binder

Rejected: C-K4. ≤70 KB; match `StoredDeck`.

### 6. Fold `owned-short` into `validateDeck(deck, { collection })`

Rejected: C-K6. Compose in the banner.

### 7. First-qty cliff: (A) accept / (B) started-counting + summary / (C) unique-printings threshold

| | (A) Once tracking, every zone | (B) Started-counting + summary (chosen) | (C) Threshold (e.g. 20 printings) |
| --- | --- | --- | --- |
| Empty binder | Off | Off | Off |
| Own 1 Fury Rune + legal Jinx list | ~40 amber `Own 0 …` rows | One rune short (if 1 < deck runes) + `N cards not in binder` | Still off until threshold |
| Honesty | Accurate but unusable | Honest about what you counted; summary for the rest | Hidden until a magic number |

Chosen **B** (C-K19). (A) blows `LegalityBanner`’s `max-h-16` and contradicts “empty ≠ own zero.” (C) invents a threshold the user did not lock.

### 8. Extract `usePoolBoot` vs slim `CollectionShell` boot

| | Full extract + `bootPromise` no-op | Strict-Mode-safe extract (joinable + per-mount cancelled) | Slim CollectionShell (chosen) |
| --- | --- | --- | --- |
| Builder effect | Rewritten | Rewritten | **Untouched** except five one-line siblings (C1) |
| `/collection` cold start | Shared | Shared | peek + hydrate; EmptyState Retry joins `loadCardPool` |
| SWR on `/collection` | Yes unless filtered | Yes unless filtered | **No** |
| Regression surface | Highest in the wave | Still rewrites the most delicate effect | C2-reviewable without boot archaeology |
| Strict Mode | Broken as originally sketched | Fixable | Collection uses its own `cancelled`; builder effect already safe |

Chosen slim boot (C-K11 / C-K18). A later extract is allowed only as its own PR with a builder-only consumer + Strict Mode test — not folded into C2.

---

## Security & Privacy Considerations

| Threat | Severity | Mitigation |
| --- | --- | --- |
| XSS via imported card names / JSON | Low | `JSON.parse` + `isStoredCollection`; text parse is a rightmost-tail regex; React text binding; no `innerHTML`. |
| Prototype-polluted JSON | Low | `isRecord` rejects arrays; only read `cardId` / `quantity`. |
| Quota exhaustion | Low | `MAX_OWNED_QTY = 99`; `Number.isFinite` guard; `writeCollection` returns `false` and toasts. |
| Shared-machine disclosure | Low | No auth, no PII. README: shared machines see decks **and** the binder. |
| LS at module scope on RSC | Medium | Thin server page; private `localStore()`; hydrate only in `useEffect`. |
| Import replace without confirm | Medium | shadcn `Dialog` required. |
| Silent wipe of future schema | **High** | C-K17. Everyday writers no-op while `persistLocked`. C1 test plants `schemaVersion: 2` and asserts `setQuantity` leaves the raw key. C4 Replace is the explicit unlock; a file with unknown schema still does not write. |
| Proxy / SSRF | n/a | No new endpoints. Preview / `getFilters` / EmptyState Retry use the existing allowlisted proxy. |

No analytics. Images still hotlink RiftScribe CDN.

---

## Observability

No APM. Local-first.

**Client**

- Non-prod `console.debug` for parse failures; do not log the full binder in production.
- Toasts: persist failure, import `Merged N, skipped U unknown, A ambiguous`, unsupported schema, clamp at 99, persistLocked mutation.
- `CollectionStats` is binder health. `LegalityBanner` is deck health, including grouped `owned-short`.

**Error boundary**

`app/error.tsx` already offers “Clear card cache” (IDB only). Do **not** add “Clear collection” there.

**Metrics / alerting** — none.

---

## Testing Strategy

Vitest + jsdom, same as MVP. No Playwright.

### C1 — required

`test/collection.test.ts` (fixtures: `jinxDemoOgn`, `jinxDemoVen`, `jinxRebel`, `looseCannon`, `furyRune`, `tokenBuff`, `happyPathDeck`):

- `buildCollectionIndex`: 2× OGN + 1× VEN Jinx Demo → `byName("jinx, demolitionist") === 3`
- Alt-art of the same name rolls into `byName`, stays distinct in `byId`
- `ownedByName` missing → `0`
- `setOwnedQuantity(..., 0)` omits; `setOwnedQuantity(..., 100)` clamps to 99; `setOwnedQuantity(..., NaN)` omits (no `quantity: NaN`)
- `hydrateCollection` missing id → stub, `isNonConstructed(stub) === false`
- `isTracking([]) === false`
- `ownedShortIssues(tracking=false)` → `[]` for a full Jinx list
- `ownedShortIssues` tracking, own 1 / deck 3 of that name → one named `owned-short` using display name `Jinx, Demolitionist` (not `jinx, demolitionist`)
- `ownedShortIssues` tracking, own 1 Fury Rune + `happyPathDeck()` → **warning, not ~40 named rows**: at most one named rune short + one `"N cards not in binder."` summary. No `Own 0 Jinx…` lines
- `deckNeedByName` counts all five zones

`test/collectionStore.test.ts`:

- `hydrateFromStorage` before any write → empty, `isTracking === false`, `hydrated === true`, `persistLocked === false`
- `setQuantity` then flush 300 ms → LS parses as `StoredCollection`
- `increment` / `decrement` to 0 drops the id
- `rehydrate` resolves a stub without calling `readCollection`
- Importing the store module does **not** read `localStorage`
- Plant `schemaVersion: 2` → `persistLocked`, `setQuantity` / `increment` / `mergeIn` / `clear` leave the raw key unchanged
- Plant `schemaVersion: 2` → `replaceAll([{ cardId: "ogn-030-298", quantity: 1 }])` writes v1 and `persistLocked === false`
- `rehydrate` during an unflushed `increment` does not drop the in-memory qty

`test/storage.test.ts`: `isStoredCollection` happy path; `quantity: 0` / non-finite rejected; `readCollection` result tags for missing / corrupt / unsupported.

### C2 — required

- `applyOwnershipFacet` All / Owned / Missing
- `setCompletion` / `visibilityCards`: hide variants → alt-art leaves owned **and** total; search `"jinx"` does **not** change percents
- `CardTile` collection mode: no `onAdd` → body is not `Add …`, click does not throw, stepper present
- **Builder regression:** clicking a Unit on `/` still calls `addCard` (Testing Library)
- `CollectionShell` under `StrictMode` with a cached peek reaches `ready`
- Smoke: `CollectionShell` renders `EmptyState` when `!ready` and the grid when ready
- Collection `+`/`−` are focusable; no extra keymap asserted

### C3 — required

- Legal happy-path + one named `owned-short` → `bannerState === "warning"`, `isLegal === true`
- Empty collection: happy-path stays `bannerState === "legal"`
- Own 2 OGN + 1 VEN, deck 3× that name → no named short
- Champion + 2 main of same name, own 2 → named short (need 3)
- Own 1 Fury Rune + happy-path deck → warning, **not** 40 amber rows
- `ACTIONABLE_WARNING_CODES.has("owned-short")`
- Increment a printing → already-mounted builder tile badge / row fraction updates (`generation` / `owned` subscription)

### C4 — required

- Round-trip Jinx OGN+VEN
- `(OGN #30 a)` → alt-art id
- `1 Recruit (NX) (OGN #272)` → recruit id, not a parse miss
- `3 Jinx, Demolitionist` (no set) → unknown, skipped
- 2+ card matches → skipped as ambiguous, no upsert
- Toast shape includes unknown + ambiguous counts
- JSON unknown schema refused (toast, no write, `persistLocked` unchanged)
- `mergeIn` upserts when unlocked; `mergeIn` while `persistLocked` is a no-op
- `replaceAll` wipes when unlocked
- Plant `schemaVersion: 2` → confirmed Replace of valid v1 JSON → LS key is the new v1 payload and `persistLocked === false`
- Plant `schemaVersion: 2` → import a file with `schemaVersion: 3` (Replace or Merge) → raw v2 key unchanged, still `persistLocked`
- Qty 100 clamps and toasts via the store

---

## Rollout Plan

Local-first, no production users, **no feature flags**. Order is C1 → C2 → C3 → C4. C4 does **not** depend on C3.

**Rollback:** revert the last PR. C3 revert removes the warning without deleting LS. C2 revert 404s `/collection` but leaves `riftdweller:collection:v1`. C1 revert orphans the key (harmless). Unsupported-schema keys survive C1–C3 because everyday writers never overwrite them; C4 Replace is the only in-app overwrite, and only after confirm.

**Breaking `StoredCollection`:** increment `schemaVersion`, keep a v1 reader. Do not bump the LS key unless the JSON is unreadable in place.

### Performance budgets

| Item | Target |
| --- | --- |
| `buildCollectionIndex` (1,180 entries) | < 1 ms |
| `ownedShortIssues` + `validateDeck` | < 5 ms |
| LS read/write | < 10 ms typical; toast on throw |
| `/collection` paint after IDB hit | first client effect |
| Grid | no virtualize; same default tile count as `/` |

---

## Risks

| Risk | Severity | Mitigation |
| --- | --- | --- |
| First qty ambers every deck name | **High** | C-K19 Option B. C3 fixture: 1 rune + happy-path → summary, not 40 rows. Empty binder still off (C-K5). |
| Unknown schema wiped on next `+` | **High** | C-K17. Everyday writers no-op. Only confirmed `replaceAll` unlocks. C1 plants `schemaVersion: 2`. |
| C2 boot extract regresses `/` (Strict Mode / dropped hydrate) | **High** | C-K11: do **not** extract `usePoolBoot`. Slim CollectionShell boot. Builder effect stays. Joinable crawl + per-mount `cancelled`. C2 Strict Mode test. |
| `CardTile` optional `onAdd` breaks click-to-add on `/` | **High** | Collection is a non-button body; builder path unchanged. C2 Testing Library: click Unit → `addCard`. |
| Overlay badges stale after increment | **High** | C-K16: subscribe to `owned` / `generation`. C3 mounted-tile test. |
| Unflushed qty dropped on SWR | Medium | C-K18: SWR/Refresh call `rehydrate`, not `hydrateFromStorage`. Skip hydrate when `hydrated`. |
| Double crawl `/` + `/collection` | Medium | Session `booted`; Collection does not SWR; `loadCardPoolJoinable`. |
| SSR / module-scope LS | Medium | Thin server page; private `localStore()`; hydrate in `useEffect`. |
| Set completion follows search | Medium | C-K12 / C-K20: `visibilityCards` only. Unit test search does not change %. |
| `Recruit (NX)` import mis-parse | Medium | Rightmost `TAIL` regex. C4 fixture. |
| Ambiguous import writes a guess | Medium | 2+ matches skip. |
| `quantity: NaN` persisted | Low | `Number.isFinite` / `Number.isInteger` in `setOwnedQuantity` and `isStoredCollection`. |
| Stub name ≠ real name until rehydrate | Low | Orphan list; `rehydrate` on pool load. |
| Header overflow at `< sm` | Low | `flex-wrap`; text links. |
| `validateDeck` purity broken | Low | C-K6. Reviewer: `lib/validation.ts` does not import the store. |
| 99-copy clamp | Low | Store toast, shared with import. |

---

## Open Questions

None. The three product forks (printing + name rollup; warn never block; `/collection` route) are user-confirmed 2026-08-18. Remaining technical choices are locked in Key Decisions C-K4–C-K20, including Option B for the first-qty cliff.

---

## References

- [`DESIGN.md`](/home/hermes/riftdweller/DESIGN.md) — MVP architecture, boot order, `StoredDeck`, `ACTIONABLE_WARNING_CODES`, PR 1–10 format
- [`HANDOFF.md`](/home/hermes/riftdweller/HANDOFF.md) §10 — “Collection tracker (owned quantities)”
- Live modules this design extends:
  - [`store/deckStore.ts`](/home/hermes/riftdweller/store/deckStore.ts)
  - [`lib/storage.ts`](/home/hermes/riftdweller/lib/storage.ts) (private `localStore()`)
  - [`lib/validation.ts`](/home/hermes/riftdweller/lib/validation.ts)
  - [`lib/card.ts`](/home/hermes/riftdweller/lib/card.ts) `normalizeCardName` / `stubCard`
  - [`lib/cardPool.ts`](/home/hermes/riftdweller/lib/cardPool.ts) `indexCards`
  - [`lib/id.ts`](/home/hermes/riftdweller/lib/id.ts) — exists; collection must not call it
  - [`components/builder/BuilderShell.tsx`](/home/hermes/riftdweller/components/builder/BuilderShell.tsx) — five deck hydrate/rehydrate sites
  - [`components/builder/EmptyState.tsx`](/home/hermes/riftdweller/components/builder/EmptyState.tsx)
  - [`components/builder/CardBrowser.tsx`](/home/hermes/riftdweller/components/builder/CardBrowser.tsx) `filterAndSortCards`
  - [`components/builder/CardTile.tsx`](/home/hermes/riftdweller/components/builder/CardTile.tsx)
  - [`components/builder/DeckRow.tsx`](/home/hermes/riftdweller/components/builder/DeckRow.tsx)
  - [`components/builder/LegalityBanner.tsx`](/home/hermes/riftdweller/components/builder/LegalityBanner.tsx)
  - [`components/builder/CardPreview.tsx`](/home/hermes/riftdweller/components/builder/CardPreview.tsx) — cache-first `getCard`
  - [`test/fixtures/cards.ts`](/home/hermes/riftdweller/test/fixtures/cards.ts) Jinx reprint pair, `Recruit (NX)`
- RiftScribe pool (2026-08-18): 1,180 cards, sets `OGN` `OGS` `SFD` `UNL` `VEN`

---

## PR Plan

Independently reviewable PRs in the parent [`DESIGN.md`](/home/hermes/riftdweller/DESIGN.md) format. Each leaves `main` **buildable** (`npm run lint` + `npm run typecheck` + `npm test` green). Order is C1 → C2 → C3 → C4. Do not collapse them. Do not extract `usePoolBoot`. C4 does **not** depend on C3.

### C1 / PR 1 — Collection types, storage, and store

- **Title:** `feat: collection types, storage, and collectionStore`
- **Depends on:** none (current `main`)
- **Files:** `types/collection.ts` (new), `lib/collection.ts` (new), `lib/storage.ts` (`COLLECTION_KEY`, `CollectionRead`, `isStoredCollection`, `readCollection`, `writeCollection`; `localStore` stays private), `lib/cardPool.ts` (`loadCardPoolJoinable`, `markSessionBooted` / `isSessionBooted`; swap `BuilderShell`’s existing `loadCardPool` calls to the joinable wrapper), `store/collectionStore.ts` (new), `components/builder/BuilderShell.tsx` (**five** call sites — cached paint, SWR finish, first-run, `handleRetry`, `handleRefresh` — copy `hydrateFromStorage` vs `rehydrate` from the neighboring deck call; `markSessionBooted()` after successful first `setPool` + hydrate), `test/collection.test.ts` (new), `test/collectionStore.test.ts` (new), `test/storage.test.ts` (extend)
- **Description:** Lock C-K1, C-K4, C-K5, C-K7, C-K8, C-K9, C-K10, C-K17, C-K18 (builder half), C-K19 (pure `ownedShortIssues`). Persist `{ cardId, quantity }[]` under `riftdweller:collection:v1`. No `window` / LS at module scope. No `/collection` route, no tile UI, no banner change. `newId()` is not used.
- **DoD:** Tests listed in Testing Strategy C1 are green, including `schemaVersion: 2` raw-key lock and Option B `ownedShortIssues(1 rune, happyPathDeck)`. Builder on `/` still adds cards; `BuilderShell` boot pairing unchanged except the five sibling calls + joinable wrapper.

### C2 / PR 2 — `/collection` binder page and site nav

- **Title:** `feat: /collection binder page and site nav`
- **Depends on:** C1
- **Files:** `app/collection/page.tsx` (new; `metadata.title = "Collection · Riftdweller"`; thin → `<CollectionShell />`), `components/SiteNav.tsx` (new), `components/collection/CollectionShell.tsx` (new; slim boot + `EmptyState` when `!ready`), `components/collection/CollectionHeader.tsx` (new), `components/collection/CollectionBrowser.tsx` (new), `components/collection/CollectionStats.tsx` (new), `components/builder/BuilderHeader.tsx` (`<SiteNav />` replaces `<h1>`), `components/builder/CardTile.tsx` / `CardGrid.tsx` / `CardPreview.tsx` (`onAdd` / `onSetChampion` optional; collection = non-button body + stepper only), `components/builder/DomainPie.tsx` (export `DomainCount` and optionally `CountList`, or accept a documented 15-line duplicate in `CollectionStats`), `components/builder/EmptyState.tsx` (reuse, no rewrite), `test/collection-browser.test.ts` (new), `test/builder-polish.test.tsx` (header / click-to-add regression if it snapshots `<h1>`)
- **Description:** First demoable binder. **Do not** add `hooks/usePoolBoot.ts`. **Do not** rewrite `BuilderShell`’s boot `useEffect`. Slim boot: if pool `ready` / session booted → hydrate collection only if `!hydrated`; else peek + `setPool` (no SWR); empty IDB → `EmptyState`, Retry joins `loadCardPoolJoinable`. Reuse `CardSearch` / `CardFilters` / `CardGrid` / `filterAndSortCards`. Click does not `addCard`. Tile: stepper only (qty includes 0). Facet All / Owned / Missing (per printing). Stats: unique printings / names / `setCompletion(visibilityCards)` / `domainMix` / orphans. No legality banner. No export/import. No `owned-short` on the builder. `getFilters` / `getCard` may hit the proxy like `/`.
- **DoD:** `lint` + `typecheck` + `test` green. `/collection` paints from IDB. Clicking a Unit on `/` still calls `addCard`. Collection body has no `Add …` aria. `StrictMode` + cached peek reaches `ready`. Search does not change set-completion percents. `persistLocked` disables steppers (Import remains reachable for C4 Replace).

### C3 / PR 3 — Builder overlay + `owned-short`

- **Title:** `feat: show owned counts and owned-short warning`
- **Depends on:** C1, C2 (`CardTile` name-row `ownedQty` slot and optional APIs land in C2; do not duplicate)
- **Files:** `lib/validation.ts` (`ACTIONABLE_WARNING_CODES` += `"owned-short"`), `components/builder/LegalityBanner.tsx` (merge `ownedShortIssues`; subscribe to `isTracking` + `index`/`generation`), `components/builder/CardBrowser.tsx` / `CardTile.tsx` (name-row badge when tracking and `ownedByName > 0`; subscribe to `generation`/`owned`), `components/builder/DeckRow.tsx` (`ownedCount`; `owned/in-deck`; `min-w-[2.5rem]`; single-slot always `owned/1`, amber iff `owned < 1`), `components/builder/ZoneMain.tsx`, `ZoneRunes.tsx`, `ZoneLegend.tsx`, `ZoneChampion.tsx`, `ZoneBattlefields.tsx`, `test/validation.test.ts`, `test/collection.test.ts` (banner wiring / mounted-tile update)
- **Description:** Overlay only. `addCard` unchanged. Empty collection ⇒ no badge, no row fraction, no `owned-short`. Option B: named shorts only for started-counting names; one summary for the rest; cap 8 named lines. `isLegal` stays `true`. Display names, not normalized keys.
- **DoD:** Tests in Testing Strategy C3 green, including “own 1 rune + happy-path → warning, not 40 rows” and “increment updates an already-mounted tile.”

### C4 / PR 4 — Collection export/import and README

- **Title:** `feat: collection export/import and README`
- **Depends on:** C2 (UI shell + header). Uses C1 `replaceAll` / `mergeIn`. **Does not depend on C3.**
- **Files:** `lib/collection.ts` (`collectionToJson`, `collectionToText`, `parseCollectionText`, `parseCollectionJson`), `components/collection/CollectionTransferModal.tsx` (new), `components/collection/CollectionHeader.tsx` (Import / Export), `README.md` (Collection section: `/collection`, printing vs name, empty-binder + Option B, LS key, text grammar, rightmost `(SET #)`, “deck text is not a collection import,” merge vs replace, unofficial disclaimer unchanged), `test/collection-export.test.ts` (new)
- **Description:** JSON is `StoredCollection` (ids + qty). Text is `qty name (SET #<num>[ <variant>])` per printing. Rightmost tail regex. 0 or 2+ matches skip. Deck lines without `(SET #)` count as unknown. Import confirm: Merge (upsert listed ids; no-op if `persistLocked`) or Replace (wipe; **unlocks** `persistLocked` then writes). A file with unknown schema toasts and does not write. Toast `Merged N, skipped U unknown, A ambiguous.` Clamp 99 via the store.
- **DoD:** Tests in Testing Strategy C4 green, including `Recruit (NX)`, a no-set deck line, and plant-v2 → Replace v1 JSON → key is v1 and `persistLocked === false`. README documents Option B, the non-import of deck text, and Replace-as-recovery.

**Intentionally not a PR:** wishlist, foil, prices, accounts, multiple binders, blocking adds, constructed cap in the binder, shareable collection URLs, service worker, Playwright, public proxy hardening, `usePoolBoot` extract.
