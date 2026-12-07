import { describe, expect, it } from "vitest";
import type { Signal } from "@builder.io/qwik";
import {
  computeSelectionFlags,
  getSelectedIds,
  toggleBatchRowSelection,
  toggleSingleRowSelection,
} from "../components/qwikTable/selection";

const createMockSignal = <T>(initial: T): Signal<T> =>
  ({ value: initial }) as Signal<T>;

interface Item {
  id: number;
  group: string;
}

const items: Item[] = [
  { id: 1, group: "a" },
  { id: 2, group: "a" },
  { id: 3, group: "b" },
];

describe("getSelectedIds", () => {
  it("returns only keys with truthy selection values", () => {
    expect(getSelectedIds({ "1": true, "2": false, "3": true })).toEqual([
      "1",
      "3",
    ]);
  });
});

describe("toggleSingleRowSelection", () => {
  it("replaces previous selection in single mode and deselects when clicked again", () => {
    const sig = createMockSignal<Record<string, boolean>>({ "1": true });

    expect(toggleSingleRowSelection(sig, "2", "single")).toEqual(["2"]);
    expect(sig.value).toEqual({ "2": true });

    expect(toggleSingleRowSelection(sig, "2", "single")).toEqual([]);
    expect(sig.value).toEqual({});
  });

  it("accumulates and toggles individual rows independently in multiple mode", () => {
    const sig = createMockSignal<Record<string, boolean>>({ "1": true });

    expect(toggleSingleRowSelection(sig, "2", "multiple")).toEqual(["1", "2"]);
    expect(toggleSingleRowSelection(sig, "1", "multiple")).toEqual(["2"]);
    expect(sig.value).toEqual({ "2": true });
  });
});

describe("toggleBatchRowSelection", () => {
  it("returns current selected ids unchanged when rows array is empty", () => {
    const sig = createMockSignal<Record<string, boolean>>({ "1": true });
    expect(toggleBatchRowSelection(sig, [], ["id"])).toEqual(["1"]);
  });

  it("selects all rows in the batch when none or only some are selected", () => {
    const sig = createMockSignal<Record<string, boolean>>({ "1": true });

    const selected = toggleBatchRowSelection(sig, items, ["id"]);
    expect(selected).toEqual(["1", "2", "3"]);
    expect(sig.value).toEqual({ "1": true, "2": true, "3": true });
  });

  it("uses O(1) reset to empty object when all rows in batch are selected and no others exist", () => {
    const sig = createMockSignal<Record<string, boolean>>({
      "1": true,
      "2": true,
      "3": true,
    });

    const selected = toggleBatchRowSelection(sig, items, ["id"]);
    expect(selected).toEqual([]);
    expect(sig.value).toEqual({});
  });

  it("deselects only the batch rows while preserving selections from other pages", () => {
    const sig = createMockSignal<Record<string, boolean>>({
      "1": true,
      "2": true,
      "99": true,
    });

    const pageRows = items.slice(0, 2);
    const selected = toggleBatchRowSelection(sig, pageRows, ["id"]);
    expect(selected).toEqual(["99"]);
    expect(sig.value).toEqual({ "99": true });
  });

  it("supports composite rowKeyFields", () => {
    const sig = createMockSignal<Record<string, boolean>>({});
    const selected = toggleBatchRowSelection(sig, items, ["group", "id"]);
    expect(selected).toEqual(["a-1", "a-2", "b-3"]);
  });
});

describe("computeSelectionFlags", () => {
  it("returns all false flags when selectionMap is undefined", () => {
    expect(
      computeSelectionFlags(undefined, items.slice(0, 2), items, ["id"]),
    ).toEqual({
      isAllPageSelected: false,
      isSomePageSelected: false,
      isAllRowsSelected: false,
    });
  });

  it("computes indeterminate page state when a subset of pageRows is selected", () => {
    const pageRows = items.slice(0, 2);
    const flags = computeSelectionFlags({ "1": true }, pageRows, items, ["id"]);

    expect(flags).toEqual({
      isAllPageSelected: false,
      isSomePageSelected: true,
      isAllRowsSelected: false,
    });
  });

  it("computes isAllPageSelected true without isAllRowsSelected when only current page is selected", () => {
    const pageRows = items.slice(0, 2);
    const flags = computeSelectionFlags(
      { "1": true, "2": true },
      pageRows,
      items,
      ["id"],
    );

    expect(flags).toEqual({
      isAllPageSelected: true,
      isSomePageSelected: false,
      isAllRowsSelected: false,
    });
  });

  it("computes both isAllPageSelected and isAllRowsSelected true when every row is selected", () => {
    const flags = computeSelectionFlags(
      { "1": true, "2": true, "3": true },
      items.slice(0, 2),
      items,
      ["id"],
    );

    expect(flags).toEqual({
      isAllPageSelected: true,
      isSomePageSelected: false,
      isAllRowsSelected: true,
    });
  });

  it("handles empty pageRows and allRows gracefully", () => {
    expect(computeSelectionFlags({ "1": true }, [], [], ["id"])).toEqual({
      isAllPageSelected: false,
      isSomePageSelected: false,
      isAllRowsSelected: false,
    });
  });
});
