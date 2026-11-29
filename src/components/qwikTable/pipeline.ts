import { getValueByPath, isColumnVisible } from "./helper";
import type {
  PipelineColumnMeta,
  ResolvedRowValuesMap,
  TablePipelineInput,
  TablePipelineOutput,
} from "./pipelineTypes";

interface IndexedRow<T extends object> {
  row: T;
  rowKey: string | undefined;
}

type ComparableValue = string | number | boolean | null;

const resolveColumnValue = <T extends object>(
  row: T,
  col: PipelineColumnMeta,
  resolvedValues: ResolvedRowValuesMap | undefined,
  rowKey: string | undefined,
): unknown => {
  const colId: string = String(col.id);
  if (rowKey !== undefined && resolvedValues !== undefined) {
    const rowMap: Record<string, unknown> | undefined = resolvedValues[rowKey];
    if (
      rowMap !== undefined &&
      Object.prototype.hasOwnProperty.call(rowMap, colId)
    ) {
      return rowMap[colId];
    }
  }
  return getValueByPath(row, colId);
};

const toComparable = (val: unknown): ComparableValue => {
  if (val === null || val === undefined) {
    return null;
  }
  if (typeof val === "number") {
    return Number.isNaN(val) ? null : val;
  }
  if (typeof val === "boolean") {
    return val;
  }
  if (typeof val === "string") {
    return val.toLowerCase();
  }
  if (typeof val === "bigint") {
    return Number(val);
  }
  return String(val).toLowerCase();
};

const compareUnknownValues = (a: unknown, b: unknown): number => {
  const normA: ComparableValue = toComparable(a);
  const normB: ComparableValue = toComparable(b);

  if (normA === null && normB === null) {
    return 0;
  }
  if (normA === null) {
    return 1;
  }
  if (normB === null) {
    return -1;
  }

  if (typeof normA === "number" && typeof normB === "number") {
    return normA - normB;
  }

  if (typeof normA === "boolean" && typeof normB === "boolean") {
    return normA === normB ? 0 : normA ? 1 : -1;
  }

  return String(normA).localeCompare(String(normB));
};

const buildIndexedRows = <T extends object>(
  rows: readonly T[],
  rowKeys: readonly string[] | undefined,
  orderedRowIndices: readonly number[] | undefined,
): IndexedRow<T>[] => {
  const hasValidOrder: boolean =
    orderedRowIndices !== undefined &&
    orderedRowIndices.length === rows.length &&
    orderedRowIndices.every(
      (idx: number): boolean =>
        Number.isInteger(idx) && idx >= 0 && idx < rows.length,
    );

  if (hasValidOrder && orderedRowIndices !== undefined) {
    return orderedRowIndices.map(
      (idx: number): IndexedRow<T> => ({
        row: rows[idx],
        rowKey: rowKeys?.[idx],
      }),
    );
  }

  return rows.map(
    (row: T, idx: number): IndexedRow<T> => ({
      row,
      rowKey: rowKeys?.[idx],
    }),
  );
};

export const computeTablePipeline = <T extends object>(
  input: TablePipelineInput<T>,
): TablePipelineOutput<T> => {
  const {
    rows,
    columns,
    columnVisibility,
    query,
    sortState,
    manualSort,
    pageSize,
    currentPage,
    manualPagination,
    totalRows,
    resolvedValues,
    rowKeys,
    orderedRowIndices,
  } = input;

  const visibleColumns: PipelineColumnMeta[] = columns.filter(
    (col: PipelineColumnMeta): boolean =>
      isColumnVisible(col, columnVisibility),
  );

  const searchableColumns: PipelineColumnMeta[] = visibleColumns.filter(
    (col: PipelineColumnMeta): boolean =>
      col.searchable ?? !col.hasCellComponent,
  );

  const normalizedQuery: string = query.trim().toLowerCase();

  const indexedRows: IndexedRow<T>[] = buildIndexedRows(
    rows,
    rowKeys,
    orderedRowIndices,
  );

  // 1. Filter across visible searchable columns using pre-resolved values or dot-path lookup
  const filtered: IndexedRow<T>[] =
    normalizedQuery.length > 0
      ? indexedRows.filter((item: IndexedRow<T>): boolean =>
          searchableColumns.some((col: PipelineColumnMeta): boolean => {
            const rawVal: unknown = resolveColumnValue(
              item.row,
              col,
              resolvedValues,
              item.rowKey,
            );
            if (rawVal === null || rawVal === undefined) {
              return false;
            }
            return String(rawVal).toLowerCase().includes(normalizedQuery);
          }),
        )
      : indexedRows;

  // 2. Sort: if pre-ordered indices from external sortFn were supplied, preserve that order
  const sorted: T[] = (() => {
    if (manualSort || orderedRowIndices !== undefined) {
      return filtered.map((item: IndexedRow<T>): T => item.row);
    }

    const { columnId, direction } = sortState;
    if (!columnId || !direction) {
      return filtered.map((item: IndexedRow<T>): T => item.row);
    }

    // Search all columns (not only visibleColumns) so sorting remains intact if a column is hidden
    const activeCol: PipelineColumnMeta | undefined = columns.find(
      (col: PipelineColumnMeta): boolean => String(col.id) === columnId,
    );
    const dirMultiplier: number = direction === "asc" ? 1 : -1;

    const sortedItems: IndexedRow<T>[] = [...filtered].sort(
      (a: IndexedRow<T>, b: IndexedRow<T>): number => {
        const valueA: unknown = activeCol
          ? resolveColumnValue(a.row, activeCol, resolvedValues, a.rowKey)
          : getValueByPath(a.row, columnId);
        const valueB: unknown = activeCol
          ? resolveColumnValue(b.row, activeCol, resolvedValues, b.rowKey)
          : getValueByPath(b.row, columnId);

        return compareUnknownValues(valueA, valueB) * dirMultiplier;
      },
    );

    return sortedItems.map((item: IndexedRow<T>): T => item.row);
  })();

  // 3. Paginate
  const resolvedTotalRows: number = manualPagination
    ? (totalRows ?? sorted.length)
    : sorted.length;

  if (!pageSize || pageSize <= 0) {
    return {
      visibleColumns,
      visibleRows: sorted,
      allRows: sorted,
      pagination: null,
    };
  }

  const totalPages: number = Math.max(
    1,
    Math.ceil(resolvedTotalRows / pageSize),
  );
  const clampedPage: number = Math.min(Math.max(1, currentPage), totalPages);

  const visibleRows: T[] = manualPagination
    ? sorted
    : sorted.slice((clampedPage - 1) * pageSize, clampedPage * pageSize);

  return {
    visibleColumns,
    visibleRows,
    allRows: sorted,
    pagination: {
      currentPage: clampedPage,
      pageSize,
      totalRows: resolvedTotalRows,
      totalPages,
    },
  };
};
