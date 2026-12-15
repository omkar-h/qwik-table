/** Inputs for calculating the visible window of fixed-height rows. */
export interface VirtualWindowInput {
  /** Total number of rows available to render. */
  totalRows: number;
  /** Current vertical scroll offset, in pixels. */
  scrollTop: number;
  /** Height of the scroll viewport, in pixels. */
  containerHeight: number;
  /** Fixed height of each row, in pixels. */
  rowHeight: number;
  /** Number of additional rows to include before and after the viewport. */
  overscan?: number;
}

/** Row range and spacer heights for a fixed-height virtualized window. */
export interface VirtualWindow {
  /** Inclusive first row index to render. */
  startIndex: number;
  /** Exclusive end row index to render. */
  endIndex: number;
  /** Height of the spacer before the rendered rows, in pixels. */
  topSpacerHeight: number;
  /** Height of the spacer after the rendered rows, in pixels. */
  bottomSpacerHeight: number;
}

/**
 * Calculates the visible row range and spacer heights for a fixed-height list.
 * `endIndex` is exclusive; `overscan` defaults to zero.
 */
export const calculateVirtualWindow = ({
  totalRows,
  scrollTop,
  containerHeight,
  rowHeight,
  overscan = 0,
}: VirtualWindowInput): VirtualWindow => {
  if (!Number.isInteger(totalRows) || totalRows < 0) {
    throw new RangeError("totalRows must be a non-negative integer.");
  }
  if (!Number.isFinite(scrollTop)) {
    throw new RangeError("scrollTop must be finite.");
  }
  if (!Number.isFinite(containerHeight) || containerHeight < 0) {
    throw new RangeError("containerHeight must be finite and non-negative.");
  }
  if (!Number.isFinite(rowHeight) || rowHeight <= 0) {
    throw new RangeError("rowHeight must be finite and greater than zero.");
  }
  if (!Number.isInteger(overscan) || overscan < 0) {
    throw new RangeError("overscan must be a non-negative integer.");
  }

  const visibleTop = Math.max(0, scrollTop);
  const visibleStartIndex = Math.floor(visibleTop / rowHeight);
  const visibleEndIndex = Math.ceil(
    (visibleTop + containerHeight) / rowHeight,
  );
  const startIndex = Math.min(
    totalRows,
    Math.max(0, visibleStartIndex - overscan),
  );
  const endIndex = Math.min(
    totalRows,
    Math.max(startIndex, visibleEndIndex + overscan),
  );

  return {
    startIndex,
    endIndex,
    topSpacerHeight: startIndex * rowHeight,
    bottomSpacerHeight: (totalRows - endIndex) * rowHeight,
  };
};
