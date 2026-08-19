import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import ErrorPage from "@/app/error";
import { cacheChipLabel } from "@/components/builder/BuilderHeader";
import { DeckRow } from "@/components/builder/DeckRow";
import { EmptyState, loadingCopy } from "@/components/builder/EmptyState";
import { clearCardCache } from "@/lib/cardPool";
import { jinxRebel } from "./fixtures/cards";

vi.mock("@/lib/cardPool", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/cardPool")>();
  return {
    ...actual,
    clearCardCache: vi.fn().mockResolvedValue(undefined),
  };
});

afterEach(() => {
  cleanup();
});

describe("loadingCopy / cacheChipLabel", () => {
  it("uses Fetching n/total on first run and refresh", () => {
    expect(loadingCopy(true, { n: 400, total: 1180 })).toBe(
      "Fetching 400/1180",
    );
    expect(loadingCopy(true, null)).toBe("Fetching the card pool…");
    expect(
      cacheChipLabel({
        meta: {
          fetchedAt: new Date().toISOString(),
          totalCount: 1180,
          stale: false,
        },
        refreshing: true,
        progress: { n: 400, total: 1180 },
        poolSize: 1180,
        offline: false,
      }),
    ).toBe("Fetching 400/1180");
  });

  it("uses Offline chip copy when refresh failed but a cache exists", () => {
    expect(
      cacheChipLabel({
        meta: {
          fetchedAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString(),
          totalCount: 1180,
          stale: true,
        },
        refreshing: false,
        progress: null,
        poolSize: 1180,
        offline: true,
      }),
    ).toMatch(/^Offline · cached /);
  });
});

describe("EmptyState", () => {
  it("shows first-run progress and a skeleton", () => {
    render(
      <EmptyState
        error={null}
        blocking
        progress={{ n: 400, total: 1180 }}
        onRetry={() => undefined}
      />,
    );
    expect(screen.getByText("Fetching 400/1180")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "400",
    );
    expect(
      screen.queryByRole("heading", { name: "Riftdweller" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("img", { name: "Riftdweller" })).toBeInTheDocument();
  });

  it("shows a fatal fetch error with Retry", () => {
    const onRetry = vi.fn();
    render(
      <EmptyState
        error={new Error("network down")}
        blocking={false}
        progress={null}
        onRetry={onRetry}
      />,
    );
    expect(screen.getByText(/Couldn.t load the card pool/)).toBeInTheDocument();
    expect(
      screen.queryByRole("heading", { name: "Riftdweller" }),
    ).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});

describe("DeckRow keyboard qty", () => {
  it("handles + = - 1-3 Backspace and c on a focused row", () => {
    const onIncrement = vi.fn();
    const onDecrement = vi.fn();
    const onRemove = vi.fn();
    const onSetQuantity = vi.fn();
    render(
      <DeckRow
        card={jinxRebel}
        quantity={2}
        onIncrement={onIncrement}
        onDecrement={onDecrement}
        onRemove={onRemove}
        onSetQuantity={onSetQuantity}
      />,
    );
    const row = screen.getByRole("group", { name: /Jinx, Rebel, 2/ });
    fireEvent.keyDown(row, { key: "+" });
    fireEvent.keyDown(row, { key: "=" });
    fireEvent.keyDown(row, { key: "-" });
    fireEvent.keyDown(row, { key: "3" });
    fireEvent.keyDown(row, { key: "Backspace" });
    fireEvent.keyDown(row, { key: "c" });
    expect(onIncrement).toHaveBeenCalledTimes(2);
    expect(onDecrement).toHaveBeenCalledTimes(2);
    expect(onSetQuantity).toHaveBeenCalledWith(3);
    expect(onRemove).toHaveBeenCalledOnce();
  });

  it("uses Backspace to remove when there is no decrement handler", () => {
    const onRemove = vi.fn();
    render(<DeckRow card={jinxRebel} onRemove={onRemove} />);
    fireEvent.keyDown(screen.getByRole("group", { name: "Jinx, Rebel" }), {
      key: "Backspace",
    });
    expect(onRemove).toHaveBeenCalledOnce();
  });

  it("hides the thumb when compact and keeps qty keys", () => {
    const onIncrement = vi.fn();
    const onDecrement = vi.fn();
    const onSetQuantity = vi.fn();
    const onRemove = vi.fn();
    const art = {
      ...jinxRebel,
      image: "https://example.com/jinx.png",
    };
    const { container, rerender } = render(
      <DeckRow
        card={art}
        quantity={2}
        onIncrement={onIncrement}
        onDecrement={onDecrement}
        onSetQuantity={onSetQuantity}
        onRemove={onRemove}
      />,
    );
    expect(container.querySelector("img")).not.toBeNull();
    rerender(
      <DeckRow
        card={art}
        quantity={2}
        compact
        onIncrement={onIncrement}
        onDecrement={onDecrement}
        onSetQuantity={onSetQuantity}
        onRemove={onRemove}
      />,
    );
    expect(container.querySelector("img")).toBeNull();
    const row = screen.getByRole("group", { name: /Jinx, Rebel, 2/ });
    fireEvent.keyDown(row, { key: "+" });
    fireEvent.keyDown(row, { key: "-" });
    fireEvent.keyDown(row, { key: "3" });
    fireEvent.keyDown(row, { key: "c" });
    expect(onIncrement).toHaveBeenCalledOnce();
    expect(onDecrement).toHaveBeenCalledOnce();
    expect(onSetQuantity).toHaveBeenCalledWith(3);
    expect(onRemove).toHaveBeenCalledOnce();
  });
});

describe("app/error.tsx", () => {
  it("offers Reload and Clear card cache", async () => {
    const reset = vi.fn();
    const reload = vi.fn();
    vi.stubGlobal("location", { ...window.location, reload });
    render(
      <ErrorPage error={Object.assign(new Error("boom"), { digest: "x" })} reset={reset} />,
    );
    fireEvent.click(screen.getByRole("button", { name: "Reload" }));
    expect(reset).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole("button", { name: "Clear card cache" }));
    await vi.waitFor(() => {
      expect(clearCardCache).toHaveBeenCalledOnce();
    });
    expect(reload).toHaveBeenCalledOnce();
    vi.unstubAllGlobals();
  });
});
