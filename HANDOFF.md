# Riftbound TCG Deck Builder – Handoff Document

**Project Codename:** Riftbound Builder  
**Goal:** A clean, modern, local-first web app for building legal Riftbound decks. Card data is auto-populated from a public API. Designed to be developed and run entirely locally, then pushed to a Git repository.

**Target User:** Players who want a fast, offline-capable deck builder with live card data, legality checking, and easy export.

---

## 1. Project Overview

Build a single-page (or lightly multi-page) web application that lets users:

- Search and browse the full Riftbound card pool
- Build a complete legal deck (Legend + Chosen Champion + 40-card Main Deck + 12-card Rune Deck + Battlefields)
- See real-time legality validation and basic stats
- Persist decks locally
- Export decks in useful formats

**Primary data source:** RiftScribe public API (`https://riftscribe.gg`)

No backend is required for MVP. Everything runs client-side. Optional later: simple Node/Express or Next.js API routes for proxying if CORS becomes an issue.

---

## 2. MVP Feature List (Must Have)

### Core Deck Building
- Select **1 Champion Legend**
- Select **1 Chosen Champion Unit** (must match Legend’s champion tag if the data supports it; otherwise soft warning)
- Build **Main Deck** of exactly **40 cards** (Units, Spells, Gear, Signatures)
- Build **Rune Deck** of exactly **12 Rune cards**
- Select up to **3 Battlefields**
- Max 3 copies of any card name in Main Deck
- Domain Identity enforcement: every Main Deck + Rune card must match the Legend’s domains (Colorless is always allowed)

### Card Browser
- Full-text search by name
- Filters: set, faction/domain, rarity, type (Unit / Spell / Gear / Legend / Rune / Battlefield)
- Card images (use the `image_thumb` or full `image` URLs from the API)
- Click or drag to add cards to the appropriate zone

### Validation & Feedback
- Live legality checker with clear error messages
- Domain pie / count display
- Energy curve (or simple cost histogram)
- Banned card warnings (`is_banned` field)

### Persistence & Export
- Save / load multiple decks via `localStorage` (or IndexedDB for larger data)
- Export as:
  - JSON (full deck object)
  - Plain text list (name × quantity)
  - Shareable URL (base64 or compressed deck encoding in query param) – nice-to-have for MVP

### UX Basics
- Responsive (works on desktop + tablet)
- Dark mode preferred (League of Legends aesthetic is fine but not mandatory)
- Fast search (debounce + client-side cache of the full card list after first load)

---

## 3. Recommended Tech Stack

**Preferred (modern & vibeable):**
- **Next.js 15** (App Router) + TypeScript
- Tailwind CSS + shadcn/ui (or plain Tailwind)
- Zustand for global deck state
- `localStorage` / `idb-keyval` for persistence
- Lucide React for icons

**Alternative (even lighter):**
- Vite + React + TypeScript
- Same UI and state libraries

**Do not** require a database or external auth for MVP.

---

## 4. Data Source – RiftScribe API

**Base URL:** `https://riftscribe.gg/api`

### Useful Endpoints
| Endpoint | Purpose |
|----------|---------|
| `GET /api/cards?limit=50&offset=0` | Paginated list |
| `GET /api/cards?q=jinx` | Search by name |
| `GET /api/cards?set_id=VEN&faction=fury&type=Unit` | Filtered |
| `GET /api/cards/{id}` | Single card (e.g. `ogn-001-298`) |
| `GET /api/cards/filters` | Available sets, factions, rarities, types |

### Important Fields on a Card Object
```ts
interface Card {
  id: string;                    // "ogn-001-298"
  name: string;
  set_id: string;                // "OGN" | "SFD" | "UNL" | "VEN" | ...
  collector_number: number;
  rarity: string;                // "common" | "uncommon" | "rare" | "epic" | "showcase"
  faction: string;               // "fury" | "calm" | "mind" | "body" | "chaos" | "order" | "colorless"
  domains: string[];             // ["Fury"] or ["Fury", "Mind"] etc.
  type: "Unit" | "Spell" | "Gear" | "Legend" | "Rune" | "Battlefield";
  stats: {
    energy: number | null;
    might: number | null;
    power: number | null;        // or more complex power costs if present
  };
  image: string;
  image_thumb: {
    small: string;
    medium: string;
    large: string;
  };
  is_banned: boolean;
  // additional fields may exist – capture them in the type
}
```

**Implementation notes:**
- On first load, fetch the full card pool in pages (or a high limit) and cache in memory + IndexedDB.
- Respect rate limits politely (simple exponential backoff is enough).
- If CORS becomes a problem, add a Next.js API route proxy (`/api/proxy/cards?...`).

---

