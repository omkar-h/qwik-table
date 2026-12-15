import {
  defaultCompare,
  getPipelineColumnValue,
  getValueByPath,
  isColumnVisible,
} from "./helper";
import type {
  PaginationInput,
  PaginationOutput,
  PipelineColumnMeta,
  ProcessedRowsInput,
} from "./pipelineTypes";

export const computeProcessedRows = <T extends object>({
  rows: sourceRows,
  columns,
  columnVisibility,
  query,
  sortState,
  manualSort,
  activeComparator,
  accessorFns,
}: ProcessedRowsInput<T>): T[] => {
  // Each array created below is a derived collection; entries are row references,
  // so updates to a row's reactive properties remain attached to that row.
  const visibleSearchableColumns = columns
    .filter((col: PipelineColumnMeta): boolean =>
      isColumnVisible(col, columnVisibility),
    )
    .filter(
      (col: PipelineColumnMeta): boolean =>
        col.searchable ?? !col.hasCellComponent,
    );
  const normalizedQuery = query.trim().toLowerCase();

  const filtered =
    normalizedQuery.length === 0
      ? [...sourceRows]
      : sourceRows.filter((row: T): boolean =>
          visibleSearchableColumns.some((col: PipelineColumnMeta): boolean => {
            const value = getPipelineColumnValue(row, col, accessorFns);
            return (
              value !== null &&
              value !== undefined &&
              String(value).toLowerCase().includes(normalizedQuery)
            );
          }),
        );

  const { columnId, direction } = sortState;
  if (manualSort || !columnId || !direction) {
    return filtered;
  }

  if (activeComparator) {
    return [...filtered].sort(activeComparator);
  }

  const dirMultiplier = direction === "asc" ? 1 : -1;
  const sortColumn = columns.find(
    (col: PipelineColumnMeta): boolean => col.id === columnId,
  );

  const decorated = filtered.map((row: T, index: number) => {
    const rawValue = sortColumn
      ? getPipelineColumnValue(row, sortColumn, accessorFns)
      : getValueByPath(row, columnId);
    return {
      row,
      index,
      value: rawValue,
    };
  });

  decorated.sort((a, b): number => {
    const cmp = defaultCompare(a.value, b.value);
    return cmp !== 0
      ? cmp * dirMultiplier
      : (a.index - b.index) * dirMultiplier;
  });

  return decorated.map((item) => item.row);
};

export const computePaginationState = <T extends object>({
  processedRows,
  columns,
  columnVisibility,
  pageSize,
  currentPage,
  manualPagination,
  totalRows,
}: PaginationInput<T>): PaginationOutput<T> => {
  const visibleColumns = columns.filter((col: PipelineColumnMeta) =>
    isColumnVisible(col, columnVisibility),
  );

  if (pageSize <= 0) {
    return {
      visibleColumns,
      visibleRows: processedRows,
      pagination: null,
    };
  }

  const resolvedTotalRows = manualPagination
    ? (totalRows ?? processedRows.length)
    : processedRows.length;
  const totalPages = Math.max(1, Math.ceil(resolvedTotalRows / pageSize));
  const clampedPage = Math.min(
    Math.max(1, Math.floor(currentPage)),
    totalPages,
  );
  const visibleRows = manualPagination
    ? processedRows
    : processedRows.slice((clampedPage - 1) * pageSize, clampedPage * pageSize);

  return {
    visibleColumns,
    visibleRows,
    pagination: {
      currentPage: clampedPage,
      pageSize,
      totalRows: resolvedTotalRows,
      totalPages,
    },
  };
};
