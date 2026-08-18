import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { domainCounts, runeDomainCounts } from "@/components/builder/DomainPie";
import { energyBucketFor, energyCurve } from "@/components/builder/EnergyCurve";
import { LegalityBanner } from "@/components/builder/LegalityBanner";
import { emptyDeck, mainProgressLabel } from "@/lib/deck";
import { cancelDraftAutosave, useDeckStore } from "@/store/deckStore";
import {
  bannedJinx,
  calmRune,
  furyRune,
  happyPathDeck,
  jinxRebel,
  makeCard,
} from "./fixtures/cards";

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

describe("domainCounts", () => {
  it("counts Main quantities plus Chosen Champion by primary domain", () => {
    const mindUnit = makeCard({
      id: "mind-1",
      name: "Mind Unit",
      type: "Unit",
      domains: ["Colorless", "Mind"],
    });
    const deck = happyPathDeck({
      chosenChampion: jinxRebel,
      main: [
        { card: jinxRebel, quantity: 2 },
        { card: mindUnit, quantity: 3 },
      ],
    });
    expect(domainCounts(deck)).toEqual([
      { key: "fury", label: "Fury", count: 3 },
      { key: "mind", label: "Mind", count: 3 },
    ]);
  });

  it("buckets runes separately as a 12-count split", () => {
    const deck = happyPathDeck({
      runes: [
        { card: furyRune, quantity: 6 },
        { card: calmRune, quantity: 6 },
      ],
    });
    expect(runeDomainCounts(deck).map((r) => r.count).join("/")).toBe("6/6");
  });
});

describe("energyCurve", () => {
  it("puts null energy in X, not 0, and labels the champion separately", () => {
    const noCost = makeCard({
      id: "gear-1",
      name: "No Cost Gear",
      type: "Gear",
      domains: ["Fury"],
      stats: null,
    });
    const seven = makeCard({
      id: "big-1",
      name: "Big Unit",
      type: "Unit",
      domains: ["Fury"],
      stats: { energy: 8, might: 8, power: 0 },
    });
    const deck = happyPathDeck({
      chosenChampion: jinxRebel,
      main: [
        { card: noCost, quantity: 2 },
        { card: seven, quantity: 1 },
      ],
    });
    expect(energyBucketFor(noCost)).toBe("X");
    expect(energyBucketFor(seven)).toBe("7+");
    const curve = energyCurve(deck);
    expect(curve.find((b) => b.key === "X")).toEqual({
      key: "X",
      main: 2,
      champion: 0,
    });
    expect(curve.find((b) => b.key === "7+")).toEqual({
      key: "7+",
      main: 1,
      champion: 0,
    });
    expect(curve.find((b) => b.key === "2")).toEqual({
      key: "2",
      main: 0,
      champion: 1,
    });
    expect(curve.find((b) => b.key === "0")).toEqual({
      key: "0",
      main: 0,
      champion: 0,
    });
  });
});

describe("mainProgressLabel", () => {
  it("is the only Main progress string (sum of main / 40)", () => {
    const deck = happyPathDeck({ main: [{ card: jinxRebel, quantity: 3 }] });
    expect(mainProgressLabel(deck)).toBe("3 / 40");
  });
});

describe("LegalityBanner", () => {
  it("is red for an empty deck and lists validateDeck messages", () => {
    useDeckStore.setState({ deck: emptyDeck() });
    render(<LegalityBanner />);
    expect(screen.getByRole("status")).toHaveAttribute("data-state", "illegal");
    expect(screen.getByText("Select a Legend.")).toBeInTheDocument();
    expect(screen.getByText("Select a Chosen Champion.")).toBeInTheDocument();
  });

  it("is green for a complete legal deck", () => {
    useDeckStore.setState({ deck: happyPathDeck() });
    render(<LegalityBanner />);
    expect(screen.getByRole("status")).toHaveAttribute("data-state", "legal");
    expect(screen.getByText("Legal")).toBeInTheDocument();
  });

  it("is amber for an actionable banned-card warning", () => {
    const legal = happyPathDeck();
    useDeckStore.setState({
      deck: {
        ...legal,
        main: legal.main.map((e, i) =>
          i === 0 ? { ...e, card: bannedJinx } : e,
        ),
      },
    });
    render(<LegalityBanner />);
    expect(screen.getByRole("status")).toHaveAttribute("data-state", "warning");
    expect(screen.getByText(/marked banned/)).toBeInTheDocument();
  });
});
