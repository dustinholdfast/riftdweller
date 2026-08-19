import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { DeckPanel } from "@/components/builder/DeckPanel";
import { ZoneChampion } from "@/components/builder/ZoneChampion";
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

describe("empty-zone silhouettes", () => {
  it("renders dashed placeholders that fire onEmptyCommand", () => {
    resetStore();
    const onEmptyCommand = vi.fn();
    render(
      <DeckPanel
        cards={[]}
        onAdd={() => undefined}
        onEmptyCommand={onEmptyCommand}
      />,
    );

    const legend = screen.getByRole("button", { name: /No Legend/ });
    expect(legend).toHaveClass("border-dashed", "border-amber-500/40");
    fireEvent.click(legend);
    expect(onEmptyCommand).toHaveBeenLastCalledWith({ types: ["Legend"] });

    fireEvent.click(screen.getByRole("button", { name: /No Chosen Champion/ }));
    expect(onEmptyCommand).toHaveBeenLastCalledWith({ types: ["Unit"] });

    fireEvent.click(screen.getByRole("button", { name: /Main is empty/ }));
    expect(onEmptyCommand).toHaveBeenLastCalledWith({
      types: ["Unit", "Spell", "Gear"],
    });

    fireEvent.click(screen.getByRole("button", { name: /No Runes/ }));
    expect(onEmptyCommand).toHaveBeenLastCalledWith({ types: ["Rune"] });

    const battlefields = screen.getByRole("button", {
      name: /No Battlefields/,
    });
    expect(battlefields).toHaveClass("aspect-[16/9]", "border-teal-500/40");
    fireEvent.click(battlefields);
    expect(onEmptyCommand).toHaveBeenLastCalledWith({
      types: ["Battlefield"],
    });
  });

  it("keeps pairing helper text when a champion is set", () => {
    resetStore();
    useDeckStore.setState({
      deck: { ...emptyDeck(), chosenChampion: jinxRebel },
    });
    render(<ZoneChampion />);
    expect(
      screen.getByText(/Can.t verify this pairing/),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /No Chosen Champion/ }),
    ).not.toBeInTheDocument();
  });
});
