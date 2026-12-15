import type {
  ColumnVisibilityMap,
  Accessor,
  Comparator,
  PaginationState,
  SortState,
} from "./types";

/** Serializable column data passed across Qwik `$` boundaries. */
export interface PipelineColumnMeta {
  id: string;
  label: string;
  accessorKey?: string;
  hidden: boolean;
  searchable?: boolean;
  sortable?: boolean;
  hasCellComponent?: boolean;
}

/** Inputs for filtering and sorting; row objects remain unchanged. */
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

/** Inputs for pagination. */
export interface PaginationInput<T extends object> {
  processedRows: T[];
  columns: readonly PipelineColumnMeta[];
  columnVisibility?: ColumnVisibilityMap;
  pageSize: number;
  currentPage: number;
  manualPagination?: boolean;
  totalRows?: number;
}

/** Current-page rows, columns, and pagination metadata. */
export interface PaginationOutput<T extends object> {
  visibleColumns: PipelineColumnMeta[];
  visibleRows: T[];
  pagination: PaginationState | null;
}
