import { getRowKey } from "./helper";
import type { BatchSelectionResult, SelectionFlags } from "./selectionTypes";
import type { SelectionMode } from "./types";

export type { SelectionFlags } from "./selectionTypes";

export const getSelectedIds = (
  selectionMap: Record<string, boolean>,
): string[] =>
  Object.keys(selectionMap).filter((key) => Boolean(selectionMap[key]));

export const toggleSingleRowSelection = (
  rowSelection: Record<string, boolean>,
  targetRowId: string,
  mode: SelectionMode,
  disabledRows?: Record<string, boolean>,
): string[] => {
  if (disabledRows?.[targetRowId]) return getSelectedIds(rowSelection);

  const wasSelected = Boolean(rowSelection[targetRowId]);
  if (mode === "single") {
    for (const key of Object.keys(rowSelection)) {
      delete rowSelection[key];
    }
    if (!wasSelected) rowSelection[targetRowId] = true;
  } else if (wasSelected) {
    delete rowSelection[targetRowId];
  } else {
    rowSelection[targetRowId] = true;
  }
  return getSelectedIds(rowSelection);
};

export const toggleBatchRowSelection = <T extends object>(
  rowSelection: Record<string, boolean>,
  rows: T[],
  rowKeyFields: Extract<keyof T, string | number>[],
  disabledRows?: Record<string, boolean>,
): string[] => {
  const keys: string[] = [];
  let allSelected = true;

  for (let i = 0; i < rows.length; i++) {
    const key = getRowKey(rows[i], i, rowKeyFields);
    if (disabledRows?.[key]) continue;
    keys.push(key);
    if (!rowSelection[key]) allSelected = false;
  }
  if (keys.length === 0) return getSelectedIds(rowSelection);

  for (let i = 0; i < keys.length; i++) {
    if (allSelected) {
      delete rowSelection[keys[i]];
    } else if (!rowSelection[keys[i]]) {
      rowSelection[keys[i]] = true;
    }
  }

  return getSelectedIds(rowSelection);
};

export const computeSelectionFlags = <T extends object>(
  selectionMap: Record<string, boolean> | undefined,
  pageRows: T[],
  allRows: T[],
  rowKeyFields: Extract<keyof T, string | number>[],
  disabledRows?: Record<string, boolean>,
): SelectionFlags => {
  if (!selectionMap) {
    return {
      isAllPageSelected: false,
      isSomePageSelected: false,
      isAllRowsSelected: false,
    };
  }

  let selectedOnPage = 0;
  let enabledOnPage = 0;
  for (let i = 0; i < pageRows.length; i++) {
    const key = getRowKey(pageRows[i], i, rowKeyFields);
    if (disabledRows?.[key]) continue;
    enabledOnPage++;
    if (selectionMap[key]) {
      selectedOnPage++;
    }
  }

  const isAllPageSelected =
    enabledOnPage > 0 && selectedOnPage === enabledOnPage;
  const isSomePageSelected =
    selectedOnPage > 0 && selectedOnPage < enabledOnPage;
  let enabledRows = 0;
  let allEnabledRowsSelected = true;
  for (let idx = 0; idx < allRows.length; idx++) {
    const key = getRowKey(allRows[idx], idx, rowKeyFields);
    if (disabledRows?.[key]) continue;
    enabledRows++;
    if (!selectionMap[key]) allEnabledRowsSelected = false;
  }
  const isAllRowsSelected = enabledRows > 0 && allEnabledRowsSelected;

  return { isAllPageSelected, isSomePageSelected, isAllRowsSelected };
};

export const applyBatchRowSelection = <T extends object>(
  rowSelection: Record<string, boolean>,
  rows: T[],
  rowKeyFields: Extract<keyof T, string | number>[],
  mode: SelectionMode,
  disabledRows?: Record<string, boolean>,
): BatchSelectionResult | null => {
  if (mode === "single" || rows.length === 0) return null;

  const currentSelection = rowSelection;
  let lastEnabledRowId: string | undefined;
  let hasEnabledRows = false;
  let allEnabledRowsSelected = true;

  for (let i = rows.length - 1; i >= 0; i--) {
    const rowId = getRowKey(rows[i], i, rowKeyFields);
    if (disabledRows?.[rowId]) continue;
    if (lastEnabledRowId === undefined) lastEnabledRowId = rowId;
    hasEnabledRows = true;
    if (!currentSelection[rowId]) allEnabledRowsSelected = false;
  }

  if (!hasEnabledRows) return null;

  const ids = toggleBatchRowSelection(
    rowSelection,
    rows,
    rowKeyFields,
    disabledRows,
  );

  return {
    ids,
    lastSelectedRowId: allEnabledRowsSelected ? undefined : lastEnabledRowId,
  };
};
