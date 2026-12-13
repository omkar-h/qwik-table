export interface SelectionFlags {
  isAllPageSelected: boolean;
  isSomePageSelected: boolean;
  isAllRowsSelected: boolean;
}

export interface BatchSelectionResult {
  ids: string[];
  lastSelectedRowId: string | undefined;
}
