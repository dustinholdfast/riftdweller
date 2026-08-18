import { create } from "zustand";
import { normalizeCardName } from "@/lib/card";
import { addCardToDeck, emptyDeck } from "@/lib/deck";
import { newId } from "@/lib/id";
import {
  hydrateDeck,
  readDraft,
  readSavedDecks,
  toStoredDeck,
  writeDraft,
  writeSavedDecks,
} from "@/lib/storage";
import type { Card } from "@/types/card";
import type { CardIndex, Deck, DeckZone, StoredDeck } from "@/types/deck";

export const DRAFT_AUTOSAVE_MS = 300;

export interface DeckStore {
  deck: Deck;
  saved: StoredDeck[];
  activeSavedId: string | null;
  dirty: boolean;

  hydrateFromStorage: (index: CardIndex) => void;
  rehydrate: (index: CardIndex) => void;
  newDeck: () => void;
  loadDeck: (id: string, index: CardIndex) => void;
  saveDeck: () => void;
  saveDeckAs: (name: string) => void;
  deleteSaved: (id: string) => void;
  renameDeck: (name: string) => void;
  setNotes: (notes: string) => void;

  setLegend: (card: Card | null) => void;
  setChosenChampion: (card: Card | null) => void;
  addCard: (card: Card) => { ok: boolean; reason?: string };
  removeCard: (zone: DeckZone, nameOrId: string) => void;
  setMainQuantity: (name: string, qty: number) => void;
  setRuneQuantity: (name: string, qty: number) => void;
  removeBattlefield: (id: string) => void;
}

let draftTimer: ReturnType<typeof setTimeout> | null = null;

function nowIso(): string {
  return new Date().toISOString();
}

export function cancelDraftAutosave(): void {
  if (draftTimer == null) return;
  clearTimeout(draftTimer);
  draftTimer = null;
}

function persistDraftNow(deck: Deck): void {
  cancelDraftAutosave();
  writeDraft(toStoredDeck(deck));
}

function scheduleDraftWrite(deck: Deck): void {
  cancelDraftAutosave();
  draftTimer = setTimeout(() => {
    draftTimer = null;
    writeDraft(toStoredDeck(deck));
  }, DRAFT_AUTOSAVE_MS);
}

function matchesCard(card: Card, nameOrId: string): boolean {
  return (
    card.id === nameOrId ||
    normalizeCardName(card.name) === normalizeCardName(nameOrId)
  );
}

function bumpQty(
  entries: Deck["main"],
  name: string,
  qty: number,
): Deck["main"] | null {
  const key = normalizeCardName(name);
  const idx = entries.findIndex((e) => normalizeCardName(e.card.name) === key);
  if (idx < 0) return null;
  if (qty < 1) return entries.filter((_, i) => i !== idx);
  return entries.map((e, i) => (i === idx ? { ...e, quantity: qty } : e));
}

