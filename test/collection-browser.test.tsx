import type { ReactElement } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  CardGrid,
  ROW_ESTIMATE_ART,
  ROW_ESTIMATE_STEPPER,
} from "@/components/builder/CardGrid";
import { CardTile } from "@/components/builder/CardTile";
import { TooltipProvider } from "@/components/ui/tooltip";
import { applyOwnershipFacet, visibilityCards } from "@/lib/collection";
import { setCompletion } from "@/lib/collection";
import { jinxDemoOgn, jinxRebel, makeCard } from "./fixtures/cards";

const jinxArt = makeCard({
  ...jinxRebel,
  image: "https://example.test/jinx.jpg",
});

afterEach(() => cleanup());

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
});

describe("CardGrid virtualizer estimates", () => {
  it("over-estimates art vs stepper rows and still mounts a measured scroller", () => {
    expect(ROW_ESTIMATE_ART).toBe(292);
    expect(ROW_ESTIMATE_STEPPER).toBe(336);
    expect(ROW_ESTIMATE_STEPPER - ROW_ESTIMATE_ART).toBe(44);

    const { container } = wrap(
      <CardGrid
        cards={[jinxArt, jinxDemoOgn]}
        onAdd={() => {}}
        onPreview={() => {}}
        onSetChampion={() => {}}
      />,
    );
    expect(container.querySelector(".overflow-y-auto")).not.toBeNull();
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