## 5. Deck Data Model

```ts
interface Deck {
  id: string;                    // uuid
  name: string;
  legend: Card | null;
  chosenChampion: Card | null;
  main: { card: Card; quantity: number }[];   // total quantity === 40
  runes: { card: Card; quantity: number }[];  // total quantity === 12
  battlefields: Card[];          // length 0–3
  createdAt: string;
  updatedAt: string;
  notes?: string;
}
```

**Validation rules to implement:**
1. Exactly 1 Legend
2. Exactly 1 Chosen Champion (soft check on champion tag if data available)
3. Main Deck total cards = 40
4. Rune Deck total cards = 12
5. No more than 3 copies of any `name` in Main Deck
6. All Main + Rune cards’ domains ⊆ Legend.domains ∪ {"Colorless"}
7. Surface `is_banned` cards clearly

---

## 6. Suggested Project Structure

```
riftbound-builder/
├── app/                          # or src/ if Vite
│   ├── page.tsx                  # Main builder
│   ├── layout.tsx
│   ├── globals.css
│   └── api/proxy/route.ts        # optional CORS proxy
├── components/
│   ├── CardSearch.tsx
│   ├── CardGrid.tsx
│   ├── Card.tsx
│   ├── DeckPanel.tsx             # tabs or columns for zones
│   ├── DeckStats.tsx
│   ├── LegalityBanner.tsx
│   └── ExportModal.tsx
├── lib/
│   ├── api.ts                    # RiftScribe client + caching
│   ├── deck.ts                   # types, validation, helpers
│   ├── storage.ts                # localStorage / IndexedDB
│   └── utils.ts
├── store/
│   └── deckStore.ts              # Zustand
├── types/
│   └── card.ts
├── public/
└── README.md
```

---

## 7. Implementation Plan (Suggested Order)

1. **Scaffold** the project (Next.js or Vite) with TypeScript + Tailwind.
2. **API client** – implement `searchCards`, `getCard`, full-pool cache.
3. **Types & validation** – solid `Card` and `Deck` interfaces + `validateDeck()`.
4. **Zustand store** – current deck state + actions (add/remove/set quantities).
5. **Card browser UI** – search + filters + image grid.
6. **Deck panel** – four clear zones with quantity controls.
7. **Live stats + legality banner**.
8. **Persistence** – save/load decks from localStorage.
9. **Export** – JSON + text list.
10. **Polish** – loading states, empty states, mobile layout, dark mode.
11. **README** with setup, run, and how to push to Git.

---

## 8. Git & Local Development Instructions

**For the developer (Grok Build):**

```bash
# Create the project
npx create-next-app@latest riftbound-builder --typescript --tailwind --eslint --app --src-dir=false
cd riftbound-builder

# Install extras
npm install zustand lucide-react idb-keyval
# (or whatever you choose)

# Initialize git
git init
git add .
git commit -m "Initial Riftbound deck builder scaffold"

# Create a private or public repo on GitHub/GitLab and push
gh repo create riftbound-builder --private --source=. --remote=origin --push
# or manual remote add + push
```

**Local run:**
```bash
npm run dev
```

**Environment:** No secrets required for MVP. If you later add a proxy or paid API, use `.env.local`.

---

## 9. Acceptance Criteria (Definition of Done for MVP)

- [ ] User can search cards and see images + basic stats
- [ ] User can build a complete deck (Legend + Champion + 40 + 12 + Battlefields)
- [ ] Live validation correctly flags illegal decks
- [ ] Domain Identity is enforced
- [ ] Decks persist across page reloads
- [ ] Export to JSON and plain text works
- [ ] App runs fully offline after the initial card cache is populated
- [ ] Clean README with setup and usage instructions
- [ ] Code is pushed to a Git repository with a sensible commit history

---

## 10. Nice-to-Have / Future (Do Not Block MVP)

- Collection tracker (owned quantities)
- Price data overlay
- Deck sharing via short links
- Sideboard support
- Import from text / Arena-style lists
- Tabletop Simulator / TTS export
- Official rules text display
- Mobile “quick add” mode

---

## 11. Design Notes

- Prefer a dark, clean interface.
- Card images should be the primary visual element.
- Keep the deck panel always visible (split view on desktop).
- Make quantity changes fast (buttons + keyboard).
- Show clear visual distinction between Main Deck, Runes, Legend, and Battlefields.

---

## 12. Contact / Clarifications

This document is the single source of truth for the initial build.  
If any card data field is missing or the API shape changes, adapt the TypeScript interfaces and validation accordingly and document the change in the README.

**Start with the MVP checklist above.** Once it is solid and pushed to Git, further features can be iterated.

Good luck. Build something players will actually enjoy using.
