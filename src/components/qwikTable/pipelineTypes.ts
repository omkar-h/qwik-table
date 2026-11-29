import type {
  ActiveSortDirection,
  ColumnVisibilityMap,
  PaginationState,
  SortState,
} from "./types";

/**
 * Serializable column metadata safe to cross Qwik `$` boundaries.
 * Excludes plain functions (`accessorFn`, `sortFn`, `cellComponent`, `headerComponent`).
 */
export interface PipelineColumnMeta {
  id: string;
  label?: string;
  hidden?: boolean;
  searchable?: boolean;
  sortable?: boolean;
  hasCellComponent?: boolean;
}

/** Map of `rowKey -> (columnId -> pre-resolved value)`. */
export type ResolvedRowValuesMap = Record<string, Record<string, unknown>>;

/** Serializable input contract passed into `computeTablePipeline`. */
export interface TablePipelineInput<T extends object> {
  rows: readonly T[];
  columns: readonly PipelineColumnMeta[];
  columnVisibility?: ColumnVisibilityMap;
  query: string;
  sortState: SortState;
  manualSort: boolean;
  pageSize: number;
  currentPage: number;
  manualPagination: boolean;
  totalRows?: number;
  resolvedValues?: ResolvedRowValuesMap;
  rowKeys?: readonly string[];
  orderedRowIndices?: readonly number[];
}

/** Computed output contract returned by `computeTablePipeline`. */
export interface TablePipelineOutput<T extends object> {
  visibleColumns: PipelineColumnMeta[];
  visibleRows: T[];
  allRows: T[];
  pagination: PaginationState | null;
}

export type {
  ActiveSortDirection,
  ColumnVisibilityMap,
  PaginationState,
  SortState,
};
