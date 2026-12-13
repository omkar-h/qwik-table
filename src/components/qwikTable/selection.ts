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

  const current = rowSelection;
  const wasSelected = Boolean(current[targetRowId]);
  const next: Record<string, boolean> = mode === "single" ? {} : { ...current };

  if (wasSelected) {
    delete next[targetRowId];
  } else {
    next[targetRowId] = true;
  }

  replaceSelection(rowSelection, next);
  return getSelectedIds(next);
};

const replaceSelection = (
  rowSelection: Record<string, boolean>,
  next: Record<string, boolean>,
): void => {
  for (const key of Object.keys(rowSelection)) {
    delete rowSelection[key];
  }
  Object.assign(rowSelection, next);
};

export const toggleBatchRowSelection = <T extends object>(
  rowSelection: Record<string, boolean>,
  rows: T[],
  rowKeyFields: Extract<keyof T, string | number>[],
  disabledRows?: Record<string, boolean>,
): string[] => {
  const current = rowSelection;
  const keys: string[] = [];
  let allSelected = true;

  for (let i = 0; i < rows.length; i++) {
    const key = getRowKey(rows[i], i, rowKeyFields);
    if (disabledRows?.[key]) continue;
    keys.push(key);
    if (!current[key]) allSelected = false;
  }
  if (keys.length === 0) return getSelectedIds(current);

  const next: Record<string, boolean> = { ...current };
  for (let i = 0; i < keys.length; i++) {
    if (allSelected) {
      delete next[keys[i]];
    } else {
      next[keys[i]] = true;
    }
  }

  replaceSelection(rowSelection, next);
  return getSelectedIds(next);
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
