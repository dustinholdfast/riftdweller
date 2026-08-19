import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_FILTERS } from "@/components/builder/CardBrowser";
import {
  TYPEAHEAD_LIMIT,
  TypeaheadAdd,
  typeaheadHits,
} from "@/components/builder/TypeaheadAdd";
import { addCardToDeck, emptyDeck } from "@/lib/deck";
import {
  jinxDemoOgn,
  jinxDemoVen,
  makeCard,
  ognSprite,
  recruitNx,
  tokenBuff,
} from "./fixtures/cards";

const altArt = makeCard({
  ...jinxDemoOgn,
  id: "ogn-030-a",
  variant: "a",
});

describe("DEFAULT_FILTERS", () => {
  it("is exported with tokens and variants hidden and name sort", () => {
    expect(DEFAULT_FILTERS).toEqual({
      sets: [],
      factions: [],
      rarities: [],
      types: [],
      showVariants: false,
      showTokens: false,
      sort: "name",
    });
  });
});

describe("typeaheadHits", () => {
  it("ranks constructed matches by name", () => {
    const zebra = makeCard({ id: "z", name: "Zebra Bolt", type: "Spell" });
    const apple = makeCard({ id: "a", name: "Apple Bolt", type: "Spell" });
    const mango = makeCard({ id: "m", name: "Mango Bolt", type: "Spell" });
    const hits = typeaheadHits([zebra, apple, mango], "bolt");
    expect(hits.map((c) => c.name)).toEqual([
      "Apple Bolt",
      "Mango Bolt",
      "Zebra Bolt",
    ]);
  });

  it("caps results at 8", () => {
    const pool = Array.from({ length: 12 }, (_, i) =>
      makeCard({
        id: `alpha-${i}`,
        name: `Alpha ${String(i).padStart(2, "0")}`,
        type: "Unit",
      }),
    );
    const hits = typeaheadHits(pool, "alpha");
    expect(TYPEAHEAD_LIMIT).toBe(8);
    expect(hits).toHaveLength(8);
    expect(hits.map((c) => c.name)).toEqual([
      "Alpha 00",
      "Alpha 01",
      "Alpha 02",
      "Alpha 03",
      "Alpha 04",
      "Alpha 05",
      "Alpha 06",
      "Alpha 07",
    ]);
  });

  it("excludes tokens, unmarked tokens, and hidden variants", () => {
    const pool = [
      tokenBuff,
      recruitNx,
      ognSprite,
      altArt,
      jinxDemoOgn,
      jinxDemoVen,
    ];
    expect(typeaheadHits(pool, "buff").map((c) => c.id)).toEqual([]);
    expect(typeaheadHits(pool, "recruit").map((c) => c.id)).toEqual([]);
    expect(typeaheadHits(pool, "sprite").map((c) => c.id)).toEqual([]);
    expect(typeaheadHits(pool, "demolitionist").map((c) => c.id)).toEqual([
      jinxDemoOgn.id,
      jinxDemoVen.id,
    ]);
  });

  it("leaves addCardToDeck as a second reject for non-constructed", () => {
    const deck = emptyDeck();
    expect(addCardToDeck(deck, tokenBuff).ok).toBe(false);
    expect(addCardToDeck(deck, recruitNx).ok).toBe(false);
    expect(addCardToDeck(deck, ognSprite).ok).toBe(false);
  });
});

const applePie = makeCard({ id: "apple-pie", name: "Apple Pie", type: "Spell" });
const apricot = makeCard({ id: "apricot", name: "Apricot", type: "Spell" });

describe("TypeaheadAdd Enter", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  function flushDebounce() {
    act(() => {
      vi.advanceTimersByTime(150);
    });
  }

  it("adds the highlighted row, not a live-query rematch, during the debounce window", () => {
    const onAdd = vi.fn();
    render(<TypeaheadAdd cards={[applePie, apricot]} onAdd={onAdd} />);
    const input = screen.getByRole("combobox", { name: "Add card by name" });

    fireEvent.change(input, { target: { value: "ap" } });
    flushDebounce();
    expect(screen.getByRole("option", { name: /Apricot/ })).toBeInTheDocument();

    fireEvent.keyDown(input, { key: "ArrowDown" });
    fireEvent.change(input, { target: { value: "app" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onAdd.mock.calls[0]![0].id).toBe(apricot.id);
  });

  it("adds the first live match when Enter is pressed before the list appears", () => {
    const onAdd = vi.fn();
    render(<TypeaheadAdd cards={[applePie, apricot]} onAdd={onAdd} />);
    const input = screen.getByRole("combobox", { name: "Add card by name" });

    fireEvent.change(input, { target: { value: "apricot" } });
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(onAdd.mock.calls[0]![0].id).toBe(apricot.id);
  });

  it("does not reopen leftover hits after add when typing a new name", () => {
    const onAdd = vi.fn();
    render(<TypeaheadAdd cards={[applePie, apricot]} onAdd={onAdd} />);
    const input = screen.getByRole("combobox", { name: "Add card by name" });

    fireEvent.change(input, { target: { value: "ap" } });
    flushDebounce();
    fireEvent.keyDown(input, { key: "Enter" });
    expect(onAdd.mock.calls[0]![0].id).toBe(applePie.id);
    expect(input).toHaveValue("");
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();

    fireEvent.change(input, { target: { value: "apricot" } });
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument();
    fireEvent.keyDown(input, { key: "Enter" });

    expect(onAdd).toHaveBeenCalledTimes(2);
    expect(onAdd.mock.calls[1]![0].id).toBe(apricot.id);
  });
});
