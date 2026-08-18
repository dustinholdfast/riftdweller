import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { indexCards } from "@/lib/cardPool";
import { mainSlotsRemaining } from "@/lib/deck";
import { parseDeckText } from "@/lib/import";
import { toStoredDeck } from "@/lib/storage";
import {
  cancelDraftAutosave,
  capture,
  clearUndoSlot,
  useDeckStore,
} from "@/store/deckStore";
import {
  altarToUnity,
  fillerUnits,
  furyRune,
  jinxDemoOgn,
  jinxRebel,
  looseCannon,
  makeCard,
} from "./fixtures/cards";

const index = indexCards([
  looseCannon,
  jinxRebel,
  jinxDemoOgn,
  furyRune,
  altarToUnity,
]);

const emptyIndex = { byId: new Map(), byName: new Map() };

function resetStore() {
  cancelDraftAutosave();
  clearUndoSlot();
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

describe("useDeckStore undo slot", () => {
  it("captures before mutate so undo restores the previous deck", () => {
    useDeckStore.getState().setLegend(looseCannon);
    expect(useDeckStore.getState().deck.legend?.id).toBe(looseCannon.id);

    expect(useDeckStore.getState().undo(index)).toBe(true);

    const state = useDeckStore.getState();
    expect(state.deck.legend).toBeNull();
    expect(state.deck.id).toBe("test-deck");
    expect(state.dirty).toBe(true);
  });

  it("addCard does not capture", () => {
    expect(useDeckStore.getState().addCard(looseCannon).ok).toBe(true);
    expect(useDeckStore.getState().deck.legend?.id).toBe(looseCannon.id);
    expect(useDeckStore.getState().undo(index)).toBe(false);
    expect(useDeckStore.getState().deck.legend?.id).toBe(looseCannon.id);
  });

  it("no-op remove does not clobber the undo slot", () => {
    useDeckStore.getState().setLegend(looseCannon);
    useDeckStore.getState().removeCard("main", "missing-card");
    expect(useDeckStore.getState().deck.legend?.id).toBe(looseCannon.id);

    expect(useDeckStore.getState().undo(index)).toBe(true);
    expect(useDeckStore.getState().deck.legend).toBeNull();
  });

  it("undo with an empty index leaves the slot", () => {
    const error = vi.spyOn(toast, "error").mockImplementation(() => "");
    useDeckStore.getState().setLegend(looseCannon);

    expect(useDeckStore.getState().undo(emptyIndex)).toBe(false);
    expect(error).toHaveBeenCalledWith(
      "Can't undo until the card pool is ready.",
    );
    expect(useDeckStore.getState().deck.legend?.id).toBe(looseCannon.id);

    expect(useDeckStore.getState().undo(index)).toBe(true);
    expect(useDeckStore.getState().deck.legend).toBeNull();
    error.mockRestore();
  });

  it("applyStored does not capture", () => {
    useDeckStore.getState().setLegend(looseCannon);
    const imported = toStoredDeck({
      ...useDeckStore.getState().deck,
      id: "imported-deck",
      name: "Imported",
      legend: null,
      chosenChampion: jinxRebel,
    });

    useDeckStore.getState().applyStored(imported, index);

    const afterApply = useDeckStore.getState();
    expect(afterApply.deck.name).toBe("Imported");
    expect(afterApply.deck.legend).toBeNull();
    expect(afterApply.deck.chosenChampion?.id).toBe(jinxRebel.id);
    expect(afterApply.dirty).toBe(true);

    expect(useDeckStore.getState().undo(index)).toBe(true);
    const restored = useDeckStore.getState();
    expect(restored.deck.id).toBe("test-deck");
    expect(restored.deck.name).toBe("Untitled Deck");
    expect(restored.deck.legend).toBeNull();
    expect(restored.deck.chosenChampion).toBeNull();
  });

  it("same-id setLegend / setChosenChampion do not clobber the undo slot", () => {
    useDeckStore.getState().setLegend(looseCannon);
    useDeckStore.getState().setChosenChampion(jinxRebel);
    useDeckStore.getState().setChosenChampion(jinxRebel);
    useDeckStore.getState().setLegend(looseCannon);

    expect(useDeckStore.getState().undo(index)).toBe(true);
    expect(useDeckStore.getState().deck.chosenChampion).toBeNull();
    expect(useDeckStore.getState().deck.legend?.id).toBe(looseCannon.id);
  });

  it("same qty setMainQuantity does not clobber the undo slot", () => {
    expect(useDeckStore.getState().addCard(jinxDemoOgn).ok).toBe(true);
    useDeckStore.getState().setMainQuantity(jinxDemoOgn.name, 2);
    useDeckStore.getState().setMainQuantity(jinxDemoOgn.name, 2);

    expect(useDeckStore.getState().undo(index)).toBe(true);
    expect(useDeckStore.getState().deck.main[0]?.quantity).toBe(1);
  });

  it("qty 0 uses a Removed label", () => {
    const message = vi.spyOn(toast, "message").mockImplementation(() => "");
    expect(useDeckStore.getState().addCard(jinxDemoOgn).ok).toBe(true);
    useDeckStore.getState().setMainQuantity(jinxDemoOgn.name, 0);
    expect(message).toHaveBeenCalledWith(
      `Removed ${jinxDemoOgn.name}`,
      expect.objectContaining({ action: expect.any(Object) }),
    );
    expect(useDeckStore.getState().deck.main).toEqual([]);
    message.mockRestore();
  });

  it("import apply captures before applyStored so undo restores the previous deck", () => {
    useDeckStore.getState().setLegend(looseCannon);
    const parsed = parseDeckText(
      "// Rune Deck\n6 Fury Rune",
      index,
      "2026-08-18T00:00:00.000Z",
    );
    capture("Imported list");
    useDeckStore.getState().applyStored(parsed.stored, index);

    const imported = useDeckStore.getState();
    expect(imported.deck.runes[0]?.quantity).toBe(6);
    expect(imported.deck.legend).toBeNull();
    expect(imported.dirty).toBe(true);
    expect(imported.saved).toEqual([]);

    expect(useDeckStore.getState().undo(index)).toBe(true);
    const restored = useDeckStore.getState();
    expect(restored.deck.legend?.id).toBe(looseCannon.id);
    expect(restored.deck.runes).toEqual([]);
    expect(restored.deck.id).toBe("test-deck");
  });

  it("applyStored defaults dirty to true and accepts dirty: false", () => {
    const stored = toStoredDeck({
      ...useDeckStore.getState().deck,
      name: "From storage",
      legend: looseCannon,
    });
    useDeckStore.setState({ dirty: false });
    useDeckStore.getState().applyStored(stored, index);
    expect(useDeckStore.getState().dirty).toBe(true);
    expect(useDeckStore.getState().deck.legend?.id).toBe(looseCannon.id);

    useDeckStore.getState().applyStored(stored, index, { dirty: false });
    expect(useDeckStore.getState().dirty).toBe(false);
  });
});
