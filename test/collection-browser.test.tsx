import { readFileSync } from "node:fs";
import type { ReactElement } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CardGrid,
  estimateRowSize,
  ROW_ESTIMATE_ART,
  ROW_ESTIMATE_ART_2COL,
  ROW_ESTIMATE_ART_3COL,
  ROW_ESTIMATE_STEPPER,
  ROW_ESTIMATE_STEPPER_2COL,
  ROW_ESTIMATE_STEPPER_3COL,
} from "@/components/builder/CardGrid";
import { CardTile } from "@/components/builder/CardTile";
import { TooltipProvider } from "@/components/ui/tooltip";
import { indexCards } from "@/lib/cardPool";
import { applyOwnershipFacet, visibilityCards } from "@/lib/collection";
import { setCompletion } from "@/lib/collection";
import { cancelWishlistAutosave, useWishlistStore } from "@/store/wishlistStore";
import { jinxDemoOgn, jinxRebel, makeCard } from "./fixtures/cards";

const jinxArt = makeCard({
  ...jinxRebel,
  image: "https://example.test/jinx.jpg",
});
const jinxAlt = makeCard({
  ...jinxRebel,
  id: "ogn-031-a",
  variant: "a",
  image: "https://example.test/jinx-a.jpg",
});

afterEach(() => {
  cleanup();
  cancelWishlistAutosave();
  useWishlistStore.setState({
    wanted: [],
    entries: [],
    index: { byId: new Map(), byName: new Map() },
    updatedAt: "",
    hydrated: false,
    isTracking: false,
    persistLocked: false,
    generation: 0,
  });
});

function wrap(ui: ReactElement) {
  return render(<TooltipProvider>{ui}</TooltipProvider>);
}

