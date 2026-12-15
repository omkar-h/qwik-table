import type {
  ColumnVisibilityMap,
  Accessor,
  Comparator,
  PaginationState,
  SortState,
} from "./types";

/**
 * Serializable column metadata safe to cross Qwik `$` boundaries.
 * Excludes QRLs (`accessorFn$`, `sortFn$`) and component references.
 */
export interface PipelineColumnMeta {
  id: string;
  label: string;
  accessorKey?: string;
  hidden: boolean;
  searchable?: boolean;
  sortable?: boolean;
  hasCellComponent?: boolean;
}

/**
 * Inputs for filtering and sorting rows before pagination.
 *
 * `rows` is the source collection. The pipeline never clones or replaces row
 * objects; filtering and sorting return arrays that contain references to the
 * same row objects.
 */
export interface ProcessedRowsInput<T extends object> {
  rows: readonly T[];
  columns: readonly PipelineColumnMeta[];
  columnVisibility?: ColumnVisibilityMap;
  query: string;
  sortState: SortState;
  manualSort?: boolean;
  activeComparator?: Comparator<T>;
  accessorFns?: Readonly<Record<string, Accessor<T>>>;
}

/** Inputs for paginating already-filtered and sorted rows. */
export interface PaginationInput<T extends object> {
  processedRows: T[];
  columns: readonly PipelineColumnMeta[];
  columnVisibility?: ColumnVisibilityMap;
  pageSize: number;
  currentPage: number;
  manualPagination?: boolean;
  totalRows?: number;
}

/** Visible rows, columns, and pagination metadata for the current page. */
export interface PaginationOutput<T extends object> {
  visibleColumns: PipelineColumnMeta[];
  visibleRows: T[];
  pagination: PaginationState | null;
}
