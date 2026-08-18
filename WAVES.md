# Riftdweller — Post-MVP Improvement Waves

| Field | Value |
| --- | --- |
| **Document** | Wave-plan / roadmap. Each wave is an independently shippable increment. |
| **Author** | Design Doc Writer |
| **Date** | 2026-08-18 |
| **Status** | Draft (revised 2026-08-18 after design review; open questions resolved) |
| **Parents (do not contradict)** | [`HANDOFF.md`](/home/hermes/riftdweller/HANDOFF.md) §10, [`DESIGN.md`](/home/hermes/riftdweller/DESIGN.md) (MVP, shipped), [`COLLECTION.md`](/home/hermes/riftdweller/COLLECTION.md) (C1–C4, shipped) |
| **Audience** | Senior engineers, or `/execute-plan` taking one wave's PR DAG |
| **Product locks** | Inherited from 2026-08-18 user confirmations. Do not reopen. |

This is **not** a single-feature spec. Pick Wave N and implement only that wave. Shipping Wave N without N+1 is a complete product increment.

---

## Overview

Riftdweller is a local-first Riftbound constructed builder (`/` → `BuilderShell`) and binder (`/collection` → `CollectionShell`). MVP + C1–C4 already ship search, five zones, live legality, multi-deck persist, JSON/text export, and a warn-never-block collection overlay. The live app still *feels* like a generic shadcn zinc dashboard with a gold logo dropped on top. HANDOFF §10 still open in these waves: **text import**, **shareable URL** (HANDOFF said short links / query; we use a client hash instead), **official rules-text display** (preview only; no IDB cache), and **mobile quick-add** (Wave 6). **Undo** and **build-from-binder** are post-MVP assessment items, not §10.

This document splits the remaining in-scope work into **six waves**. Wave 1 is identity-only (no new verbs). Waves 2–4 close the highest-leverage feel and function gaps. Wave 5 is the table / power-user kit. Wave 6 is optional later. Nothing in these waves adds accounts, cloud, prices, PWA, foil, multi-binder, sideboard, hard Champion ↔ Legend pairing, or TTS.

---

## Background & Motivation

### What already shipped (do not re-specify)

| Slice | Live surface |
| --- | --- |
| Builder | [`app/page.tsx`](/home/hermes/riftdweller/app/page.tsx) → [`BuilderShell`](/home/hermes/riftdweller/components/builder/BuilderShell.tsx). Mobile **Browse / Deck / Stats** tabs. |
| Binder | [`app/collection/page.tsx`](/home/hermes/riftdweller/app/collection/page.tsx) → [`CollectionShell`](/home/hermes/riftdweller/components/collection/CollectionShell.tsx). |
| Header | [`BuilderHeader`](/home/hermes/riftdweller/components/builder/BuilderHeader.tsx) + [`SiteNav`](/home/hermes/riftdweller/components/SiteNav.tsx) (`next/image` `/logo.png` at `h-20 w-auto`, `aria-label="Riftdweller home"`). [`DeckSwitcher`](/home/hermes/riftdweller/components/builder/DeckSwitcher.tsx) still renders **New / Save / Save As / Delete** as sibling buttons. Cache chip + **Refresh** always visible. |
| Tiles | [`CardTile`](/home/hermes/riftdweller/components/builder/CardTile.tsx) + virtualized [`CardGrid`](/home/hermes/riftdweller/components/builder/CardGrid.tsx) (`ROW_ESTIMATE = 360`, `@tanstack/react-virtual`). Full art **and** name / type / set / energy / domain-dot. |
| Empty zones | One muted sentence each in [`ZoneLegend`](/home/hermes/riftdweller/components/builder/ZoneLegend.tsx), [`ZoneChampion`](/home/hermes/riftdweller/components/builder/ZoneChampion.tsx), [`ZoneMain`](/home/hermes/riftdweller/components/builder/ZoneMain.tsx), [`ZoneRunes`](/home/hermes/riftdweller/components/builder/ZoneRunes.tsx), [`ZoneBattlefields`](/home/hermes/riftdweller/components/builder/ZoneBattlefields.tsx). |
| Preview | [`CardPreview`](/home/hermes/riftdweller/components/builder/CardPreview.tsx) — generic `Dialog`, cache-first `getCard` (DESIGN K22). |
| Legality | [`validateDeck`](/home/hermes/riftdweller/lib/validation.ts) + [`ownedShortIssues`](/home/hermes/riftdweller/lib/collection.ts) concatenated in [`LegalityBanner`](/home/hermes/riftdweller/components/builder/LegalityBanner.tsx). Issues are inert `<li>` text. |
| Export | [`lib/export.ts`](/home/hermes/riftdweller/lib/export.ts) `toText` / `toJson`. **No import.** README: “There is no share URL in this version.” |
| Collection | Qty-by-`card.id`, rollup by `normalizeCardName`, empty binder ⇒ not tracking, `owned-short` amber, `addCard` legality-only. Stats in [`CollectionStats`](/home/hermes/riftdweller/components/collection/CollectionStats.tsx) are raw numbers. |
| Theme | [`app/globals.css`](/home/hermes/riftdweller/app/globals.css) shadcn zinc/oklch. Domain vars `--domain-fury` … `--domain-colorless` already exist. Dark is default (`layout.tsx` `defaultTheme="dark"`). |
| First paint | [`EmptyState`](/home/hermes/riftdweller/components/builder/EmptyState.tsx) still renders `<h1>Riftdweller</h1>`. Favicon is Next.js default [`app/favicon.ico`](/home/hermes/riftdweller/app/favicon.ico). |

Just landed (not in DESIGN.md / COLLECTION.md): `public/logo.png` (~502×192, gold wordmark + cyan/orange card-fan) wired only in `SiteNav`. Logo is the only branded chrome.

### Pain the waves close

1. **Feel gap.** Header wraps (logo `h-20` + Builder + Collection + name + Decks + New + Save + Save As + Delete + Export + cache chip + Refresh). Tiles stack art and a redundant caption. Empty zones and preview are generic. Collection stats do not read as a binder. Cold load is a Geist word, not the mark.
2. **Function gap.** HANDOFF §10 still open: deck *text* import, shareable URL (not short links), rules-text in preview, mobile quick-add (Wave 6). Assessment extras in these waves: undo, build-from-binder, typeahead, compact/print/proxy. Wishlist and compare stay Wave 6.

### Load / size (live facts, 2026-08-18)

- Pool ≈ **1,180** cards, IDB `riftdweller:cards:v1` ≈ 798 KB stripped.
- Default visible grid ≈ **1,026** tiles (virtualized). Tile-height changes are a **high-severity** virtualizer risk (`ROW_ESTIMATE` + `measureElement`).
- A legal list is ~25–40 unique ids. A compact id+qty payload is **≪ 2 KB** encoded. `localStorage` draft/saved stay ID lists.

---

## Inherited locks (do not reopen)

Recorded from user-confirmed 2026-08-18 decisions in DESIGN.md / COLLECTION.md.

| Lock | Production value |
| --- | --- |
| Legend + Chosen Champion sit **outside** the 40 | `CHOSEN_COUNTS_TOWARD_MAIN = false` in [`types/deck.ts`](/home/hermes/riftdweller/types/deck.ts) |
| Battlefields `< 3` | warning (`battlefield-count-low`). `> 3` is an error. Green does **not** require 3 BFs |
| `is_banned` | warning, not error |
| Collection counts | by printing (`card.id`); rollup by `normalizeCardName` |
| Collection vs builder | **warns, never blocks.** `owned-short` amber. `addCard` / `setMainQuantity` stay legality-only |
| Binder route | `/collection`, not a builder tab |
| Empty binder | **not tracking.** First qty must not amber every unowned deck name (C-K19 Option B) |
| Unverifiable Champion ↔ Legend | `tags: []` stays helper text in `ZoneChampion`, not a hard banner |
| No accounts / cloud / multi-binder / foil / condition / prices | in these waves |
| Offline DoD | already-running app + IDB hit. No service worker |
| Text export format | `qty<space>name` via `toText`. **Do not change.** |
| `validateDeck` | legality-pure. Must not import UI or the collection store |

---

## Goals & Non-Goals

### Goals (roadmap)

- Give the live chrome the same identity as `public/logo.png` without a full LoL skin.
- Make empty zones, preview, and legality *actionable*.
- Close remaining I/O: paste a `toText` list (HANDOFF §10), share a URL (HANDOFF §10, implemented as `#d=` not a short link), undo the last deck edit (assessment).
- Let a tracking binder drive an Owned / Short / All browser facet — still never blocking `addCard`.
- Give table players typeahead add, a compact name list, and a print/proxy sheet.

### Non-goals (deferred — do not sneak in)

