import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { DeckPanel } from "@/components/builder/DeckPanel";
import { emptyDeck } from "@/lib/deck";
import { cancelDraftAutosave, useDeckStore } from "@/store/deckStore";
import { jinxRebel } from "./fixtures/cards";

function resetStore() {
  cancelDraftAutosave();
  useDeckStore.setState({
    deck: emptyDeck(),
    saved: [],
    activeSavedId: null,
    dirty: false,
  });
}

afterEach(() => {
  cleanup();
  cancelDraftAutosave();
  resetStore();
});

describe("DeckPanel Cards / List toggle", () => {
  it("keeps typeahead above the toggle and hides thumbs in List", () => {
    resetStore();
    const art = { ...jinxRebel, image: "https://example.com/jinx.png" };
    useDeckStore.setState({
      deck: { ...emptyDeck(), chosenChampion: art },
    });
    const { container } = render(
      <DeckPanel cards={[art]} onAdd={() => undefined} />,
    );

    const typeahead = screen.getByRole("combobox", { name: "Add card by name" });
    const listBtn = screen.getByRole("button", { name: "List" });
    expect(
      typeahead.compareDocumentPosition(listBtn) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(container.querySelector("img")).not.toBeNull();

    fireEvent.click(listBtn);
    expect(container.querySelector("img")).toBeNull();
    expect(
      screen.getByRole("combobox", { name: "Add card by name" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("group", { name: "Jinx, Rebel" }),
    ).toBeInTheDocument();
  });
});
