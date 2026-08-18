import { create } from "zustand";
import { toast } from "sonner";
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
  applyStored: (
    stored: StoredDeck,
    index: CardIndex,
    opts?: { dirty?: boolean },
  ) => void;
  undo: (index: CardIndex) => boolean;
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
let undoSlot: { label: string; stored: StoredDeck } | null = null;
let lastCardIndex: CardIndex = { byId: new Map(), byName: new Map() };

function nowIso(): string {
  return new Date().toISOString();
}

export function capture(label: string): () => void {
  const prev = undoSlot;
  undoSlot = { label, stored: toStoredDeck(useDeckStore.getState().deck) };
  return () => {
    undoSlot = prev;
  };
}

export function clearUndoSlot(): void {
  undoSlot = null;
}

export function toastUndo(label: string): void {
  toast.message(label, {
    action: {
      label: "Undo",
      onClick: () => {
        if (undoSlot == null) {
          toast.error("Nothing to undo.");
          return;
        }
        useDeckStore.getState().undo(lastCardIndex);
      },
    },
  });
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
    lastCardIndex = index;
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
    lastCardIndex = index;
    set({ deck: hydrateDeck(toStoredDeck(get().deck), index) });
  },

  applyStored: (stored, index, opts) => {
    lastCardIndex = index;
    const deck = hydrateDeck(stored, index);
    const dirty = opts?.dirty ?? true;
    const activeSavedId = get().saved.some((s) => s.id === stored.id)
      ? stored.id
      : null;
    set({ deck, dirty, activeSavedId });
    scheduleDraftWrite(deck);
  },

  undo: (index) => {
    if (undoSlot == null) return false;
    if (index.byId.size === 0) {
      toast.error("Can't undo until the card pool is ready.");
      return false;
    }
    const slot = undoSlot;
    get().applyStored(slot.stored, index, { dirty: true });
    undoSlot = null;
    return true;
  },

  newDeck: () => {
    capture("New deck");
    const deck = emptyDeck();
    persistDraftNow(deck);
    set({ deck, activeSavedId: null, dirty: false });
    toastUndo("New deck");
  },

  loadDeck: (id, index) => {
    const stored = get().saved.find((s) => s.id === id);
    if (!stored) return;
    lastCardIndex = index;
    const label = `Loaded ${stored.name.trim() || stored.name}`;
    capture(label);
    const deck = hydrateDeck(stored, index);
    persistDraftNow(deck);
    set({ deck, activeSavedId: id, dirty: false });
    toastUndo(label);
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
    if ((get().deck.legend?.id ?? null) === (card?.id ?? null)) return;
    const label = card ? "Set Legend" : "Cleared Legend";
    capture(label);
    const deck = { ...get().deck, legend: card, updatedAt: nowIso() };
    set({ deck, dirty: true });
    scheduleDraftWrite(deck);
    toastUndo(label);
  },

  setChosenChampion: (card) => {
    if ((get().deck.chosenChampion?.id ?? null) === (card?.id ?? null)) return;
    const label = card ? "Set Champion" : "Cleared Champion";
    capture(label);
    const deck = { ...get().deck, chosenChampion: card, updatedAt: nowIso() };
    set({ deck, dirty: true });
    scheduleDraftWrite(deck);
    toastUndo(label);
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
    let removedName: string | undefined;

    switch (zone) {
      case "legend":
        if (deck.legend && matchesCard(deck.legend, nameOrId)) {
          removedName = deck.legend.name;
          next = { ...deck, legend: null };
        }
        break;
      case "champion":
        if (deck.chosenChampion && matchesCard(deck.chosenChampion, nameOrId)) {
          removedName = deck.chosenChampion.name;
          next = { ...deck, chosenChampion: null };
        }
        break;
      case "main": {
        const idx = deck.main.findIndex((e) => matchesCard(e.card, nameOrId));
        if (idx < 0) break;
        const entry = deck.main[idx];
        removedName = entry.card.name;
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
        removedName = entry.card.name;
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
        const match = deck.battlefields.find((card) =>
          matchesCard(card, nameOrId),
        );
        if (!match) break;
        removedName = match.name;
        next = {
          ...deck,
          battlefields: deck.battlefields.filter(
            (card) => !matchesCard(card, nameOrId),
          ),
        };
        break;
      }
    }

    if (!next) return;
    const label = `Removed ${removedName}`;
    capture(label);
    const updated = { ...next, updatedAt: nowIso() };
    set({ deck: updated, dirty: true });
    scheduleDraftWrite(updated);
    toastUndo(label);
  },

  setMainQuantity: (name, qty) => {
    const current = get().deck.main.find(
      (e) => normalizeCardName(e.card.name) === normalizeCardName(name),
    );
    if (!current || current.quantity === qty) return;
    const main = bumpQty(get().deck.main, name, qty);
    if (!main) return;
    const label = qty < 1 ? `Removed ${name}` : `Set ${name} to ${qty}`;
    capture(label);
    const deck = { ...get().deck, main, updatedAt: nowIso() };
    set({ deck, dirty: true });
    scheduleDraftWrite(deck);
    toastUndo(label);
  },

  setRuneQuantity: (name, qty) => {
    const current = get().deck.runes.find(
      (e) => normalizeCardName(e.card.name) === normalizeCardName(name),
    );
    if (!current || current.quantity === qty) return;
    const runes = bumpQty(get().deck.runes, name, qty);
    if (!runes) return;
    const label = qty < 1 ? `Removed ${name}` : `Set ${name} to ${qty}`;
    capture(label);
    const deck = { ...get().deck, runes, updatedAt: nowIso() };
    set({ deck, dirty: true });
    scheduleDraftWrite(deck);
    toastUndo(label);
  },

  removeBattlefield: (id) => {
    const { deck } = get();
    const card = deck.battlefields.find((c) => c.id === id);
    if (!card) return;
    const battlefields = deck.battlefields.filter((c) => c.id !== id);
    if (battlefields.length === deck.battlefields.length) return;
    const label = `Removed ${card.name}`;
    capture(label);
    const next = { ...deck, battlefields, updatedAt: nowIso() };
    set({ deck: next, dirty: true });
    scheduleDraftWrite(next);
    toastUndo(label);
  },
}));