export const useDeckStore = create<DeckStore>((set, get) => ({
  deck: emptyDeck(),
  saved: [],
  activeSavedId: null,
  dirty: false,

  hydrateFromStorage: (index) => {
    const saved = readSavedDecks();
    const draft = readDraft();
    const deck = draft ? hydrateDeck(draft, index) : emptyDeck();
    if (!draft) persistDraftNow(deck);
    set({
      deck,
      saved,
      activeSavedId:
        draft && saved.some((s) => s.id === draft.id) ? draft.id : null,
      dirty: false,
    });
  },

  rehydrate: (index) => {
    set({ deck: hydrateDeck(toStoredDeck(get().deck), index) });
  },

  newDeck: () => {
    const deck = emptyDeck();
    persistDraftNow(deck);
    set({ deck, activeSavedId: null, dirty: false });
  },

  loadDeck: (id, index) => {
    const stored = get().saved.find((s) => s.id === id);
    if (!stored) return;
    const deck = hydrateDeck(stored, index);
    persistDraftNow(deck);
    set({ deck, activeSavedId: id, dirty: false });
  },

  saveDeck: () => {
    const { deck, saved } = get();
    const nextDeck = { ...deck, updatedAt: nowIso() };
    const stored = toStoredDeck(nextDeck);
    const idx = saved.findIndex((s) => s.id === stored.id);
    const nextSaved =
      idx >= 0
        ? saved.map((s, i) => (i === idx ? stored : s))
        : [...saved, stored];
    writeSavedDecks(nextSaved);
    persistDraftNow(nextDeck);
    set({
      deck: nextDeck,
      saved: nextSaved,
      activeSavedId: stored.id,
      dirty: false,
    });
  },

  saveDeckAs: (name) => {
    const now = nowIso();
    const nextDeck: Deck = {
      ...get().deck,
      id: newId(),
      name,
      createdAt: now,
      updatedAt: now,
    };
    const stored = toStoredDeck(nextDeck);
    const nextSaved = [...get().saved, stored];
    writeSavedDecks(nextSaved);
    persistDraftNow(nextDeck);
    set({
      deck: nextDeck,
      saved: nextSaved,
      activeSavedId: nextDeck.id,
      dirty: false,
    });
  },

  deleteSaved: (id) => {
    const { saved, activeSavedId, deck } = get();
    const nextSaved = saved.filter((s) => s.id !== id);
    writeSavedDecks(nextSaved);
    if (id === activeSavedId) {
      set({ saved: nextSaved, activeSavedId: null, dirty: true });
      persistDraftNow(deck);
    } else {
      set({ saved: nextSaved });
    }
  },

  renameDeck: (name) => {
    const deck = { ...get().deck, name, updatedAt: nowIso() };
    set({ deck, dirty: true });
    scheduleDraftWrite(deck);
  },

  setNotes: (notes) => {
    const deck = { ...get().deck, notes, updatedAt: nowIso() };
    set({ deck, dirty: true });
    scheduleDraftWrite(deck);
  },

  setLegend: (card) => {
    const deck = { ...get().deck, legend: card, updatedAt: nowIso() };
    set({ deck, dirty: true });
    scheduleDraftWrite(deck);
  },

  setChosenChampion: (card) => {
    const deck = { ...get().deck, chosenChampion: card, updatedAt: nowIso() };
    set({ deck, dirty: true });
    scheduleDraftWrite(deck);
  },

  addCard: (card) => {
    const result = addCardToDeck(get().deck, card);
    if (result.ok) {
      set({ deck: result.deck, dirty: true });
      scheduleDraftWrite(result.deck);
    }
    return { ok: result.ok, reason: result.reason };
  },

  removeCard: (zone, nameOrId) => {
    const deck = get().deck;
    let next: Deck | null = null;

    switch (zone) {
      case "legend":
        if (deck.legend && matchesCard(deck.legend, nameOrId)) {
          next = { ...deck, legend: null };
        }
        break;
      case "champion":
        if (deck.chosenChampion && matchesCard(deck.chosenChampion, nameOrId)) {
          next = { ...deck, chosenChampion: null };
        }
        break;
      case "main": {
        const idx = deck.main.findIndex((e) => matchesCard(e.card, nameOrId));
        if (idx < 0) break;
        const entry = deck.main[idx];
        const main =
          entry.quantity <= 1
            ? deck.main.filter((_, i) => i !== idx)
            : deck.main.map((e, i) =>
                i === idx ? { ...e, quantity: e.quantity - 1 } : e,
              );
        next = { ...deck, main };
        break;
      }
      case "runes": {
        const idx = deck.runes.findIndex((e) => matchesCard(e.card, nameOrId));
        if (idx < 0) break;
        const entry = deck.runes[idx];
        const runes =
          entry.quantity <= 1
            ? deck.runes.filter((_, i) => i !== idx)
            : deck.runes.map((e, i) =>
                i === idx ? { ...e, quantity: e.quantity - 1 } : e,
              );
        next = { ...deck, runes };
        break;
      }
      case "battlefields": {
        const battlefields = deck.battlefields.filter(
          (card) => !matchesCard(card, nameOrId),
        );
        if (battlefields.length !== deck.battlefields.length) {
          next = { ...deck, battlefields };
        }
        break;
      }
    }

    if (!next) return;
    const updated = { ...next, updatedAt: nowIso() };
    set({ deck: updated, dirty: true });
    scheduleDraftWrite(updated);
  },

  setMainQuantity: (name, qty) => {
    const main = bumpQty(get().deck.main, name, qty);
    if (!main) return;
    const deck = { ...get().deck, main, updatedAt: nowIso() };
    set({ deck, dirty: true });
    scheduleDraftWrite(deck);
  },

  setRuneQuantity: (name, qty) => {
    const runes = bumpQty(get().deck.runes, name, qty);
    if (!runes) return;
    const deck = { ...get().deck, runes, updatedAt: nowIso() };
    set({ deck, dirty: true });
    scheduleDraftWrite(deck);
  },

  removeBattlefield: (id) => {
    const { deck } = get();
    const battlefields = deck.battlefields.filter((card) => card.id !== id);
    if (battlefields.length === deck.battlefields.length) return;
    const next = { ...deck, battlefields, updatedAt: nowIso() };
    set({ deck: next, dirty: true });
    scheduleDraftWrite(next);
  },
}));
