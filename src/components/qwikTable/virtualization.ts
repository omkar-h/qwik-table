/** Inputs for fixed-height virtual window calculation. */
export interface VirtualWindowInput {
  totalRows: number;
  /** Scroll offset in pixels. */
  scrollTop: number;
  /** Viewport height in pixels. */
  containerHeight: number;
  /** Row height in pixels. */
  rowHeight: number;
  /** Extra rows before and after the viewport. */
  overscan?: number;
}

/** Row range and spacer heights for a virtual window. */
export interface VirtualWindow {
  /** Inclusive start index for `Array.slice`. */
  startIndex: number;
  /** Exclusive end index for `Array.slice`. */
  endIndex: number;
  /** Top spacer height in pixels. */
  topSpacerHeight: number;
  /** Bottom spacer height in pixels. */
  bottomSpacerHeight: number;
}

/** Calculates a clamped, end-exclusive window; overscan defaults to zero. */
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
  const visibleEndIndex = Math.ceil((visibleTop + containerHeight) / rowHeight);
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
