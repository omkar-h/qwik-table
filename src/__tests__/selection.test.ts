import { describe, expect, it } from "vitest";
import {
  computeSelectionFlags,
  getSelectedIds,
  toggleBatchRowSelection,
  toggleSingleRowSelection,
} from "../components/qwikTable/selection";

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
    const selection = { "1": true };

    expect(toggleSingleRowSelection(selection, "2", "single")).toEqual(["2"]);
    expect(selection).toEqual({ "2": true });

    expect(toggleSingleRowSelection(selection, "2", "single")).toEqual([]);
    expect(selection).toEqual({});
  });

  it("accumulates and toggles individual rows independently in multiple mode", () => {
    const selection = { "1": true };

    expect(toggleSingleRowSelection(selection, "2", "multiple")).toEqual([
      "1",
      "2",
    ]);
    expect(toggleSingleRowSelection(selection, "1", "multiple")).toEqual(["2"]);
    expect(selection).toEqual({ "2": true });
  });

  it("does not toggle a disabled row", () => {
    const selection = { "1": true };

    expect(
      toggleSingleRowSelection(selection, "1", "multiple", { "1": true }),
    ).toEqual(["1"]);
    expect(selection).toEqual({ "1": true });
  });
});

describe("toggleBatchRowSelection", () => {
  it("returns current selected ids unchanged when rows array is empty", () => {
    const selection = { "1": true };
    expect(toggleBatchRowSelection(selection, [], ["id"])).toEqual(["1"]);
  });

  it("selects all rows in the batch when none or only some are selected", () => {
    const selection = { "1": true };

    const selected = toggleBatchRowSelection(selection, items, ["id"]);
    expect(selected).toEqual(["1", "2", "3"]);
    expect(selection).toEqual({ "1": true, "2": true, "3": true });
  });

  it("deselects all rows in the batch when all are selected and no others exist", () => {
    const selection = {
      "1": true,
      "2": true,
      "3": true,
    };

    const selected = toggleBatchRowSelection(selection, items, ["id"]);
    expect(selected).toEqual([]);
    expect(selection).toEqual({});
  });

  it("deselects only the batch rows while preserving selections from other pages", () => {
    const selection = {
      "1": true,
      "2": true,
      "99": true,
    };

    const pageRows = items.slice(0, 2);
    const selected = toggleBatchRowSelection(selection, pageRows, ["id"]);
    expect(selected).toEqual(["99"]);
    expect(selection).toEqual({ "99": true });
  });

  it("supports composite rowKeyFields", () => {
    const selection: Record<string, boolean> = {};
    const selected = toggleBatchRowSelection(selection, items, ["group", "id"]);
    expect(selected).toEqual(["a-1", "a-2", "b-3"]);
  });

  it("skips disabled rows and preserves their current selection", () => {
    const selection = { "2": true };

    expect(
      toggleBatchRowSelection(selection, items, ["id"], { "2": true }),
    ).toEqual(["1", "2", "3"]);
    expect(selection).toEqual({ "1": true, "2": true, "3": true });

    expect(
      toggleBatchRowSelection(selection, items, ["id"], { "2": true }),
    ).toEqual(["2"]);
    expect(selection).toEqual({ "2": true });
  });

  it("does not replace selection state when every batch row is disabled", () => {
    const initial = { "1": false, "99": true };
    const selection = initial;

    expect(
      toggleBatchRowSelection(selection, items, ["id"], {
        "1": true,
        "2": true,
        "3": true,
      }),
    ).toEqual(["99"]);
    expect(selection).toBe(initial);
  });
});

describe("computeSelectionFlags", () => {
  it("computes selection flags only across enabled rows", () => {
    expect(
      computeSelectionFlags({ "1": true, "2": true }, items, items, ["id"], {
        "3": true,
      }),
    ).toEqual({
      isAllPageSelected: true,
      isSomePageSelected: false,
      isAllRowsSelected: true,
    });

    expect(
      computeSelectionFlags({ "1": true }, items, items, ["id"], {
        "1": true,
        "2": true,
        "3": true,
      }),
    ).toEqual({
      isAllPageSelected: false,
      isSomePageSelected: false,
      isAllRowsSelected: false,
    });
  });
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
