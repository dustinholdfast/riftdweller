import { useState } from "react";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ExportModal } from "@/components/builder/ExportModal";
import {
  flattenProxyPrintings,
  ProxySheet,
} from "@/components/builder/ProxySheet";
import { emptyDeck } from "@/lib/deck";
import { cancelDraftAutosave, useDeckStore } from "@/store/deckStore";
import {
  altarToUnity,
  calmRune,
  furyRune,
  jinxDemoOgn,
  jinxRebel,
  looseCannon,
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

describe("flattenProxyPrintings", () => {
  it("expands legend, champion, main/rune qty, and each battlefield", () => {
    const deck = {
      ...emptyDeck("Legal Jinx"),
      legend: looseCannon,
      chosenChampion: jinxRebel,
      main: [{ card: jinxDemoOgn, quantity: 3 }],
      runes: [
        { card: furyRune, quantity: 2 },
        { card: calmRune, quantity: 1 },
      ],
      battlefields: [altarToUnity],
    };

    expect(flattenProxyPrintings(deck).map((c) => c.id)).toEqual([
      looseCannon.id,
      jinxRebel.id,
      jinxDemoOgn.id,
      jinxDemoOgn.id,
      jinxDemoOgn.id,
      furyRune.id,
      furyRune.id,
      calmRune.id,
      altarToUnity.id,
    ]);
  });

  it("skips empty slots", () => {
    expect(flattenProxyPrintings(emptyDeck())).toEqual([]);
  });
});

describe("ProxySheet", () => {
  it("portals #proxy-sheet to document.body with eager full images", async () => {
    const art = makeCard({
      id: "art-1",
      name: "Art Card",
      type: "Unit",
      image: "https://example.test/full.png",
      image_thumb: {
        small: "https://example.test/s.png",
        medium: "https://example.test/m.png",
        large: "https://example.test/l.png",
      },
    });
    useDeckStore.setState({
      deck: { ...emptyDeck(), legend: art },
    });

    render(<ProxySheet />);

    await waitFor(() => {
      expect(document.getElementById("proxy-sheet")).not.toBeNull();
    });
    const el = document.getElementById("proxy-sheet");
    expect(el?.parentElement).toBe(document.body);
    expect(el).toHaveClass("hidden", "print:block");
    expect(document.documentElement).toHaveClass("proxy-print");

    const img = el?.querySelector("img");
    expect(img).toHaveAttribute("src", "https://example.test/full.png");
    expect(img).toHaveAttribute("loading", "eager");
    expect(img).toHaveClass("object-contain");

    cleanup();
    expect(document.documentElement).not.toHaveClass("proxy-print");
  });
});

function OpenExport() {
  const [open, setOpen] = useState(true);
  return <ExportModal open={open} onOpenChange={setOpen} />;
}

describe("ExportModal print", () => {
  it("prints from a button next to Copy / Download and keeps Import/Share", async () => {
    const print = vi.spyOn(window, "print").mockImplementation(() => {});
    render(<OpenExport />);

    expect(
      screen.getByRole("tab", { name: "Import" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("tab", { name: "Share" }),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Copy" })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Download" }),
    ).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Print / Proxies" }));
    expect(print).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(print).toHaveBeenCalledOnce();
    });
    expect(
      screen.queryByRole("button", { name: "Print / Proxies" }),
    ).not.toBeInTheDocument();
    expect(document.getElementById("proxy-sheet")).not.toBeNull();
    print.mockRestore();
  });
});