See [Deferred](#deferred-explicitly-out). In particular: foil/condition, multi-binder, accounts/cloud, prices, hard pairing, PWA/service worker, TTS, sideboard, Playwright/E2E, new routes unless a wave justifies one (none does; share lives on `/`).

### Wave independence rule

Each wave has its own **In / Out**, **Done when**, interfaces, and **PR Plan**. An engineer implements only that wave. Later-wave types (`BinderFacet`, wishlist, compare) must not appear in earlier PRs.

---

## Key Decisions

| # | Decision | Rationale |
| --- | --- | --- |
| W-K1 | **Six waves**, not four or eight. Wave 6 is clearly optional. Collection stats *visual* (progress bars) lives in **Wave 4**, not Wave 1. | Assessment order, adjusted so Wave 1 has no new verbs and Wave 4 is the binder-join increment. Merging 2+3 would mix feel work with parse/encode. Splitting identity into tokens-vs-tiles would ship a half-rebrand. |
| W-K2 | **No feature flags.** Every wave is safe to leave on. Empty binder remains the collection overlay off-switch. | Local-first, no prod cohort. Matches C-K15. |
| W-K3 | **No new App Router routes.** Share URL is a hash on `/`. Print/proxy is `window.print()` + `@media print` from a dialog on `/`. | Parent “single-page (or lightly multi-page)”. Hash is never sent to Next or the proxy (no server log of deck ids). |
| W-K4 | **Dark stays default.** Identity retints `.dark` (and `:root` only enough that a system-light user is not broken). **Domain CSS vars do not change.** | HANDOFF + DESIGN K17. Domain pips are already the color language. |
| W-K5 | **Header collapse, not header deletion.** Visible chrome after Wave 1: logo, Builder / Collection, deck name, **Decks** trigger, **Export**. New / Save / Save As / Delete move **into** `DeckSwitcher`. Cache chip + Refresh collapse into a **PoolStatus** control that is icon-only when the pool is fresh, and expands when stale / offline / refreshing. | Assessment overcrowding list. Save remains one click inside the menu that already owns the saved list. |
| W-K6 | **Logo shrinks to `h-10 sm:h-12`** (`40px` / `48px`). Favicon + `EmptyState` use the card-fan / wordmark. | Live `h-20` (`80px`) is the largest single wrap cause. The mark stays the only brand; it just stops eating a row. |
| W-K7 | **Art-forward tiles = thin overlay.** Drop the below-art caption block. Builder: name overlay on the art. **Collection / `showStepper`:** overlay `name` **and** `set_id #collector` so OGN vs VEN stays readable. Move crown + preview to the **top** edge (offset from banned / energy). Keep stepper, add, long-press. No `captionless` prop — height branches only on `showStepper`. | Name-only overlay would make binder reprints anonymous. Crown/preview live at `bottom-1` today and would sit under the gradient. |
| W-K8 | **Deck text import is name-based and does not silently pick a printing.** Resolve only against constructed, non-hidden printings (`!isNonConstructed` && `!isHiddenVariant(card, false)`). 0 hits → leftover. 1 hit → that id. 2+ remaining (OGN vs VEN Jinx) → leftover + **in-wave candidate picker** (Wave 3). Leftovers carry `section` + `qty` (1 for name-only slots); picker calls `applyLeftoverPick` then drops the row. Do **not** auto-prefer `variant === ""`. 0-qty skipped. Merge rules mirror `addCardToDeck` (qty by name; last-wins single slots). Export format unchanged. | Alt-arts must not create fake ambiguity. This app’s own `toText` reprints must be finishable in Wave 3, not a guaranteed leftover. Silent set-order pick is still a guess. Zone cannot be recovered from `card.type` or from re-parsing `line`. |
| W-K9 | **Share URL = hash `#d=` on `/` only** + versioned compact id+qty payload. Client-only. Consume after the pool is ready. **Share / import** confirm when the hydrated draft is **non-empty** (any zone card) — **not** `dirty`. **Load / New keep today’s `dirty` predicate** (and same-id short-circuit). Listen for `hashchange` / client nav to `/#d=`. Missing ids → `stubCard` / `missing-card`. Apply is a dirty draft; does not `saveDeck`. | Query strings hit the server. `dirty` after hydrate is always false, so a dirty-flag confirm would never run on boot-time share. Over-applying non-empty to Load/New would prompt on every saved-deck switch. |
| W-K10 | **Undo is a single snapshot slot + sonner action, not a command stack.** Snapshot `toStoredDeck(previous)` **before** a successful in-scope mutation; keep the slot only if the mutation succeeded. `applyStored` does **not** capture. Shift-add: one pre-loop snapshot in `handleAdd` only — no `addCardMany`; `addCard` itself never captures. Scope: successful add/remove/qty/legend/champion/BF, `newDeck`, `loadDeck`, import apply, share apply. **Not** rename, notes, save, saveAs, deleteSaved, or collection. | Post-mutation `get().deck` is the new state — capturing after would make Undo a no-op. |
| W-K11 | **Clickable legality is a `BrowserCommand` mapper, not a `validateDeck` change.** New pure `lib/browserCommand.ts`. `CardBrowser` accepts an external intent. Banner / empty-zone clicks dispatch it. `validateDeck` still has no UI import. | Parent C-K6 / DESIGN validation purity. |
| W-K12 | **Builder Owned / Short / All is hidden until `isTracking`.** Facet is by **name** rollup (Owned = `ownedByName > 0`; Short = `deckNeedByName > ownedByName` for names in the open deck). Empty Short ⇒ empty grid, not “all unowned cards.” `addCard` unchanged. | Empty binder is the off-switch. Short is “fix this list,” not “browse the whole pool you don’t own.” |
| W-K13 | **Import / Share do not add header buttons.** Wave 3 extends `ExportModal` into a transfer dialog (Export / Import / Share tabs), matching [`CollectionTransferModal`](/home/hermes/riftdweller/components/collection/CollectionTransferModal.tsx). | Wave 1 just collapsed the header. Do not re-overcrowd it. |
| W-K14 | **Print / proxy stays on `/`.** `window.print()` + `@media print` hiding chrome. No `/print` route. | W-K3. Print CSS is enough for a 3×3 image sheet. |
| W-K15 | **TTS stays deferred.** Community importers exist (Piltover Archive “copy to TTS”, unofficial toolkits) but there is **no stable public Riftbound object schema** this repo can emit without guessing a third-party contract. | Prompt: if unknown, keep deferred. |
| W-K16 | **Tests stay Vitest.** Each wave that adds parse / encode / mapping gets unit tests under [`test/`](/home/hermes/riftdweller/test/). Visual waves add RTL class/aria assertions in the existing [`builder-polish.test.tsx`](/home/hermes/riftdweller/test/builder-polish.test.tsx) style. **No Playwright.** | DESIGN K16 / COLLECTION deferred E2E. |
| W-K17 | **Waves 1–4 must not regress** `< md` Browse / Deck / Stats in `BuilderShell`. Collection page has **no** Browse/Stats tabs today (live `CollectionShell` stacks). Do not add collection mobile tabs in these waves. Dedicated mobile quick-add is Wave 6. | Prompt lock. |

---

## Proposed Design

### Wave map

```mermaid
flowchart LR
  W1["Wave 1 · Identity"] --> W2["Wave 2 · Builder feel"]
  W1 --> W3["Wave 3 · List I/O"]
  W1 --> W4["Wave 4 · Binder join"]
  W1 --> W5["Wave 5 · Table kit"]
  W4 --> W6["Wave 6 · Optional"]
  W5 --> W6
```

Waves 2, 3, 4, and 5 are **parallel after Wave 1**. Wave 4’s facet is **local state** and compiles after Wave 1 with no `BrowserCommand` import. Wave 5 depends on Wave 1 only (ExportModal merge with W3-P4 is integration, not a compile gate). If Wave 2 is already shipped, an `owned-short` click can still only search the name — it does **not** set the Short facet (that would leak `BinderFacet` into Wave 2). Players switch All / Owned / Short by hand.

```mermaid
flowchart TB
  subgraph Chrome["Visible chrome after Wave 1"]
    Logo["logo.png h-10/h-12"]
    Nav["Builder · Collection"]
    Name["deck name"]
    Decks["Decks ▾  ← New/Save/Save As/Delete"]
    Export["Export"]
    Pool["PoolStatus  ← chip+Refresh"]
  end
  subgraph Later["Added without new header buttons"]
    Transfer["Export modal → Export / Import / Share"]
    Facet["Browser: All / Owned / Short"]
    Typeahead["Deck panel typeahead"]
  end
  Export --> Transfer
```

---

## Wave 1 — Identity

**Promise:** The app looks like Riftdweller, not a zinc dashboard with a sticker on it.

**Done when:** Dark surfaces use the logo’s gold / ember / void tokens; the header is one row on `lg` (logo, nav, name, Decks, Export, compact pool); first paint and the tab icon show the mark; grid tiles are art-forward (no below-art caption block; collection overlay includes set #). No new player verbs.

### In

- CSS tokens + dark retint from `public/logo.png`.
- `SiteNav` logo shrink; favicon / app icon from the card-fan.
- `EmptyState` wordmark → logo image.
- Header collapse (W-K5, W-K6).
- Art-forward `CardTile` + `CardGrid` estimate update (W-K7).
- Loading skeleton caption bars dropped to match tiles.

### Out

- New features (import, share, undo, facets, preview rewrite, empty silhouettes).
- Collection stats bars (Wave 4).
- New header buttons.
- Light-theme “gold skin.” Light stays readable zinc.
- Changing `--domain-*`.
- Changing add / long-press / crown / stepper behavior.

### Files

| File | Change |
| --- | --- |
| [`app/globals.css`](/home/hermes/riftdweller/app/globals.css) | New `--rift-*` tokens; retint `.dark` `--background` / `--card` / `--primary` / `--ring` / `--accent` |
| [`app/layout.tsx`](/home/hermes/riftdweller/app/layout.tsx) | `icons` metadata if using `app/icon.png` |
| [`app/favicon.ico`](/home/hermes/riftdweller/app/favicon.ico) / new `app/icon.png` | Replace Next default |
| [`public/logo.png`](/home/hermes/riftdweller/public/logo.png) | Source for crop; do not replace the wordmark file |
| [`components/SiteNav.tsx`](/home/hermes/riftdweller/components/SiteNav.tsx) | `h-10 sm:h-12`; slightly tighter `gap` |
| [`components/builder/BuilderHeader.tsx`](/home/hermes/riftdweller/components/builder/BuilderHeader.tsx) | Pull New/Save/… out; replace chip+Refresh with `PoolStatus` |
| [`components/builder/DeckSwitcher.tsx`](/home/hermes/riftdweller/components/builder/DeckSwitcher.tsx) | Host New / Save / Save As / Delete inside the Decks menu |
| [`components/builder/EmptyState.tsx`](/home/hermes/riftdweller/components/builder/EmptyState.tsx) | **W1-P2 only:** logo image + skeleton without caption bars |
| [`components/builder/CardTile.tsx`](/home/hermes/riftdweller/components/builder/CardTile.tsx) | Overlay caption (name; + set # on stepper); owned badge on art; crown/preview moved to top |
| [`components/builder/CardGrid.tsx`](/home/hermes/riftdweller/components/builder/CardGrid.tsx) | `ROW_ESTIMATE` branches on `showStepper` only (existing `measure` dep) |
| [`test/builder-polish.test.tsx`](/home/hermes/riftdweller/test/builder-polish.test.tsx) | EmptyState logo / no `h1` word; `cacheChipLabel` still covered |

`CollectionHeader` inherits `SiteNav` — no extra work beyond the shared nav.

### Tokens (normative)

Logo read (2026-08-18): gold wordmark `#E8B423` → `#C48912`, ember fire `#FF6A1A`, cyan card-back `#22D3EE`, void/compass `#6D28D9` / `#C026D3`, black field.

```css
/* app/globals.css — add beside existing --domain-* */
:root {
  --rift-gold: #e8b423;
  --rift-gold-deep: #c48912;
  --rift-ember: #ff6a1a;
  --rift-void: #6d28d9;
  --rift-cyan: #22d3ee;
}

.dark {
  --background: oklch(0.13 0.018 265);
  --foreground: oklch(0.97 0.01 95);
  --card: oklch(0.17 0.02 265);
  --card-foreground: oklch(0.97 0.01 95);
  --popover: oklch(0.17 0.02 265);
  --primary: oklch(0.78 0.14 85);            /* gold */
  --primary-foreground: oklch(0.18 0.04 85);
  --accent: oklch(0.22 0.04 280);             /* void wash */
  --accent-foreground: oklch(0.96 0.02 95);
  --ring: oklch(0.72 0.14 85);
  --muted: oklch(0.22 0.02 265);
  --muted-foreground: oklch(0.72 0.02 265);
  --border: oklch(0.78 0.08 85 / 18%);
  --input: oklch(1 0 0 / 12%);
}

@theme inline {
  --color-rift-gold: var(--rift-gold);
  --color-rift-ember: var(--rift-ember);
  --color-rift-void: var(--rift-void);
  --color-rift-cyan: var(--rift-cyan);
}
```

Keep `--domain-fury` … `--domain-colorless` **exactly** as they are (`#e11d48`, `#22c55e`, `#3b82f6`, `#f97316`, `#a855f7`, `#eab308`, `#94a3b8`). Zone accents already use Tailwind color utilities (`border-amber-500/55`, `border-violet-500/55`, `border-teal-500/55`) — leave those in Wave 1; Wave 2 silhouettes reuse them.

`:root` (light) stays near current zinc. Only add `--rift-*` there so a stray `bg-rift-gold` works.

### Header after collapse

```
[logo] Builder  Collection  |  [deck name]  [Decks ▾]          [Export]  [PoolStatus]
                                      └ New / Save / Save As / Delete
                                      └ saved list (existing)
```

`DeckSwitcher` menu structure:

```
Unsaved pip (stays outside, as today)
Decks ▾
  New
  Save
  Save As…
  Delete          (disabled when !activeSavedId)
  ────────
  Saved decks     (existing list + check)
```

Dialogs (Save As, dirty-replace, delete) stay in `DeckSwitcher`. Do not move them to the header.

`PoolStatus` (new helper in `BuilderHeader.tsx`, same file as `cacheChipLabel`):

- **Fresh + online:** icon-only `Button variant="ghost" size="icon-sm"` (`Database` or `Layers`), `aria-label="Card pool, N cards, cached …"`. Click opens a `DropdownMenu`: age, count, **Refresh**.
- **Stale / offline / `refreshFailed` / `refreshing`:** same control but with the existing `cacheChipLabel` text (so “Fetching 400/1180” and “Offline · cached 3h ago” remain visible). Refresh is the menu item; while `refreshing`, the icon spins (today’s `RefreshCw`).
- Keep exporting `cacheChipLabel` / `formatCacheAge` — [`test/builder-polish.test.tsx`](/home/hermes/riftdweller/test/builder-polish.test.tsx) already asserts them.

`--builder-chrome` is set from `chromeRef.offsetHeight` in `BuilderShell`. Shrinking the logo and dropping five buttons **must** lower this; `CardGrid` / `DeckPanel` already consume `var(--builder-chrome, 8rem)`. No API change.

### Tiles (W-K7)

```tsx
// CardTile — below-art caption block is gone when src exists.
// Crown + preview move to the TOP of the art so they do not sit under the name gradient.
<div className="relative aspect-[5/7] bg-muted">
  {src ? <img src={src} alt="" loading="lazy" className="size-full object-cover" /> : /* existing placeholder */}
  {/* banned: top-1 left-1 (unchanged). energy: top-1 right-1 (unchanged). */}
  {/* crown: top-8 left-1 (below banned). preview: top-8 right-1 (below energy). */}
  {src ? (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 flex items-end gap-1 bg-gradient-to-t from-black/80 to-transparent px-1.5 pb-1.5 pt-8">
      <div className="min-w-0 flex-1">
        <div className="truncate text-[11px] font-medium text-white">{card.name}</div>
        {showStepper ? (
          <div className="truncate text-[10px] text-white/80">
            {card.set_id} #{card.collector_number}
            {card.variant ? ` ${card.variant}` : ""}
          </div>
        ) : null}
      </div>
      {ownedQty != null && ownedQty > 0 && !showStepper ? (
        <Badge variant="secondary" className="shrink-0" title={`Own ${ownedQty}`}>{ownedQty}</Badge>
      ) : null}
    </div>
  ) : (
    /* today's name / type / domain chip placeholder */
  )}
</div>
{/* no below-art p-2 caption when src exists. stepper stays below the art. */}
```

No `captionless` prop. Overlay copy branches on the existing `showStepper` flag (collection already passes it). `title={`${card.name} · ${card.set_id} #${card.collector_number}`}` on the `<article>` for hover.

Invariants (regression-sensitive):

| Surface | Must still work |
| --- | --- |
| Builder body | `role="button"` `aria-label={Add ${name}}` `onAdd` / shift-add |
| Long-press + magnifier | preview (now top-right of art) |
| Unit crown | hover / focus / `@media (hover:none)` visible; **top-left below banned**, not under the name |
| Collection | body **not** a button; stepper **below** art; overlay shows **name + set #** |
| Virtualizer | `useLayoutEffect` already remasures on `showStepper`. Height only branches on that flag — do not add a captionless dep |

```ts
// CardGrid.tsx
const ROW_ESTIMATE_ART = 292;      // 5/7 art + gaps; no below-art block
const ROW_ESTIMATE_STEPPER = 336;  // + stepper row (~44px)
estimateSize: () => (showStepper ? ROW_ESTIMATE_STEPPER : ROW_ESTIMATE_ART),
```

Prefer a slight **over**-estimate; `measureElement` corrects. Under-estimate ⇒ overlapping rows (high severity). Manual scroll check at 2 / 3 / 4 columns.

### Favicon / first paint

- Crop the **card-fan** from `logo.png` to a square (`public/icon-rift.png` or `app/icon.png` 32 / 180). Next 15 App Router picks up `app/icon.png` automatically; replace `app/favicon.ico`.
- `EmptyState` (**W1-P2 owns this file end-to-end**): `<Image src="/logo.png" alt="Riftdweller" width={502} height={192} className="h-16 w-auto" priority />` instead of `<h1>Riftdweller</h1>`. Keep `loadingCopy` / progress / Retry. In the **same PR**, drop the two skeleton caption bars (`aspect-[5/7]` only) so first paint matches art-forward tiles. W1-P4 does **not** touch `EmptyState.tsx`.

### Risks (Wave 1)

| Risk | Sev | Mitigation |
| --- | --- | --- |
| Virtualizer overlap / jumpy scroll after tile height change | **High** | New estimates + existing `measureElement`; manual check at `sm/md/lg/xl` (matches `useGridColumns`) |
| Collection stepper or crown clipped by overlay | **High** | Overlay is `pointer-events-none`; stepper stays outside the art; crown/preview move to the **top** edge |
| Header still wraps on `md` (768–1023 split) | Med | Logo `h-10`; pool icon-only when fresh; do not hide deck name |
| Light theme unreadable gold | Med | Only retint `.dark`; `:root` stays zinc |
| `next/image` on EmptyState during blocking fetch | Low | Local `/logo.png`, no optimizer remote |

### Wave 1 PR Plan

| PR | Title | Depends | Files | Change |
| --- | --- | --- | --- | --- |
| **W1-P1** | Tokens: rift palette on dark | — | `app/globals.css` | Add `--rift-*`, retint `.dark`. No component edits. Visual smoke: domain pips unchanged. |
| **W1-P2** | Mark: favicon + EmptyState logo + skeleton | W1-P1 optional | `app/icon.png`, `app/favicon.ico`, `app/layout.tsx`, `EmptyState.tsx`, `test/builder-polish.test.tsx` | First paint is the mark. Drop skeleton caption bars. Assert no `h1` “Riftdweller”; progress/Retry still present. **Sole EmptyState editor.** |
| **W1-P3** | Header collapse into Decks + PoolStatus | — | `SiteNav.tsx`, `BuilderHeader.tsx`, `DeckSwitcher.tsx` | W-K5/K6. `cacheChipLabel` tests stay green. |
| **W1-P4** | Art-forward CardTile + virtualizer estimates | — | `CardTile.tsx`, `CardGrid.tsx` | W-K7. Does **not** edit `EmptyState.tsx`. Do **not** land without a local grid scroll check. |

W1-P3 / P4 are parallel after or beside P1. P2 is the only `EmptyState` PR. P1 first if any PR wants `bg-rift-gold`.

---

## Wave 2 — Builder feel

**Promise:** Empty zones teach the five-part list, preview feels like a card, and the banner is a control surface.

**Done when:** Each empty zone shows a silhouette in that zone’s accent; clicking it focuses the browser on the matching type. `CardPreview` is a larger lightbox (art + rules + flavor + stats). Each banner issue is a button that applies a `BrowserCommand`. Mobile issue-click switches the pane to **Browse**. `validateDeck` is untouched.

### In

- Empty-zone silhouettes + click → browser intent.
- Richer `CardPreview` (still cache-first, K22).
- Clickable legality via `lib/browserCommand.ts`.
- Lift just enough browser state to accept an external intent.

### Out

- Import / share / undo (Wave 3).
- Owned / Short facet (Wave 4). **Do not** add `binderFacet` (or any Wave 4 type) to `BrowserCommand`.
- Persisting detail `description` into IDB (later “cache rules text”).
- Preview prev/next carousel.
- New routes.

### Files

| File | Change |
| --- | --- |
| new `lib/browserCommand.ts` | Pure `issueToBrowserCommand` + `BrowserCommand` type |
| new `components/builder/ZoneEmpty.tsx` | Shared silhouette |
| `ZoneLegend.tsx` `ZoneChampion.tsx` `ZoneMain.tsx` `ZoneRunes.tsx` `ZoneBattlefields.tsx` | Replace `<p className="text-xs text-muted-foreground">` with `ZoneEmpty` |
| `CardPreview.tsx` | Wider lightbox |
| `LegalityBanner.tsx` | **W2-P1:** add optional `onIssueActivate?: (cmd: BrowserCommand) => void` and **ignore it** (issues stay `<li>`). **W2-P3:** turn issues into buttons that call it. |
| `CardBrowser.tsx` / `CardSearch.tsx` | Accept `intent` + consume |
| `BuilderShell.tsx` | **W2-P1 owns intent plumbing:** `intent` state, `onIntentConsumed`, `setPane("browse")` when `!mdUp`, pass `onEmptyCommand` into `DeckPanel` and `onIssueActivate` into `LegalityBanner` |
| `DeckPanel.tsx` | `onEmptyCommand` prop (wired in P1; used by silhouettes in P2) |
| new `test/browser-command.test.ts` | Mapper table |

### `BrowserCommand` (normative)

```ts
// lib/browserCommand.ts
import type { ValidationIssue } from "@/types/deck";

/**
 * CardBrowser can apply query, Type facet, showTokens, and focus the search input.
 * It cannot scroll deck zones. Do not add zone focus or factions — live validateDeck
 * attaches cardIds (not cardNames) on most codes, and filterAndSortCards already
 * matches name OR id.
 */
export interface BrowserCommand {
  query?: string;            // cardNames?.[0] ?? cardIds?.[0]
  types?: string[];          // replaces the Type facet (OR within)
  showTokens?: boolean;
}

function q(issue: ValidationIssue): string | undefined {
  return issue.cardNames?.[0] ?? issue.cardIds?.[0];
}

export function issueToBrowserCommand(issue: ValidationIssue): BrowserCommand | null {
  switch (issue.code) {
    case "missing-legend":
    case "legend-not-legend":
      return { types: ["Legend"], query: q(issue) };
    case "missing-champion":
    case "champion-not-unit":
      return { types: ["Unit"], query: q(issue) };
    case "main-count":
      return { types: ["Unit", "Spell", "Gear"] };
    case "rune-count":
      return { types: ["Rune"] };
    case "battlefield-count-low":
    case "battlefield-count-high":
      return { types: ["Battlefield"], query: q(issue) };
    case "battlefield-duplicate":
    case "copy-limit-main":
    case "wrong-zone":
    case "domain-identity":
    case "banned-card":
    case "champion-tag-mismatch":
    case "missing-card":
      return { query: q(issue) };
    case "token-in-deck":
      return { query: q(issue), showTokens: true };
    case "owned-short":
      // Named lines have cardNames. Summary / overflow lines have neither —
      // omit query (do not invent binderFacet; Wave 4 facet is local).
      return q(issue) ? { query: q(issue) } : null;
    default:
      return q(issue) ? { query: q(issue) } : null;
  }
}
```

**Do not** add `cardNames` to issues that lack them today. Live `validateDeck` sets `cardIds` only on `domain-identity`, `banned-card`, `wrong-zone`, `token-in-deck`, `battlefield-duplicate`, `legend-not-legend`, `champion-not-unit`, `missing-card`; `cardNames` on `copy-limit-main` and named `owned-short`; neither on `champion-tag-mismatch` or `owned-short` summaries. `q()` covers both. `filterAndSortCards` already matches name **or** id.

`validateDeck` / `ownedShortIssues` stay as they are. No `factions` field — `domain-identity` searches the offending card id, which is enough.

### Wiring (no third Zustand store)

```mermaid
sequenceDiagram
  participant Z as ZoneEmpty / LegalityBanner
  participant S as BuilderShell
  participant B as CardBrowser
  participant I as CardSearch input

  Z->>S: onCommand(BrowserCommand)
  S->>S: setIntent(cmd); if !mdUp setPane browse
  S->>B: intent={cmd}
  B->>B: apply types/query/showTokens; nonce++
  B->>I: focus search input
  B->>S: onIntentConsumed()
```

`CardBrowser` today owns `query` / `filters` internally. Add:

```ts
export function CardBrowser({
  cards, onAdd, onPreview, onSetChampion,
  intent,
  onIntentConsumed,
}: {
  /* existing */
  intent?: BrowserCommand | null;
  onIntentConsumed?: () => void;
}) {
  // useEffect: if intent, patch query/filters, focus the search input via ref, then onIntentConsumed()
}
```

`CardSearch` gains `inputRef` (or `id="card-search"` + `document.getElementById` — prefer a forwarded ref).

Zones need a click handler. **Do not** import `useDeckStore` into a new global intent store. Pass `onEmptyCommand` from `BuilderShell` → `DeckPanel` → zones. Empty silhouette commands:

| Zone | Command |
| --- | --- |
| Legend | `{ types: ["Legend"] }` |
| Champion | `{ types: ["Unit"] }` |
| Main | `{ types: ["Unit", "Spell", "Gear"] }` |
| Runes | `{ types: ["Rune"] }` |
| Battlefields | `{ types: ["Battlefield"] }` |

### `ZoneEmpty`

```tsx
export function ZoneEmpty({
  label,
  hint,
  accentClass, // e.g. "border-amber-500/40 text-amber-400"
  landscape,
  onActivate,
}: {
  label: string;
  hint: string;
  accentClass: string;
  landscape?: boolean;
  onActivate: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onActivate}
      className={cn(
        "flex w-full flex-col items-center justify-center gap-1 rounded-lg border border-dashed p-3 text-center",
        landscape ? "aspect-[16/9]" : "aspect-[5/7] max-h-36",
        accentClass,
      )}
    >
      {/* lucide already imported by the zone: Sparkles / Crown / Swords / Hexagon / Map */}
      <span className="text-xs font-medium">{label}</span>
      <span className="text-[11px] text-muted-foreground">{hint}</span>
    </button>
  );
}
```

Copy (replace the live one-liners):

| Zone | Label / hint |
| --- | --- |
| Legend | “No Legend” / “Add a Legend from the browser.” |
| Champion | “No Chosen Champion” / “Crown a Unit, or browse Units.” |
| Main | “Main is empty” / “Click a Unit, Spell, or Gear.” |
| Runes | “No Runes” / “Add Runes from the browser.” |
| Battlefields | “No Battlefields” / “Add up to 3 (3 typical).” |

Keep pairing helper text in `ZoneChampion` when a champion *is* set and `matchChosenChampion === "unknown"`.

### Preview lightbox

Keep the `Dialog` + cache-first `getCard` (DESIGN K22). Changes only in `CardPreview.tsx`:

- `sm:max-w-3xl` (today `sm:max-w-lg`).
- Art column `sm:grid-cols-[minmax(0,16rem)_1fr]` using `image_thumb.large ?? image`.
- Stats as a 3-cell grid (Energy / Might / Power), not one muted sentence.
- Keywords as `Badge` chips (already conditionally rendered as a comma list).
- Show `flavor_text` when the detail fetch returns it, in italic muted.
- Domain pips stay.
- “Add to deck” footer unchanged (omitted on `/collection`).
- **Do not** write detail fields back into the IDB pool (that is the later “cache rules text” item).

### Banner (split across P1 / P3)

**W2-P1** adds the prop so `BuilderShell` can pass it without a type error. Issues stay inert `<li>`:

```tsx
export function LegalityBanner({
  className,
  onIssueActivate,
}: {
  className?: string;
  onIssueActivate?: (cmd: BrowserCommand) => void;
}) {
  // P1: do not call onIssueActivate. Render today's <li>{issue.message}</li>.
}
```

**W2-P3** is the only PR that turns issues into buttons (still does **not** edit `BuilderShell`):

```tsx
<button
  type="button"
  className="text-left underline-offset-2 hover:underline"
  onClick={() => {
    const cmd = issueToBrowserCommand(issue);
    if (cmd) onIssueActivate?.(cmd);
  }}
>
  {issue.message}
</button>
```

Keep `role="status"` / `aria-live="polite"` on the container. `max-h-16` overflow stays (C-K19).

### Risks (Wave 2)

| Risk | Sev | Mitigation |
| --- | --- | --- |
| Intent effect fights the user’s in-progress filter edits | Med | Consume-once (`onIntentConsumed` clears parent state); do not keep a sticky controlled filter |
| Mobile user clicks a banner issue and stays on Deck tab | **High** | `BuilderShell` forces `pane === "browse"` |
| `validateDeck` grows a UI import | **High** | Mapper lives in `lib/browserCommand.ts`; PR checklist: `validation.ts` diff is empty |
| Preview dialog overflow on phone | Med | `max-h-[90dvh] overflow-y-auto` on `DialogContent` |

### Wave 2 PR Plan

| PR | Title | Depends | Files | Change |
| --- | --- | --- | --- | --- |
| **W2-P1** | `BrowserCommand` + intent plumbing | — | `lib/browserCommand.ts`, `CardBrowser.tsx`, `CardSearch.tsx`, `BuilderShell.tsx`, `DeckPanel.tsx` (`onEmptyCommand` prop only), `LegalityBanner.tsx` (optional `onIssueActivate` only; issues stay `<li>`), `test/browser-command.test.ts` | Mapper (`query = cardNames?.[0] ?? cardIds?.[0]`). `BuilderShell` holds `intent`, forces Browse on `< md`, passes consume callbacks. Banner prop exists but is ignored. `validation.ts` diff empty. |
| **W2-P2** | Empty-zone silhouettes | W2-P1 | `ZoneEmpty.tsx`, five `Zone*.tsx`, `DeckPanel.tsx` | Click → existing `onEmptyCommand`. **Do not** re-plumb `BuilderShell`. Pairing helper untouched. |
| **W2-P3** | Clickable `LegalityBanner` | W2-P1 | `LegalityBanner.tsx` only | Issues become buttons calling `onIssueActivate`. **Do not** edit `BuilderShell`. |
| **W2-P4** | CardPreview lightbox | — | `CardPreview.tsx` | Visual only; K22 behavior unchanged. |

W2-P4 is independent of P1–P3.

---

## Wave 3 — List I/O

**Promise:** Paste a list, send a link, undo the last deck edit.

**Done when:** A player can import this app’s own `toText` (including `3 Jinx, Demolitionist`) and finish reprints via an **in-wave candidate picker**; copy a `/#d=` URL that survives refresh, hydrates after the pool is ready, and reacts to `hashchange`; and Undo the last in-scope mutation from a toast (snapshot taken **before** the mutation). Export format is bit-identical. Header still has one Export button.

### In

- `parseDeckText` / leftover review UI.
- Optional JSON import of a Riftdweller `toJson` / `StoredDeck` payload (lossless ids).
- Share encode/decode + boot consume on `/`.
- Single-slot undo + sonner action.
- `ExportModal` becomes Export / Import / Share.

### Out

- Changing `toText` / `toJson`.
- Short links / server.
- Collection import changes.
- Full undo stack / redo.
- Undo on collection steppers.
- New routes.
- TTS.

### Files

| File | Change |
| --- | --- |
| new `lib/import.ts` | `parseDeckText`, `parseDeckJson` — keep [`lib/export.ts`](/home/hermes/riftdweller/lib/export.ts) write-only |
| new `lib/share.ts` | `encodeShare` / `decodeShare` / size helpers |
| [`store/deckStore.ts`](/home/hermes/riftdweller/store/deckStore.ts) | `applyStored`, `undoSlot`, `capture` / `undo` (no `pushUndo`) |
| [`components/builder/ExportModal.tsx`](/home/hermes/riftdweller/components/builder/ExportModal.tsx) | Tabs: Text export, JSON export, Import, Share. Keep a Print entry if W5-P3 already added one |
| [`components/builder/DirtyReplaceDialog.tsx`](/home/hermes/riftdweller/components/builder/DirtyReplaceDialog.tsx) | Shared shell; **caller supplies `open` and copy**. Load/New use `dirty`; import/share use non-empty |
| [`components/builder/BuilderShell.tsx`](/home/hermes/riftdweller/components/builder/BuilderShell.tsx) | `consumeShareHash` after pool ready + `hashchange` listener. `handleAdd` is the **only** add-path snapshot |
| [`components/builder/DeckSwitcher.tsx`](/home/hermes/riftdweller/components/builder/DeckSwitcher.tsx) | Use shared dirty-replace dialog; copy no longer says “cannot be undone” |
| [`lib/storage.ts`](/home/hermes/riftdweller/lib/storage.ts) | Reuse `hydrateDeck`, `toStoredDeck`, `isStoredDeck` — no new LS key |
| [`README.md`](/home/hermes/riftdweller/README.md) | Replace “There is no share URL in this version.” |
| new `test/import.test.ts`, `test/share.test.ts` | Parse / encode tables |
| [`test/deckStore.test.ts`](/home/hermes/riftdweller/test/deckStore.test.ts) | Undo slot + import apply |

### Text import (W-K8)

Mirror `toText` ([`lib/export.ts`](/home/hermes/riftdweller/lib/export.ts) lines 38–77):

```
# name
# Updated …

// Legend
Loose Cannon

// Chosen Champion
Jinx, Rebel

// Main Deck (40)
3 Jinx, Demolitionist
…

// Rune Deck (12)
6 Fury Rune

// Battlefields
Altar to Unity

// Notes
…
```

Parser rules (lock):

1. Ignore blank lines. Full-line `#` and `//` comments that are **not** known section headers are ignored. Known headers: `// Legend`, `// Chosen Champion`, `// Main Deck…`, `// Rune Deck…`, `// Battlefields`, `// Notes` (prefix match, case-sensitive as exported).
2. Leading `# ` line 1 → deck name (optional). `# Updated ` is ignored.
3. Default section if no header yet: **Main** (so a bare `3 Jinx, Demolitionist` paste still works).
4. Legend / Champion / Battlefield lines are **name-only** (no qty). A leading `1 ` is tolerated and stripped.
5. Main / Rune lines: `^(0|[1-9][0-9]*)\s+(.+)$`. Qty `0` → skip (collection lesson). Qty `> 99` → leftover (`qty`). Qty `4` of a Main name is **kept** (not leftover); `validateDeck` later emits `copy-limit-main`.
6. Notes section: remaining raw lines joined, trimmed.
7. Resolve against **constructed, non-hidden** printings only:
   ```ts
   function constructedPrintings(index: CardIndex, name: string): Card[] {
     const list = index.byName.get(normalizeCardName(name)) ?? [];
     return list.filter((c) => !isNonConstructed(c) && !isHiddenVariant(c, false));
   }
   ```
   - **1** card → that id. (`Fury Rune`, unique legends, unique BFs.)
   - **0** → leftover `{ line, name, reason: "unknown" }`.
   - **2+** → leftover `{ line, section, qty, name, reason: "ambiguous", candidates }` (OGN vs VEN `Jinx, Demolitionist`). **Do not** auto-prefer `variant === ""` or lowest `set_id`.
   Alt-arts (`variant === "a" | "star" | "sp*"`) are hidden by `isHiddenVariant(card, false)` and **do not** create ambiguity.
   Every leftover (including unknown / bad-line / qty) records the parser’s **current `section`** and **`qty`** (`1` on name-only Legend / Champion / BF lines). `line` is display-only.
8. Do not call `addCardToDeck` during parse. Build a `StoredDeck` (new `newId()`, `createdAt = updatedAt = now`) plus leftovers, using the merge rules below. The UI applies via `applyStored`.

**Section routing.** Headers decide the zone. A Legend-type name pasted in the default **Main** section goes to `main[]` (later `wrong-zone`), not `legendId`. Do not infer zone from `card.type`.

**Merge rules** (mirror [`addCardToDeck`](/home/hermes/riftdweller/lib/deck.ts) **without** rejecting over-count / full zones — leave that to `validateDeck`):

| Section | Multiple lines for the same normalized name |
| --- | --- |
| Main | Sum qty into **one** `main[]` row (two `2 Siphon Power` → `{ cardId, quantity: 4 }`). |
| Runes | Same: sum qty into one `runes[]` row. |
| Legend | **Last line wins** (`legendId`). |
| Chosen Champion | **Last line wins** (`chosenChampionId`). |
| Battlefields | Unique by name: **last line wins** (one id). Do not emit two `battlefieldIds` for the same name. |

Never emit two `main[]` rows that share a normalized name — that shape does not exist in the live store.

```ts
// lib/import.ts
export type LeftoverReason = "unknown" | "ambiguous" | "bad-line" | "qty";
export type ImportSection = "legend" | "champion" | "main" | "runes" | "battlefields";

export interface ImportLeftover {
  line: string;                 // display only — do not re-parse for zone/qty
  section: ImportSection;       // parser's current section (never inferred from card.type)
  qty: number;                  // parsed qty; **1** for name-only Legend / Champion / BF lines
  name?: string;
  reason: LeftoverReason;
  candidates?: { id: string; set_id: string; variant: string }[];
}

/** Apply a picker choice. Mutates a copy of `stored` via the merge table, then drop this leftover. */
export function applyLeftoverPick(
  stored: StoredDeck,
  leftover: ImportLeftover,
  cardId: string,
): StoredDeck;

export interface DeckTextParse {
  stored: StoredDeck;          // resolved rows only
  leftovers: ImportLeftover[];
  nameFromFile: string | null;
}

export function parseDeckText(text: string, index: CardIndex, now = new Date().toISOString()): DeckTextParse;

export function parseDeckJson(raw: string):
  | { ok: true; stored: StoredDeck }
  | { ok: false; reason: "corrupt" };

/** Hydrated `toJson` Deck (no schemaVersion). Ids only — ignore embedded Card fields. */
export function isHydratedDeckExport(value: unknown): boolean;
```

`parseDeckJson` order:

1. `JSON.parse`. Failure → corrupt.
2. Record with `owned` array **and** `schemaVersion` (collection shape) → **corrupt**. Do not treat a binder file as a deck.
3. `isStoredDeck(value)` → use that `StoredDeck`.
4. `isHydratedDeckExport(value)` → project ids/qty the same way `toStoredDeck` would (`main[].card.id`, `runes[].card.id`, `legend.id`, …). **Do not** trust embedded `Card` objects over the live pool.
5. Else corrupt.

`isHydratedDeckExport`: `typeof id === "string"`, `typeof name === "string"`, `Array.isArray(main)` and every row has `card.id` string + finite `quantity`, same for `runes`, `battlefields` is an array of objects with `id`. Must **not** have `schemaVersion === 1` (that path is `isStoredDeck`).

Apply path: `hydrateDeck(stored, index)` so missing ids become stubs (`missing-card`), never tokens.

Review UI (Import tab) — **in-wave picker**, not a later wave:

- Textarea (paste) + file input.
- After parse: “Resolved N cards. M lines need review.”
- Leftover list: line + reason.
- **Ambiguous leftovers (`reason: "ambiguous"`):** a `<select>` of `candidates` labeled `name (SET #collector[ variant])`. Choosing one calls `applyLeftoverPick(stored, leftover, cardId)` — writes `leftover.qty` of that `cardId` into `leftover.section` using the merge table (Main/Runes sum; Legend/Champion/BF last-wins), then **drops that leftover**. `line` is display-only; do not re-parse it for zone or qty. This is how `3 Jinx, Demolitionist` from this app’s `toText` becomes a finished Main row. The parser still does not guess; the player picks.
- Unknown / bad-line / qty leftovers stay unresolved (no picker).
- **Apply** disabled when there is nothing resolved and no picks. Apply loads resolved + picked rows; leftover unknowns stay listed (toast: `Imported 38 rows, 2 unresolved.`).
- Caller snapshots undo **before** `applyStored` (W-K10). `applyStored` does not capture.
- If the hydrated draft is **non-empty** (any zone card), confirm with `DirtyReplaceDialog` using the **import/share** predicate — **not** `dirty` (W-K9). Load/New do not use this predicate.

Do **not** treat collection text (`3 Jinx, Demolitionist (OGN #30)`) as a deck import: the `(SET #)` tail is part of the name, will 0-hit, and becomes a leftover. Modal description: “Paste a Riftdweller text list (`3 Name`). Collection lines with `(SET #)` will not resolve.” Same for collection JSON (`owned[]`) — `parseDeckJson` returns corrupt.

### Share URL (W-K9)

```ts
// lib/share.ts
export const SHARE_VERSION = 1 as const;
export const SHARE_SOFT_MAX = 2000;   // toast if over (still copy)
export const SHARE_HARD_MAX = 8000;   // refuse; tell the user to Export

export interface SharePayloadV1 {
  v: 1;
  n?: string;                 // name
  l?: string | null;          // legendId
  c?: string | null;          // championId
  m: [string, number][];      // main
  r: [string, number][];      // runes
  b: string[];                // battlefield ids
  o?: string;                 // notes
}

export function deckToSharePayload(deck: Deck): SharePayloadV1;
export function encodeShare(payload: SharePayloadV1): string;   // "v1." + base64url(utf8(JSON))
export function decodeShare(raw: string): SharePayloadV1;       // throws on bad version / JSON
export function payloadToStoredDeck(p: SharePayloadV1, id: string, now: string): StoredDeck;
export function shareHref(encoded: string): string;             // `${origin}/#d=${encoded}` — path MUST be `/`
```

Encoding notes:

- **Hash on `/` only.** `shareHref` is always `` `${origin}/#d=${encoded}` ``. `/collection#d=` is invalid and is ignored. Next.js, the proxy, and Vercel access logs never see the payload.
- Alphabet: base64url (`+`/`/` → `-`/`_`, no padding).
- No `pako` / gzip unless a real deck exceeds `SHARE_SOFT_MAX`. Legal id lists will not. If notes push over soft max, encode **without** `o` and toast “Share link omitted notes.”
- Hard max: do not write the hash; toast “Deck too large to share; use Export.”
- Typical size: ~30 ids × ~14 chars + qty ≈ 600–900 JSON bytes ≈ 800–1200 encoded. Comfortably under 2 KB.

```mermaid
sequenceDiagram
  participant U as User
  participant S as BuilderShell
  participant P as cardPool
  participant D as deckStore
  participant H as location.hash

  U->>S: open /#d=v1.xxx  (or hashchange while already on /)
  S->>S: stash location.hash immediately
  S->>P: peek / load (existing boot)
  P-->>S: pool ready
  S->>D: hydrateFromStorage (draft)  Note: dirty is always false here
  S->>S: consumeShareHash()
  alt hydrated draft has any zone card
    S->>U: confirm replace (shared DirtyReplaceDialog)
  else empty draft
    S->>D: applyStored(hydrate(payload))
    S->>D: dirty = true; write draft
  end
  S->>H: history.replaceState strip #d=
  Note over S: Refresh now uses riftdweller:draft:v1
```

**Do not use `dirty` after `hydrateFromStorage`.** That helper always sets `dirty: false`. Confirm when the hydrated draft is **non-empty**: `legend || chosenChampion || main.length || runes.length || battlefields.length`. An empty untitled draft applies the share with no prompt.

**`hashchange` + client nav.** Consume is not boot-only. `BuilderShell` registers `window.addEventListener("hashchange", …)` and also runs consume when `usePathname()` is `/` and `window.location.hash` starts with `#d=` (covers Next client navigation from `/collection` to a pasted `/#d=` is N/A — user must land on `/`). Same-document paste of `/#d=v1.…` while already on `/` fires `hashchange` and must apply.

**Consume-once.** After a successful apply **or** user-cancel, `history.replaceState` strips `#d=`. Survival across refresh is the **draft LS write**, not the hash.

**Timing:** stash `location.hash` at the start of the boot effect (readable before IDB). Apply only after `setReady(true)` and deck+collection hydrate. Never apply onto stubs-from-empty-index.

**Missing ids:** `hydrateDeck` → `stubCard` → existing `missing-card` error. Do not drop the row.

**`/collection#d=`:** ignore. Only `/#d=` is valid. `shareHref` never emits another path.

**Apply semantics:** new `newId()`, `dirty: true`, `activeSavedId: null`. Does **not** push `saved[]`. Name from payload or “Shared deck”. Caller captures undo **before** `applyStored`.

Share tab UI: readonly input with the full href, **Copy link** button, one-line “Anyone with the link can load this list in their browser. It is not saved to your Decks until you Save.”

### Undo (W-K10)

```ts
// store/deckStore.ts — additions
export interface DeckStore {
  /* existing */
  applyStored: (stored: StoredDeck, index: CardIndex, opts?: { dirty?: boolean }) => void;
  undo: (index: CardIndex) => boolean;
}

type UndoSlot = { label: string; stored: StoredDeck } | null;
```

Module-level (like `lastCardIndex` on the collection store):

```ts
let undoSlot: UndoSlot = null;
let lastCardIndex: CardIndex = { byId: new Map(), byName: new Map() };

/** Snapshot the current deck. Call BEFORE a successful in-scope mutation. */
function capture(label: string) {
  undoSlot = { label, stored: toStoredDeck(useDeckStore.getState().deck) };
}

function toastUndo(label: string) {
  toast.message(label, {
    action: {
      label: "Undo",
      onClick: () => {
        // Close over the store, not create()'s `get` (that binding is not in scope here).
        if (undoSlot == null) {
          toast.error("Nothing to undo.");
          return;
        }
        useDeckStore.getState().undo(lastCardIndex);
        // Empty-pool failure: undo() already toasted "Can't undo until the card pool is ready."
        // Do not also toast "Nothing to undo."
      },
    },
  });
}
```

**One capture rule:** snapshot `toStoredDeck(previous)` **before** a successful in-scope mutation; keep the slot only if the mutation succeeded.

**Capture only after the method knows it will change state.** Do not `capture()` on the first line of a store method that may no-op (`removeCard` / `setMainQuantity` / `setRuneQuantity` / `removeBattlefield` when the row is missing). Compute the next deck first; if unchanged, return without touching `undoSlot`; else `capture(label)` then `set`. Alternative allowed: capture then **revert `undoSlot`** if the method no-ops. `handleAdd`: snapshot before the loop; if the first `addCard` returns `!ok` and nothing was added, discard the slot. There is no `pushUndo`.

**Who captures (pick exactly one path per user gesture):**

| Gesture | Captures | Does not capture |
| --- | --- | --- |
| Tile / preview / typeahead add, including shift-add | `BuilderShell.handleAdd`: one snapshot **before** the add loop (discard if zero cards added) | `addCard` / `addCardToDeck` |
| `removeCard`, `setMainQuantity`, `setRuneQuantity`, `setLegend`, `setChosenChampion`, `removeBattlefield`, `newDeck`, `loadDeck` | The store method, **after** it knows state will change | no-op calls |
| Import apply / share apply | The modal / consume caller, then `applyStored` | `applyStored` itself |
| Undo click | — | `undo` calls `applyStored` (no new slot, no redo) |

Do **not** also add `addCardMany` if `handleAdd` already snapshots. One or the other — **lock: `handleAdd` pre-loop snapshot; no `addCardMany`.**

`hydrateFromStorage` / `rehydrate` update `lastCardIndex`.

`undo(index)`:

- If `undoSlot == null` → return false.
- If `index.byId.size === 0` (or `lastCardIndex.byId.size === 0`) → toast `Can't undo until the card pool is ready.` and return false. **Do not** clear the slot.
- Else `applyStored(slot.stored, index, { dirty: true })`, clear the slot, return true. No second toast.

Labels after a successful capture+mutate:

| Action | Label |
| --- | --- |
| `handleAdd` | `Added ${name}` or `Added ${name} × N` |
| `removeCard` / qty → 0 | `Removed ${name}` |
| `setMainQuantity` / `setRuneQuantity` | `Set ${name} to ${qty}` |
| `setLegend` / `setChosenChampion` | `Set Legend` / `Set Champion` (or `Cleared …` when null) |
| `removeBattlefield` | `Removed ${name}` |
| `newDeck` | `New deck` |
| `loadDeck` | `Loaded ${name}` |
| import apply | `Imported list` |
| share apply | `Loaded shared deck` |

`handleAdd` already toasts errors — keep those; the undo toast **replaces** the silent success path (do not double-toast).

Not captured: `renameDeck`, `setNotes`, `saveDeck`, `saveDeckAs`, `deleteSaved`, failed `addCard`.

**Dirty-replace dialog.** Extract [`DeckSwitcher`](/home/hermes/riftdweller/components/builder/DeckSwitcher.tsx)’s confirm into `DirtyReplaceDialog` — **one component, caller-supplied `open` and copy.** Live “This cannot be undone.” is **false** after Wave 3; default description: “You can Undo once from the toast.”

| Caller | When to set `open` | Title / extra copy |
| --- | --- | --- |
| **Load / New** | Keep live `dirty` (and the same-id short-circuit: load of the active saved deck while `!dirty` is a no-op). **Do not** switch Load/New to non-empty — a clean saved legal list is non-empty and must not prompt. | Keep “Discard unsaved changes?” |
| **Import apply / share consume** | Hydrated draft is **non-empty** (`legend \|\| chosenChampion \|\| main.length \|\| runes.length \|\| battlefields.length`). Not `dirty` (W-K9). | “Replace the current list?” + undo sentence |

Autosave: `applyStored` / `undo` call `scheduleDraftWrite` as today. A 300 ms in-flight write of the *new* state is correct; undo writes the previous `StoredDeck`.

### Risks (Wave 3)

| Risk | Sev | Mitigation |
| --- | --- | --- |
| Share hash applied before pool → every id is a stub | **High** | Apply only after `ready`; stash the raw hash at effect start |
| Share overwrites a non-empty draft with no confirm | **High** | Import/share: confirm on **non-empty**. Load/New: keep `dirty`. One dialog, caller `open`/copy. |
| Import silently picks OGN vs VEN Jinx | **High** | 2+ constructed printings → leftover + **in-wave picker**. Parser never auto-picks. |
| Undo snapshots the *new* deck | **High** | Capture **before** mutate. `applyStored` does not capture. One `handleAdd` snapshot. |
| Undo toast + existing error toast fight | Med | Undo only on success; `handleAdd` keeps error toasts. `toastUndo` says “Nothing to undo” only when `undoSlot == null`. |
| Same-document `/#d=` paste ignored | **High** | `hashchange` listener; only `/#d=` is valid |
| `toText` accidentally reformatted | **High** | `test/export.test.ts` must stay green; import is a new file |
| Hash length breaks some browsers | Low | Hard max 8 KB; typical ≪ 2 KB |

### Wave 3 PR Plan

| PR | Title | Depends | Files | Change |
| --- | --- | --- | --- | --- |
| **W3-P1** | `applyStored` + single-slot undo | — | `deckStore.ts`, `BuilderShell.tsx` (`handleAdd` only), `DirtyReplaceDialog.tsx`, `DeckSwitcher.tsx`, `test/deckStore.test.ts` | Snapshot `toStoredDeck(previous)` **before** each successful in-scope mutation; capture only when state will change; `addCard` does not capture; `handleAdd` takes one pre-loop snapshot; `applyStored` does not capture. Load/New confirm on `dirty`. |
| **W3-P2** | `parseDeckText` / `parseDeckJson` | — | `lib/import.ts`, `test/import.test.ts` | Constructed/non-hidden resolve. Merge-by-name. Leftovers carry `section` + `qty`. `applyLeftoverPick`. `isHydratedDeckExport`. Reject collection JSON. `3 Jinx, Demolitionist` is leftover with OGN+VEN candidates (not a silent pick). Do not edit `lib/export.ts`. |
| **W3-P3** | Share encode/decode | — | `lib/share.ts`, `test/share.test.ts` | Pure. Size budgets. `shareHref` is always `/#d=`. Missing-id payload still decodes. |
| **W3-P4** | ExportModal Import + Share + hash consume | W3-P1, P2, P3 | `ExportModal.tsx`, `BuilderShell.tsx`, `README.md` | In-wave reprint picker. `hashchange`. Confirm on **non-empty** draft. `replaceState` strip. Keep a Print entry if W5-P3 already added one. |

P1 / P2 / P3 are parallel. P4 is the integration PR.

---

## Wave 4 — Binder join

**Promise:** A tracking binder can drive the builder browser, and the collection page looks like a binder rather than a spreadsheet.

**Done when:** If and only if `isTracking`, the builder shows **All / Owned / Short**. Owned filters to names with `ownedByName > 0`. Short filters to names the **open deck** needs more of than the binder holds. Empty binder: facet **hidden**. `addCard` still never consults ownership. Collection set-completion and domain mix render as progress bars. Option B `owned-short` behavior unchanged.

### In

- Builder `BinderFacet`.
- Collection stats visual (bars).
- Facet is **local `useState`**. Do not import `BrowserCommand`. Banner clicks never set Short (Wave 2 has no `binderFacet`).

### Out

- Blocking `addCard`.
- Showing the facet when `!isTracking`.
- Wishlist (Wave 6).
- Changing `ownedShortIssues` Option B.
- Collection All / Owned / **Missing** reprint facet rewrite (already correct per printing).
- Prices.

### Files

| File | Change |
| --- | --- |
| [`lib/collection.ts`](/home/hermes/riftdweller/lib/collection.ts) | `applyBinderFacet` (name-rollup, deck-aware Short) |
| [`components/builder/CardBrowser.tsx`](/home/hermes/riftdweller/components/builder/CardBrowser.tsx) | Local All / Owned / Short tabs. No `BrowserCommand` import |
| [`components/collection/CollectionStats.tsx`](/home/hermes/riftdweller/components/collection/CollectionStats.tsx) | Bars |
| [`test/card-browser.test.ts`](/home/hermes/riftdweller/test/card-browser.test.ts) / new `test/binder-facet.test.ts` | Facet cases |
| [`test/collection.test.ts`](/home/hermes/riftdweller/test/collection.test.ts) | `addCard` still legality-only (existing store tests stay) |

### `applyBinderFacet`

```ts
// lib/collection.ts
export type BinderFacet = "all" | "owned" | "short";

export function applyBinderFacet(
  cards: Card[],
  facet: BinderFacet,
  index: CollectionIndex,
  deck: Deck,
): Card[] {
  if (facet === "all") return cards;
  if (facet === "owned") {
    return cards.filter((c) => (index.byName.get(normalizeCardName(c.name)) ?? 0) > 0);
  }
  const need = deckNeedByName(deck);
  return cards.filter((c) => {
    const key = normalizeCardName(c.name);
    const want = need.get(key) ?? 0;
    if (want <= 0) return false;
    const have = index.byName.get(key) ?? 0;
    return want > have;
  });
}
```

Applied **after** `filterAndSortCards` (same order as collection `applyOwnershipFacet`). Short uses the **open deck**, not “unowned in the whole pool.”

UI: `Tabs` All / Owned / Short under `CardFilters`, only when `isTracking` (subscribe `isTracking` **and** `generation` — C-K16). When `!isTracking`, render nothing (do not show a disabled control that implies the binder is on).

`CardBrowser` must read the deck (`useDeckStore(s => s.deck)`) for Short. That is allowed. It must **not** call `setQuantity`.

Empty Short: existing `CardGrid` empty copy (“No cards match these filters.”) is enough. Optional one-line helper: “Nothing short — every name in this list is covered, or the list is empty.”

**Independence:** `const [facet, setFacet] = useState<BinderFacet>("all")`. If Wave 2’s `intent` prop exists on `CardBrowser`, do **not** read a `binderFacet` field (it will not exist). Optional later duck-type is **out** — keep the Wave 2 type clean. Players change the facet by clicking the tabs.

### Collection stats visual

Keep the same metrics and C-K12 denominator (`visibilityCards`, not the search grid). Replace the raw `owned / total` row with a bar:

```tsx
<div className="flex items-center gap-2 text-sm">
  <span className="w-10 shrink-0">{row.setId}</span>
  <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
    <div
      className="h-full bg-rift-gold"
      style={{ width: `${row.total === 0 ? 0 : (100 * row.owned) / row.total}%` }}
    />
  </div>
  <span className="w-16 text-right tabular-nums">{row.owned} / {row.total}</span>
</div>
```

Domain mix: same bar, `backgroundColor: domainColor(row.key)` (already exported from [`lib/domain.ts`](/home/hermes/riftdweller/lib/domain.ts)). Printings / names stay two big tabular numbers. Empty-binder helper copy stays.

Do **not** render `LegalityBanner` on `/collection`.

### Risks (Wave 4)

| Risk | Sev | Mitigation |
| --- | --- | --- |
| Facet blocks `addCard` | **High** | Facet is a *filter*. PR test: `addCard` an unowned name while Short is active still goes through `addCardToDeck` |
| Empty binder shows amber shorts | **High** | Facet unmounted when `!isTracking`; `ownedShortIssues` already returns `[]` |
| Short implemented as “unowned in pool” | Med | Spec uses `deckNeedByName`; unit-test a Jinx list + one owned Fury Rune → Short is the rune (if short) plus unowned *deck* names, not 1,000 pool cards |
| Overlay badges go stale | Med | Keep C-K16 `generation` subscription |
| Collection bar uses post-search `visible` | Med | Keep `visibilityCards(pool, toggles)` |

### Wave 4 PR Plan

| PR | Title | Depends | Files | Change |
| --- | --- | --- | --- | --- |
| **W4-P1** | `applyBinderFacet` + builder tabs | Wave 1 only | `lib/collection.ts`, `CardBrowser.tsx`, `test/binder-facet.test.ts` | Local `useState` facet. Hide when `!isTracking`. **Do not** import `BrowserCommand` or honor `intent.binderFacet`. |
| **W4-P2** | Collection stats bars | Wave 1 tokens (`bg-rift-gold`) | `CollectionStats.tsx` | Visual only. C-K12 tests still pass. |

P1 and P2 are independent.

---

## Wave 5 — Table kit

**Promise:** A player can add by typing a name, read the list as text, and print proxies.

**Done when:** Deck panel has a typeahead that calls the same `addCard` path as a tile click. A compact name-list toggle hides thumbs. Print / proxy produces a 3×3 image sheet via `window.print()` with builder chrome hidden. No new route.

### In

- Typeahead add in `DeckPanel`.
- Compact list view toggle.
- Proxy sheet dialog + print CSS.

### Out

- New `/print` route (W-K14).
- Wishlist / compare / mobile quick-add (Wave 6).
- Changing `toText`.
- TTS.
- Cutting-mark precision beyond a simple 3×3 CSS grid.

### Files

| File | Change |
| --- | --- |
| new `components/builder/TypeaheadAdd.tsx` | Combobox; no new npm search library |
| [`DeckPanel.tsx`](/home/hermes/riftdweller/components/builder/DeckPanel.tsx) | Host typeahead + view toggle |
| new `components/builder/CompactList.tsx` | Name × qty by zone |
| new `components/builder/ProxySheet.tsx` | Dialog + `#proxy-sheet` |
| [`app/globals.css`](/home/hermes/riftdweller/app/globals.css) | `@media print` |
| [`hooks/useDebouncedValue.ts`](/home/hermes/riftdweller/hooks/useDebouncedValue.ts) | Reuse 150 ms |
| [`CardBrowser.tsx`](/home/hermes/riftdweller/components/builder/CardBrowser.tsx) | Export `DEFAULT_FILTERS` (today file-private) |
| `test/typeahead.test.ts` | Ranking / reject non-constructed |

No `command` / `combobox` shadcn primitive is in [`components/ui/`](/home/hermes/riftdweller/components/ui/) today. Implement with `Input` + absolutely positioned `<ul role="listbox">`. Do **not** add cmdk unless the input is unusable; prefer zero new deps.

### Typeahead

- Placement: top of `DeckPanel`, placeholder `Add by name…`, `aria-label="Add card by name"`.
- Source: in-memory pool (same as the grid). Filter via `filterAndSortCards(pool, q, DEFAULT_FILTERS)`. **W5-P1 exports `DEFAULT_FILTERS`** from [`CardBrowser.tsx`](/home/hermes/riftdweller/components/builder/CardBrowser.tsx) (today it is a file-private const, duplicated in `CollectionBrowser.tsx`). Tokens hidden, variants hidden. Cap **8** hits, name sort.
- Keyboard: ArrowUp/Down, Enter adds highlighted (or first), Escape closes. Click row adds.
- Add calls the same `BuilderShell.handleAdd` / `addCard` (legality toasts, no collection block). Shift+Enter = shift-add (up to 3).
- After add, keep the query (player often adds 2–3 copies via `DeckRow` `+`) **or** clear — **lock: clear** so the next name is a fresh type. Copies are the row steppers.
- Crown is not in the typeahead; Units still crown from the tile / row.

### Compact list

Toggle in the `DeckPanel` header: **Cards** (today’s `DeckRow` thumbs) vs **List** (text):

```
Legend    Loose Cannon
Champion  Jinx, Rebel
Main      3 Jinx, Demolitionist
          2 Falling Star
Runes     6 Fury Rune
BF        Altar to Unity
```

Same qty / remove / crown actions as `DeckRow` (reuse the component with a `compact` prop that hides the thumb, or a thin `ListRow`). Persist the toggle in component state only (no `riftdweller:ui:v1` — that key is still unimplemented; do not invent it here).

### Proxy sheet + print

`ProxySheet` is opened from **today’s** `ExportModal` (Text / JSON tabs already exist). W5-P3 adds a **Print / Proxies** button next to Copy / Download — it must not assume Import / Share tabs. If W3-P4 lands first, it keeps that Print button.

- Expand the current deck into a flat array of printings: Legend ×1, Champion ×1, each main/rune qty, each BF ×1.
- Render `#proxy-sheet` as CSS grid `grid-template-columns: repeat(3, 61mm)`, row height `85mm`, **`box-border`** on each cell, `card.image` (full, not thumb), `object-fit: contain`, page-break after every 9.
- Battlefields: landscape image inside the same cell (`object-fit: contain`).
- `window.print()`.

```css
@media print {
  body * { visibility: hidden; }
  #proxy-sheet, #proxy-sheet * { visibility: visible; }
  #proxy-sheet { position: absolute; inset: 0; }
  #proxy-sheet .proxy-cell { box-sizing: border-box; width: 61mm; height: 85mm; }
  @page { margin: 8mm; }
}
```

`61mm × 3 + 8mm × 2 = 199mm` < A4 210mm and Letter 216mm. (A 63mm cell + 10mm margins is 209mm — too tight on A4 once borders exist.) No `/print` route.

If the dialog is closed, `#proxy-sheet` can stay mounted hidden (`hidden print:block`) so print still works.

### Risks (Wave 5)

| Risk | Sev | Mitigation |
| --- | --- | --- |
| Typeahead adds tokens / hidden variants | Med | Reuse `filterAndSortCards` defaults; `addCardToDeck` still rejects `isNonConstructed` |
| Print CSS hides the whole app and fails to reveal the sheet | **High** | Keep `#proxy-sheet` outside `visibility: hidden` ancestors if possible (portal to `document.body`) |
| CDN images blank on print (lazy) | Med | Use `image` (not thumb) and `loading="eager"` on the sheet |
| Compact toggle regresses zone keyboard qty | Med | Keep `DeckRow` keymap; only hide the thumb |

### Wave 5 PR Plan

| PR | Title | Depends | Files | Change |
| --- | --- | --- | --- | --- |
| **W5-P1** | Typeahead add | Wave 1 only | `TypeaheadAdd.tsx`, `DeckPanel.tsx`, `CardBrowser.tsx` (export `DEFAULT_FILTERS`), `BuilderShell.tsx`, `test/typeahead.test.ts` | Same `addCard` path. |
| **W5-P2** | Compact name list | Wave 1 only | `DeckPanel.tsx`, `DeckRow.tsx` or `CompactList.tsx` | Toggle. Keyboard qty preserved. |
| **W5-P3** | Print / proxy sheet | Wave 1 only | `ProxySheet.tsx`, `ExportModal.tsx` (current Text/JSON modal), `app/globals.css` | Print button beside Copy/Download. `61mm` cells, `box-border`, `@page` 8mm. No new route. |

All three are independent of Waves 2–3. Compile gate is Wave 1 only. W5-P3 writes against the **current** Text/JSON `ExportModal`; if W3-P4 already added Import/Share, keep Print beside Copy/Download.

---

## Wave 6 — Later (optional)

**Promise:** Nice-to-haves that are real products, not polish on Waves 1–5.

**Done when:** (If scheduled.) Wishlist is a separate list the builder can show without polluting `owned-short`. Two saved decks can be diffed. Phone Browse has a dedicated quick-add path. Each item below is independently shippable; skip any of them.

### In (only if this wave is scheduled)

1. **Wishlist** — new LS key `riftdweller:wishlist:v1`, sibling store, **not** hung on `collectionStore`. Warn-never-block. Empty wishlist ⇒ hidden. Do not emit `owned-short` for wished names.
2. **Deck compare** — dialog from the Decks menu. Pick two `saved[]` ids, hydrate, show name-qty diffs (Main + Runes + legend/champ/BF). No new route.
3. **Mobile quick-add** — on `< md` Browse, a sticky bottom bar: search + big Add for the focused tile. Must not replace the Browse / Deck / Stats tabs.

### Out

- Everything in [Deferred](#deferred-explicitly-out).
- Merging wishlist into `StoredCollection.owned`.

### Wave 6 PR Plan (only if scheduled)

| PR | Title | Depends | Files | Change |
| --- | --- | --- | --- | --- |
| **W6-P1** | Wishlist store + overlay | Wave 4 | new `types/wishlist.ts`, `lib/wishlist.ts`, `store/wishlistStore.ts`, tile badge | Separate key. Never blocks `addCard`. |
| **W6-P2** | Compare two saved decks | — | `DeckSwitcher.tsx`, new `CompareDialog.tsx`, `lib/compare.ts` | Pure diff + dialog. |
| **W6-P3** | Mobile quick-add bar | — | `BuilderShell.tsx`, `CardBrowser.tsx` | `< md` only. Tabs remain. |

---

## Deferred (explicitly out)

| Item | Why |
| --- | --- |
| Foil / condition | User lock. Not inventory-grade. |
| Multi-binder | User lock. Singleton `riftdweller:collection:v1`. |
| Accounts / cloud sync | User lock. Local-first. |
| Prices | No trustworthy public source. |
| Hard Champion ↔ Legend pairing | `tags: []`. Helper text only. |
| Service worker / PWA | Reliability project, not a feature. Offline DoD stays “already running + IDB.” |
| TTS export | No stable public Riftbound object format (W-K15). Revisit if an official or widely adopted schema is published. |
| Sideboard | Not a constructed zone in the locked HANDOFF shape. |
| Playwright / E2E | Parents deferred it. |
| `riftdweller:ui:v1` | Mentioned in DESIGN.md, **not** implemented. Do not invent it to persist compact-list or facet. |
| Changing `toText` / `CHOSEN_COUNTS_TOWARD_MAIN` / Option B | Locks. |

---

## API / Interface Changes

No proxy / RiftScribe changes in any wave.

### New / extended client interfaces

```ts
// Wave 2 — lib/browserCommand.ts  (no binderFacet, no factions, no zone focus)
export interface BrowserCommand {
  query?: string;
  types?: string[];
  showTokens?: boolean;
}
export function issueToBrowserCommand(issue: ValidationIssue): BrowserCommand | null;

// Wave 3 — lib/import.ts
export type ImportSection = "legend" | "champion" | "main" | "runes" | "battlefields";
export interface ImportLeftover {
  line: string;
  section: ImportSection;
  qty: number;
  name?: string;
  reason: LeftoverReason;
  candidates?: { id: string; set_id: string; variant: string }[];
}
export function parseDeckText(text: string, index: CardIndex, now?: string): DeckTextParse;
export function parseDeckJson(raw: string): { ok: true; stored: StoredDeck } | { ok: false; reason: "corrupt" };
export function isHydratedDeckExport(value: unknown): boolean;
export function applyLeftoverPick(stored: StoredDeck, leftover: ImportLeftover, cardId: string): StoredDeck;

// Wave 3 — lib/share.ts
export function encodeShare(payload: SharePayloadV1): string;
export function decodeShare(raw: string): SharePayloadV1;
export function shareHref(encoded: string): string;

// Wave 3 — store/deckStore.ts
applyStored: (stored: StoredDeck, index: CardIndex, opts?: { dirty?: boolean }) => void;
undo: (index: CardIndex) => boolean;

// Wave 4 — lib/collection.ts
export type BinderFacet = "all" | "owned" | "short";
export function applyBinderFacet(
  cards: Card[],
  facet: BinderFacet,
  index: CollectionIndex,
  deck: Deck,
): Card[];
```

`CardBrowser` gains optional `intent` / `onIntentConsumed` (Wave 2) and a **local** `BinderFacet` state (Wave 4) — Wave 4 must compile without importing `BrowserCommand`.

`ExportModal` grows Import + Share tabs (Wave 3) and a Print entry point (Wave 5). **One** header Export button remains.

### Unchanged on purpose

- `validateDeck`, `ACTIONABLE_WARNING_CODES`, `bannerState`
- `addCardToDeck` / `CHOSEN_COUNTS_TOWARD_MAIN`
- `toText` / `toJson`
- `ownedShortIssues` Option B
- Proxy allowlist
- LS keys except Wave 6 wishlist (new key, not a v2 of collection)

---

## Data Model Changes

No server database. No new LS keys in Waves 1–5.

| Key | Storage | Waves 1–5 |
| --- | --- | --- |
| `riftdweller:cards:v1` | IndexedDB | Unchanged |
| `riftdweller:decks:v1` | localStorage | Unchanged |
| `riftdweller:draft:v1` | localStorage | Share / import / undo write the draft the same way mutations already do |
| `riftdweller:collection:v1` | localStorage | Unchanged |
| URL hash `#d=` | ephemeral | Wave 3 consume-once |

Share payload is **not** a new persisted schema. It is a compact projection of `StoredDeck`.

Wave 6 wishlist would add `riftdweller:wishlist:v1` (`schemaVersion: 1`, `{ cardId, quantity }[]`). Do not start that key earlier.

Migration: none. Unknown share version → toast, leave draft alone.

---

## Alternatives Considered

### 1. Four kitchen-sink waves vs six

Merging Identity + Feel, or I/O + Binder, would ship PRs that mix CSS risk with parse risk. Six waves keep each increment reviewable. Eight (splitting favicon from tokens, silhouettes from preview) is ceremony.

### 2. Query `?d=` vs hash `#d=`

| | Query | Hash (chosen) |
| --- | --- | --- |
| Sent to Next / Vercel / proxy | Yes | No |
| Survives share from chat apps | Yes | Yes |
| SSR / `page.tsx` involvement | Tempting, illegal (pool is client) | None |
| Analytics leakage of deck ids | High | None |

Short links need a server. Out of scope.

### 3. Gzip + pako vs JSON base64url

A legal id list is < 2 KB encoded. Adding `pako` for a case that does not exist is weight. Soft/hard max + drop notes covers the tail. Revisit only if notes-heavy lists actually hit the cap in the wild.

### 4. Full command stack vs single-slot undo

A stack enables multi-undo and redo, and requires labeling every store path as a command object. High cost, low demand next to “I added the wrong card.” Single slot + toast matches the assessment and sonner.

### 5. Captionless tiles vs thin overlay (W-K7)

Captionless maximizes art but makes `/collection` reprints and no-CDN placeholders anonymous. Thin overlay is one code path. **Collection / `showStepper` also paints `set_id #collector`** so OGN vs VEN stays readable without opening preview.

### 6. New `/print` or `/share` routes

Print can be CSS. Share can be a hash. New routes add shells, metadata, and a second boot path. Rejected (W-K3).

### 7. Silent `variant===""` / lowest-`set_id` pick vs leftover + picker

A silent pick would make this app’s own `toText` “just work” and still be a guess (OGN vs VEN Jinx). Collection C-K14 can refuse because collection text carries `(SET #)`. Deck text does not. **Lock: leftover + in-wave candidate picker.** The parser never picks; the player does. Dropping “round-trip `toText`” and calling share/JSON the only lossless paths was rejected — paste-a-list is the Wave 3 promise.

---

## Security & Privacy

| Topic | Handling |
| --- | --- |
| Share URL | Deck ids + qty in the fragment. Not logged by our server. Anyone with the link can load the list **in their own origin LS draft**. No auth. Treat as public, like a pasted text list. |
| Hash consume | `decodeShare` must not `eval`. JSON.parse + explicit `v === 1` + typed field checks. Oversized hash ignored. |
| Import | Text is names only; JSON must pass `isStoredDeck` or a strict Deck-shaped extract. No HTML injection (`toText` lines render as text). |
| Proxy | Unchanged allowlist. Waves do not add endpoints. |
| XSS via deck name | Name is already bound as React text in the header `Input`. Share `n` is a string; do not `dangerouslySetInnerHTML`. |
| Collection | Waves 1–5 do not write `riftdweller:collection:v1` except existing store paths. Undo does not touch the binder. |

Threat model is still a single-browser local app. Share is the first time a deck leaves the device without the user explicitly downloading a file — document that in the Share tab and README.

---

## Observability

No backend. Stay on the existing toast + `aria-live` patterns.

| Signal | Where |
| --- | --- |
| Pool fetch / offline | Existing `cacheChipLabel` + toasts in `BuilderShell` |
| Import result | Toast `Imported N rows, M unresolved.` |
| Share too large | Toast; do not write hash |
| Share decode fail | Toast `Couldn't read this share link.`; leave draft |
| Undo empty | Toast `Nothing to undo.` |
| `owned-short` | Existing banner (amber, `isLegal` true) |

No new metrics vendor. If we ever host this, the *absence* of `#d=` on the server is the privacy feature — do not add a “share clicked” beacon.

---

## Rollout Plan

Local-first. **No flags.**

| Wave | Ship | Rollback |
| --- | --- | --- |
| 1 | Merge to `main`. Dark retint + header + tiles. | Revert the wave’s PRs. Tokens are CSS-only. Tile revert must restore `ROW_ESTIMATE = 360`. |
| 2 | Merge. Banner clicks + silhouettes + preview. | Revert. `validateDeck` never changed, so legality cannot regress from this wave. |
| 3 | Merge. Import / share / undo. | Revert. Draft LS shape unchanged (`StoredDeck` v1). A half-consumed hash is stripped; worst case the user re-opens the link. |
| 4 | Merge. Facet + bars. | Revert. Facet is UI-only; binder LS unchanged. |
| 5 | Merge. Typeahead / list / print. | Revert. No persisted UI pref. |
| 6 | Optional, one PR at a time. | Wishlist key can be ignored if the store is removed. |

Order constraint: do not ship Wave 3 header chrome that undoes Wave 1 (W-K13). Do not ship Wave 4 in a way that ambers an empty binder.

Manual checks (no Playwright):

- Wave 1: scroll the virtualized grid at 2 / 3 / 4 columns; collection stepper; crown on a Unit; `md` header wrap; `/` and `/collection` Browse-equivalent still work.
- Wave 2: click `missing-legend`; on a phone-width window the Browse tab is selected and Type=Legend.
- Wave 3: paste `test/export.test.ts` sample `toText`; `3 Jinx, Demolitionist` is leftover with OGN+VEN picker; pick one and Apply; open `/#d=…` twice (second time is a no-op after strip); paste `/#d=` while already on `/` (`hashchange`); Undo after add restores the **previous** deck.
- Wave 4: empty binder ⇒ no facet; one Fury Rune owned + full Jinx list ⇒ Short is not the entire pool; click-add an unowned card still works.

---

## Open Questions

User-confirmed 2026-08-18. No remaining open forks.

1. **Wave 1 logo height** — **Resolved 2026-08-18:** `h-10 sm:h-12`. Do not keep `h-20`.
2. **Wave 6 scheduling** — **Resolved 2026-08-18:** keep optional, not in the default `/execute-plan` scope. Build wishlist / compare / quick-add only if asked.

Share/import confirm is not a fork: **non-empty hydrated draft**. Load/New stay on live **`dirty`**. Ambiguous-import guessing, `#d=` vs `?d=`, undo-stack, PWA, TTS, prices, and pairing are closed.

---

## References

- [`HANDOFF.md`](/home/hermes/riftdweller/HANDOFF.md) — MVP scope. §10 nice-to-haves actually listed: collection (shipped), prices, short links, sideboard, text import, TTS, official rules text, mobile quick-add. Undo and binder-join are assessment extras, not §10.
- [`DESIGN.md`](/home/hermes/riftdweller/DESIGN.md) — shipped builder, K1–K22
- [`COLLECTION.md`](/home/hermes/riftdweller/COLLECTION.md) — shipped binder, C-K1–C-K20
- [`README.md`](/home/hermes/riftdweller/README.md) — user-facing “no share URL” (update in W3-P4)
- Live chrome: [`SiteNav.tsx`](/home/hermes/riftdweller/components/SiteNav.tsx), [`BuilderHeader.tsx`](/home/hermes/riftdweller/components/builder/BuilderHeader.tsx), [`CardTile.tsx`](/home/hermes/riftdweller/components/builder/CardTile.tsx), [`CardGrid.tsx`](/home/hermes/riftdweller/components/builder/CardGrid.tsx)
- Live I/O: [`lib/export.ts`](/home/hermes/riftdweller/lib/export.ts), [`lib/collection.ts`](/home/hermes/riftdweller/lib/collection.ts) `parseCollectionText`
- Live legality: [`lib/validation.ts`](/home/hermes/riftdweller/lib/validation.ts), [`LegalityBanner.tsx`](/home/hermes/riftdweller/components/builder/LegalityBanner.tsx)
- TTS research (2026-08-18): community “copy to TTS” flows exist; no stable public object schema → W-K15

---

## PR Plan

Global numbering so `/execute-plan` can take one wave’s DAG. **Do not start a later wave’s PRs inside an earlier wave.**

```mermaid
flowchart TB
  W1P1[W1-P1 tokens] --> W1P2[W1-P2 mark + EmptyState]
  W1P1 --> W4P2[W4-P2 stats bars]
  W1P3[W1-P3 header]
  W1P4[W1-P4 tiles]
  W2P1[W2-P1 BrowserCommand + BuilderShell intent] --> W2P2[W2-P2 silhouettes]
  W2P1 --> W2P3[W2-P3 banner]
  W2P4[W2-P4 preview]
  W1P1 --> W4P1[W4-P1 binder facet local state]
  W3P1[W3-P1 undo capture-before] --> W3P4[W3-P4 transfer UI]
  W3P2[W3-P2 parseDeckText] --> W3P4
  W3P3[W3-P3 share codec] --> W3P4
  W1P1 --> W5P1[W5-P1 typeahead]
  W5P2[W5-P2 compact list]
  W5P3[W5-P3 proxy print]
  W6P1[W6-P1 wishlist]
  W6P2[W6-P2 compare]
  W6P3[W6-P3 mobile quick-add]
```

### Wave 1 PRs

| ID | Title | Files / components | Depends | Description |
| --- | --- | --- | --- | --- |
| **W1-P1** | Tokens: rift palette on dark | `app/globals.css` | — | Add `--rift-gold/ember/void/cyan`. Retint `.dark` background/card/primary/ring/accent. Do not touch `--domain-*`. |
| **W1-P2** | Mark: favicon + EmptyState logo | `app/icon.png`, `app/favicon.ico`, `app/layout.tsx`, `components/builder/EmptyState.tsx`, `test/builder-polish.test.tsx` | W1-P1 optional | Crop card-fan for the tab icon. Replace `<h1>Riftdweller</h1>` with `next/image` `/logo.png`. Drop skeleton caption bars. Keep Retry / progress. **Sole EmptyState editor.** |
| **W1-P3** | Header collapse into Decks + PoolStatus | `components/SiteNav.tsx`, `components/builder/BuilderHeader.tsx`, `components/builder/DeckSwitcher.tsx` | — | Logo `h-10 sm:h-12`. Move New/Save/Save As/Delete into the Decks menu. Cache chip + Refresh become `PoolStatus` (icon-only when fresh). Keep `cacheChipLabel` exports. |
| **W1-P4** | Art-forward CardTile + virtualizer estimates | `components/builder/CardTile.tsx`, `components/builder/CardGrid.tsx` | — | Name overlay; collection also shows `set #`. Crown/preview move to top of art. `ROW_ESTIMATE` 292 / 336 on `showStepper` only. Does **not** edit `EmptyState`. |

### Wave 2 PRs

| ID | Title | Files / components | Depends | Description |
| --- | --- | --- | --- | --- |
| **W2-P1** | BrowserCommand + intent plumbing | `lib/browserCommand.ts`, `CardBrowser.tsx`, `CardSearch.tsx`, `BuilderShell.tsx`, `DeckPanel.tsx` (prop only), `LegalityBanner.tsx` (optional `onIssueActivate`; issues stay `<li>`), `test/browser-command.test.ts` | Wave 1 recommended | Mapper uses `cardNames?.[0] ?? cardIds?.[0]`. `BuilderShell` owns `intent` + mobile Browse switch and passes `onIssueActivate`. Banner ignores the prop in P1. No `binderFacet`. `validation.ts` diff empty. |
| **W2-P2** | Empty-zone silhouettes | `components/builder/ZoneEmpty.tsx`, five `Zone*.tsx`, `DeckPanel.tsx` | W2-P1 | Dashed zone-accent placeholders. Click existing `onEmptyCommand`. **Does not** edit `BuilderShell`. Keep Champion pairing helper. |
| **W2-P3** | Clickable LegalityBanner | `components/builder/LegalityBanner.tsx` only | W2-P1 | Issues become buttons calling P1’s `onIssueActivate`. **Does not** edit `BuilderShell`. |
| **W2-P4** | CardPreview lightbox | `components/builder/CardPreview.tsx` | — | Wider dialog, larger art, stats grid, keyword chips, flavor. Cache-first `getCard` unchanged (K22). |

### Wave 3 PRs

| ID | Title | Files / components | Depends | Description |
| --- | --- | --- | --- | --- |
| **W3-P1** | applyStored + single-slot undo | `store/deckStore.ts`, `BuilderShell.tsx` (`handleAdd` only), `DirtyReplaceDialog.tsx`, `DeckSwitcher.tsx`, `test/deckStore.test.ts` | — | Snapshot previous **before** a mutation that will change state; `addCard` does not capture; `handleAdd` one pre-loop snapshot; `applyStored` does not capture. Load/New confirm on `dirty`. |
| **W3-P2** | parseDeckText / parseDeckJson | `lib/import.ts`, `test/import.test.ts` | — | Constructed/non-hidden resolve. Leftovers include `section` + `qty`. `applyLeftoverPick`. Merge-by-name + last-wins slots. `isHydratedDeckExport`. Reject collection JSON. Do not edit `lib/export.ts`. |
| **W3-P3** | Share encode/decode | `lib/share.ts`, `test/share.test.ts` | — | `/#d=v1.` + base64url JSON of ids+qty. Soft 2 KB / hard 8 KB. Missing ids remain in payload. |
| **W3-P4** | ExportModal Import + Share + hash consume | `components/builder/ExportModal.tsx`, `BuilderShell.tsx`, `README.md` | W3-P1, W3-P2, W3-P3 | In-wave reprint picker. `hashchange`. Confirm on **non-empty** draft. `replaceState` strip. Keep Print if W5-P3 landed first. |

### Wave 4 PRs

| ID | Title | Files / components | Depends | Description |
| --- | --- | --- | --- | --- |
| **W4-P1** | Builder All / Owned / Short | `lib/collection.ts`, `components/builder/CardBrowser.tsx`, `test/binder-facet.test.ts` | Wave 1 only | Local `useState` facet. Hide until `isTracking`. Name rollup. Short = deck need > have. `addCard` unchanged. **No `BrowserCommand` import.** |
| **W4-P2** | Collection stats progress bars | `components/collection/CollectionStats.tsx` | W1-P1 | Set completion + domain mix bars. `visibilityCards` denominator unchanged. |

### Wave 5 PRs

| ID | Title | Files / components | Depends | Description |
| --- | --- | --- | --- | --- |
| **W5-P1** | Typeahead add in deck panel | `TypeaheadAdd.tsx`, `DeckPanel.tsx`, `CardBrowser.tsx` (export `DEFAULT_FILTERS`), `BuilderShell.tsx`, `test/typeahead.test.ts` | Wave 1 only | Substring over cached pool, top 8, Enter → `addCard`. No new deps. |
| **W5-P2** | Compact name-list view | `DeckPanel.tsx`, `DeckRow.tsx` and/or `CompactList.tsx` | Wave 1 only | Cards / List toggle. Qty keyboard remains. Not persisted. |
| **W5-P3** | Print / proxy sheet | `ProxySheet.tsx`, `ExportModal.tsx` (current Text/JSON), `app/globals.css` | Wave 1 only | Print beside Copy/Download. 61×85 mm cells, `box-border`, 8mm `@page`. No new route. |

### Wave 6 PRs (optional — not default execute-plan scope)

| ID | Title | Files / components | Depends | Description |
| --- | --- | --- | --- | --- |
| **W6-P1** | Wishlist store + overlay | new `types/wishlist.ts`, `lib/wishlist.ts`, `store/wishlistStore.ts`, tile/row badge | W4-P1 | Separate LS key. Never blocks `addCard`. Not `owned-short`. |
| **W6-P2** | Compare two saved decks | `DeckSwitcher.tsx`, new `CompareDialog.tsx`, `lib/compare.ts` | — | Name-qty diff of two `saved[]` entries. |
| **W6-P3** | Mobile quick-add bar | `BuilderShell.tsx`, `CardBrowser.tsx` | — | `< md` sticky add. Browse / Deck / Stats tabs stay. |

### Cross-wave dependencies (explicit)

| From | To | Why | If skipped |
| --- | --- | --- | --- |
| W1-P1 | W4-P2 | `bg-rift-gold` | Use `bg-amber-500` temporarily |
| W1-P3 | W3-P4 | Header must stay collapsed; Import/Share live in the modal | Still do not add header buttons |
| W2-P1 | W2-P2, W2-P3 | Intent plumbing lives in P1 so P2/P3 do not both edit `BuilderShell` | — |
| W3-P1 | W3-P4 | Import/share apply should be undoable | Apply without Undo, or block P4 |
| W3-P4 ↔ W5-P3 | each other | Both touch `ExportModal` | Whoever lands second keeps the other’s entry (Print vs Import/Share) |
| W4-P1 | W6-P1 | Wishlist should not confuse Owned/Short | Design wishlist against the facet |
| None | Wave 6 | Optional | Ship 1–5 as the post-MVP product |

`/execute-plan` default scope: **Waves 1–5**. Stop after the last PR of the requested wave.
