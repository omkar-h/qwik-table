import { describe, expect, it } from "vitest";
import { calculateVirtualWindow } from "../components/qwikTable/virtualization";

describe("calculateVirtualWindow", () => {
  it("calculates visible rows with overscan and matching spacer heights", () => {
    expect(
      calculateVirtualWindow({
        totalRows: 100,
        scrollTop: 250,
        containerHeight: 100,
        rowHeight: 25,
        overscan: 2,
      }),
    ).toEqual({
      startIndex: 8,
      endIndex: 16,
      topSpacerHeight: 200,
      bottomSpacerHeight: 2100,
    });
  });

  it("uses an exclusive end index when slicing exactly aligned viewport rows", () => {
    const rows = Array.from({ length: 20 }, (_, index) => index);
    const window = calculateVirtualWindow({
      totalRows: rows.length,
      scrollTop: 0,
      containerHeight: 400,
      rowHeight: 40,
    });

    expect(window).toMatchObject({ startIndex: 0, endIndex: 10 });
    expect(rows.slice(window.startIndex, window.endIndex)).toHaveLength(10);

    const overscannedWindow = calculateVirtualWindow({
      totalRows: rows.length,
      scrollTop: 0,
      containerHeight: 400,
      rowHeight: 40,
      overscan: 2,
    });
    expect(overscannedWindow.endIndex).toBe(12);
    expect(
      rows.slice(overscannedWindow.startIndex, overscannedWindow.endIndex),
    ).toHaveLength(12);
  });

  it("rounds partial row visibility up and clamps the window at dataset bounds", () => {
    expect(
      calculateVirtualWindow({
        totalRows: 5,
        scrollTop: 35,
        containerHeight: 30,
        rowHeight: 20,
        overscan: 1,
      }),
    ).toEqual({
      startIndex: 0,
      endIndex: 5,
      topSpacerHeight: 0,
      bottomSpacerHeight: 0,
    });

    expect(
      calculateVirtualWindow({
        totalRows: 5,
        scrollTop: 999999,
        containerHeight: 40,
        rowHeight: 20,
      }),
    ).toEqual({
      startIndex: 5,
      endIndex: 5,
      topSpacerHeight: 100,
      bottomSpacerHeight: 0,
    });
  });

  it("clamps overscan larger than the dataset", () => {
    expect(
      calculateVirtualWindow({
        totalRows: 10,
        scrollTop: 0,
        containerHeight: 40,
        rowHeight: 20,
        overscan: 50,
      }),
    ).toEqual({
      startIndex: 0,
      endIndex: 10,
      topSpacerHeight: 0,
      bottomSpacerHeight: 0,
    });
  });

  it("returns an empty window for empty datasets", () => {
    expect(
      calculateVirtualWindow({
        totalRows: 0,
        scrollTop: 0,
        containerHeight: 100,
        rowHeight: 20,
      }),
    ).toEqual({
      startIndex: 0,
      endIndex: 0,
      topSpacerHeight: 0,
      bottomSpacerHeight: 0,
    });
  });

  it("rejects invalid counts and dimensions", () => {
    expect(() =>
      calculateVirtualWindow({
        totalRows: -1,
        scrollTop: 0,
        containerHeight: 100,
        rowHeight: 20,
      }),
    ).toThrow(RangeError);
    expect(() =>
      calculateVirtualWindow({
        totalRows: 1,
        scrollTop: 0,
        containerHeight: 100,
        rowHeight: 0,
      }),
    ).toThrow(RangeError);
  });
});