describe("CardTile collection vs builder", () => {
  it("omits Add aria and does not throw without onAdd", () => {
    wrap(
      <CardTile
        card={jinxRebel}
        onPreview={() => {}}
        ownedQty={0}
        onIncrement={() => {}}
        onDecrement={() => {}}
      />,
    );
    expect(screen.queryByRole("button", { name: /Add Jinx/ })).toBeNull();
    fireEvent.click(screen.getAllByText("Jinx, Rebel")[0]!);
  });

  it("builder click still calls onAdd", () => {
    const onAdd = vi.fn();
    wrap(
      <CardTile
        card={jinxRebel}
        onAdd={onAdd}
        onPreview={() => {}}
        onSetChampion={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Add Jinx, Rebel" }));
    expect(onAdd).toHaveBeenCalled();
  });

  it("overlays name only on builder art; collection also shows set #", () => {
    const { container: builder } = wrap(
      <CardTile card={jinxArt} onAdd={() => {}} onPreview={() => {}} />,
    );
    expect(builder.querySelector("article")?.getAttribute("title")).toBe(
      "Jinx, Rebel · OGN #31",
    );
    const { container: alt } = wrap(
      <CardTile card={jinxAlt} onAdd={() => {}} onPreview={() => {}} />,
    );
    expect(alt.querySelector("article")?.getAttribute("title")).toBe(
      "Jinx, Rebel · OGN #31 a",
    );
    expect(builder.textContent).toContain("Jinx, Rebel");
    expect(builder.textContent).not.toContain("OGN #31");

    cleanup();
    const { container: collection } = wrap(
      <CardTile
        card={jinxArt}
        onPreview={() => {}}
        showStepper
        ownedQty={1}
        onIncrement={() => {}}
        onDecrement={() => {}}
      />,
    );
    expect(collection.textContent).toContain("Jinx, Rebel");
    expect(collection.textContent).toContain("OGN #31");
    expect(collection.querySelector(".pointer-events-none.absolute.inset-x-0.bottom-0")).not.toBeNull();
    expect(screen.queryByRole("button", { name: /Add Jinx/ })).toBeNull();
  });

  it("places crown and preview at the top of the art", () => {
    wrap(
      <CardTile
        card={jinxArt}
        onAdd={() => {}}
        onPreview={() => {}}
        onSetChampion={() => {}}
      />,
    );
    expect(screen.getByRole("button", { name: "Set Jinx, Rebel as Chosen Champion" }).className).toContain(
      "top-8",
    );
    expect(screen.getByRole("button", { name: "Set Jinx, Rebel as Chosen Champion" }).className).toContain(
      "left-1",
    );
    expect(screen.getByRole("button", { name: "Preview Jinx, Rebel" }).className).toContain(
      "top-8",
    );
    expect(screen.getByRole("button", { name: "Preview Jinx, Rebel" }).className).toContain(
      "right-1",
    );
  });

  it("keeps set # and owned badge on the no-art placeholder", () => {
    const { container: collection } = wrap(
      <CardTile
        card={jinxRebel}
        onPreview={() => {}}
        showStepper
        ownedQty={1}
        onIncrement={() => {}}
        onDecrement={() => {}}
      />,
    );
    expect(collection.textContent).toContain("OGN #31");
    expect(collection.querySelector("img")).toBeNull();

    cleanup();
    wrap(
      <CardTile
        card={jinxRebel}
        onAdd={() => {}}
        onPreview={() => {}}
        ownedQty={3}
      />,
    );
    expect(screen.getByTitle("Own 3")).toHaveTextContent("3");
    expect(screen.queryByText("OGN #31")).toBeNull();
  });

  it("hides the want badge until the wishlist is tracking", () => {
    cancelWishlistAutosave();
    useWishlistStore.setState({
      wanted: [],
      entries: [],
      index: { byId: new Map(), byName: new Map() },
      updatedAt: "",
      hydrated: true,
      isTracking: false,
      persistLocked: false,
      generation: 0,
    });
    wrap(
      <CardTile
        card={jinxRebel}
        onAdd={() => {}}
        onPreview={() => {}}
      />,
    );
    expect(screen.queryByTitle(/^Want \d/)).toBeNull();
    expect(screen.queryByText(/^W \d/)).toBeNull();
  });

  it("heart increments want and does not call onAdd", () => {
    cancelWishlistAutosave();
    useWishlistStore.setState({
      wanted: [],
      entries: [],
      index: { byId: new Map(), byName: new Map() },
      updatedAt: "",
      hydrated: false,
      isTracking: false,
      persistLocked: false,
      generation: 0,
    });
    useWishlistStore.getState().hydrateFromStorage(indexCards([jinxRebel]));
    const onAdd = vi.fn();
    wrap(
      <CardTile
        card={jinxRebel}
        onAdd={onAdd}
        onPreview={() => {}}
        onSetChampion={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Want Jinx, Rebel" }));
    expect(onAdd).not.toHaveBeenCalled();
    expect(useWishlistStore.getState().wanted).toEqual([
      { cardId: jinxRebel.id, quantity: 1 },
    ]);
    fireEvent.click(screen.getByRole("button", { name: "Want Jinx, Rebel" }), {
      shiftKey: true,
    });
    expect(onAdd).not.toHaveBeenCalled();
    expect(useWishlistStore.getState().wanted).toEqual([
      { cardId: jinxRebel.id, quantity: 4 },
    ]);
    expect(screen.getByTitle("Want 4")).toHaveTextContent("W 4");
    expect(screen.getByTitle("Want 4").className).toMatch(/outline|border/);
  });
});

function artRowPx(
  container: number,
  cols: number,
  gap: number,
  pb: number,
  stepper: boolean,
) {
  const tile = (container - (cols - 1) * gap) / cols;
  return tile * (7 / 5) + pb + 2 + (stepper ? 44 : 0);
}

function stubBox(width: number, height: number) {
  const prevH = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetHeight");
  const prevW = Object.getOwnPropertyDescriptor(HTMLElement.prototype, "offsetWidth");
  Object.defineProperty(HTMLElement.prototype, "offsetHeight", {
    configurable: true,
    get() {
      return height;
    },
  });
  Object.defineProperty(HTMLElement.prototype, "offsetWidth", {
    configurable: true,
    get() {
      return width;
    },
  });
  return () => {
    if (prevH) Object.defineProperty(HTMLElement.prototype, "offsetHeight", prevH);
    else delete (HTMLElement.prototype as { offsetHeight?: unknown }).offsetHeight;
    if (prevW) Object.defineProperty(HTMLElement.prototype, "offsetWidth", prevW);
    else delete (HTMLElement.prototype as { offsetWidth?: unknown }).offsetWidth;
  };
}

describe("CardGrid virtualizer estimates", () => {
  it("over-estimates 2/3/4-col rows and still measures elements", () => {
    expect(ROW_ESTIMATE_ART).toBe(292);
    expect(ROW_ESTIMATE_STEPPER).toBe(336);
    expect(estimateRowSize(false, 4)).toBe(ROW_ESTIMATE_ART);
    expect(estimateRowSize(true, 4)).toBe(ROW_ESTIMATE_STEPPER);
    expect(estimateRowSize(false, 2)).toBe(ROW_ESTIMATE_ART_2COL);
    expect(estimateRowSize(true, 2)).toBe(ROW_ESTIMATE_STEPPER_2COL);
    expect(estimateRowSize(false, 3)).toBe(ROW_ESTIMATE_ART_3COL);
    expect(estimateRowSize(true, 3)).toBe(ROW_ESTIMATE_STEPPER_3COL);

    // 2-col mobile full-bleed ~639, 2-col collection md ~1023, 2-col builder md ~1023
    expect(estimateRowSize(false, 2)).toBeGreaterThanOrEqual(artRowPx(607, 2, 8, 8, false));
    expect(estimateRowSize(true, 2)).toBeGreaterThanOrEqual(artRowPx(607, 2, 8, 8, true));
    expect(estimateRowSize(true, 2)).toBeGreaterThanOrEqual(artRowPx(570, 2, 12, 12, true));
    expect(estimateRowSize(false, 2)).toBeGreaterThanOrEqual(artRowPx(488, 2, 12, 12, false));
    // 3-col sm full-bleed ~767; 4-col xl collection ~1280
    expect(estimateRowSize(false, 3)).toBeGreaterThanOrEqual(artRowPx(735, 3, 12, 12, false));
    expect(estimateRowSize(true, 3)).toBeGreaterThanOrEqual(artRowPx(735, 3, 12, 12, true));
    expect(estimateRowSize(false, 4)).toBeGreaterThanOrEqual(artRowPx(720, 4, 12, 12, false));
    expect(estimateRowSize(true, 4)).toBeGreaterThanOrEqual(artRowPx(720, 4, 12, 12, true));

    const gridSrc = readFileSync("components/builder/CardGrid.tsx", "utf8");
    expect(gridSrc).toContain("virtualizer.measureElement");
    expect(gridSrc).toContain("data-index");

    const restore = stubBox(400, 800);
    try {
      const { container } = wrap(
        <CardGrid
          cards={[jinxArt, jinxDemoOgn]}
          onAdd={() => {}}
          onPreview={() => {}}
          onSetChampion={() => {}}
        />,
      );
      expect(container.querySelector("[data-index]")).not.toBeNull();
      expect(container.querySelector("[data-index]")?.getAttribute("data-index")).toBe(
        "0",
      );
    } finally {
      restore();
    }
  });
});

describe("setCompletion ignores search-shaped subsets", () => {
  it("visibility without search is stable", () => {
    const alt = makeCard({ ...jinxDemoOgn, id: "ogn-030-a", variant: "a" });
    const pool = [jinxDemoOgn, alt, jinxRebel];
    const visible = visibilityCards(pool, {
      showVariants: false,
      showTokens: false,
    });
    const rows = setCompletion([{ card: jinxDemoOgn, quantity: 1 }], visible);
    const searched = setCompletion(
      [{ card: jinxDemoOgn, quantity: 1 }],
      visibilityCards(pool, { showVariants: false, showTokens: false }),
    );
    expect(rows).toEqual(searched);
    expect(applyOwnershipFacet(visible, "owned", new Map([[jinxDemoOgn.id, 1]]))).toHaveLength(1);
  });
});
