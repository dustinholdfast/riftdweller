import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { mainSlotsRemaining } from "@/lib/deck";
import { cancelDraftAutosave, useDeckStore } from "@/store/deckStore";
import {
  altarToUnity,
  fillerUnits,
  furyRune,
  jinxDemoOgn,
  jinxRebel,
  looseCannon,
  makeCard,
} from "./fixtures/cards";

function resetStore() {
  cancelDraftAutosave();
  localStorage.clear();
  useDeckStore.setState({
    deck: {
      id: "test-deck",
      name: "Untitled Deck",
      legend: null,
      chosenChampion: null,
      main: [],
      runes: [],
      battlefields: [],
      createdAt: "2026-01-01T00:00:00.000Z",
      updatedAt: "2026-01-01T00:00:00.000Z",
    },
    saved: [],
    activeSavedId: null,
    dirty: false,
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  resetStore();
});

afterEach(() => {
  cancelDraftAutosave();
  vi.useRealTimers();
});

describe("useDeckStore.addCard routing", () => {
  it("routes a Legend to the legend slot", () => {
    expect(useDeckStore.getState().addCard(looseCannon).ok).toBe(true);
    expect(useDeckStore.getState().deck.legend?.id).toBe(looseCannon.id);
  });

  it("routes a Rune to the rune deck", () => {
    expect(useDeckStore.getState().addCard(furyRune).ok).toBe(true);
    expect(useDeckStore.getState().deck.runes).toEqual([
      { card: furyRune, quantity: 1 },
    ]);
  });

  it("routes a Battlefield to battlefields", () => {
    expect(useDeckStore.getState().addCard(altarToUnity).ok).toBe(true);
    expect(useDeckStore.getState().deck.battlefields).toEqual([altarToUnity]);
  });

  it("routes a Unit to main", () => {
    expect(useDeckStore.getState().addCard(jinxDemoOgn).ok).toBe(true);
    expect(useDeckStore.getState().deck.main).toEqual([
      { card: jinxDemoOgn, quantity: 1 },
    ]);
  });

  it("rejects a 4th copy of the same name", () => {
    for (let i = 0; i < 3; i++) {
      expect(useDeckStore.getState().addCard(jinxDemoOgn).ok).toBe(true);
    }
    const fourth = useDeckStore.getState().addCard(jinxDemoOgn);
    expect(fourth.ok).toBe(false);
    expect(fourth.reason).toMatch(/at most 3/i);
    expect(useDeckStore.getState().deck.main[0]?.quantity).toBe(3);
  });

  it("rejects a new main name when mainSlotsRemaining is 0", () => {
    for (const entry of fillerUnits(40)) {
      for (let i = 0; i < entry.quantity; i++) {
        expect(useDeckStore.getState().addCard(entry.card).ok).toBe(true);
      }
    }
    expect(mainSlotsRemaining(useDeckStore.getState().deck)).toBe(0);

    const extra = makeCard({
      id: "extra-unit",
      name: "Extra Unit",
      type: "Unit",
      domains: ["Fury"],
    });
    const result = useDeckStore.getState().addCard(extra);
    expect(result.ok).toBe(false);
    expect(result.reason).toMatch(/full/i);
    expect(
      useDeckStore.getState().deck.main.some((e) => e.card.id === extra.id),
    ).toBe(false);
  });
});

describe("useDeckStore.setChosenChampion", () => {
  it("sets the chosen champion without adding it to main", () => {
    useDeckStore.getState().setChosenChampion(jinxRebel);
    expect(useDeckStore.getState().deck.chosenChampion?.id).toBe(jinxRebel.id);
    expect(useDeckStore.getState().deck.main).toEqual([]);
    expect(useDeckStore.getState().dirty).toBe(true);
  });
});

describe("useDeckStore.saveDeckAs / deleteSaved", () => {
  it("saveDeckAs clones a new UUID and marks the clone active", () => {
    const originalId = useDeckStore.getState().deck.id;
    useDeckStore.getState().addCard(looseCannon);
    useDeckStore.getState().setChosenChampion(jinxRebel);
    useDeckStore.getState().saveDeckAs("My Jinx");

    const state = useDeckStore.getState();
    expect(state.deck.id).not.toBe(originalId);
    expect(state.deck.name).toBe("My Jinx");
    expect(state.deck.legend?.id).toBe(looseCannon.id);
    expect(state.deck.chosenChampion?.id).toBe(jinxRebel.id);
    expect(state.activeSavedId).toBe(state.deck.id);
    expect(state.dirty).toBe(false);
    expect(state.saved).toHaveLength(1);
    expect(state.saved[0]?.id).toBe(state.deck.id);
    expect(state.saved[0]?.name).toBe("My Jinx");
  });

  it("deleteSaved of the active id keeps the in-memory draft", () => {
    useDeckStore.getState().addCard(looseCannon);
    useDeckStore.getState().setChosenChampion(jinxRebel);
    useDeckStore.getState().saveDeckAs("Keep draft");
    const id = useDeckStore.getState().deck.id;

    useDeckStore.getState().deleteSaved(id);

    const state = useDeckStore.getState();
    expect(state.saved).toEqual([]);
    expect(state.activeSavedId).toBeNull();
    expect(state.dirty).toBe(true);
    expect(state.deck.id).toBe(id);
    expect(state.deck.legend?.id).toBe(looseCannon.id);
    expect(state.deck.chosenChampion?.id).toBe(jinxRebel.id);
    expect(state.deck.name).toBe("Keep draft");
  });
});
