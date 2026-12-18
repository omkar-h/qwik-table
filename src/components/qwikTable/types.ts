import type { QRL, Component, Signal, NoSerialize } from "@builder.io/qwik";

// Internal types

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

export interface ColumnVisibilityTarget {
  id: ColumnConfig<object, unknown>["id"];
  hidden?: boolean;
}

export type SortFnMap<T extends object> = Record<
  string,
  QRL<(a: T, b: T) => number>
>;

export interface AccessorFnEntry<T extends object> {
  id: string;
  accessorFn$: QRL<(row: T) => unknown>;
}

export interface BuiltColumnFunctions<T extends object> {
  sortFnMap: SortFnMap<T>;
  accessorsFnQrls: AccessorFnEntry<T>[];
}

export interface BatchSelectionResult {
  ids: string[];
  lastSelectedRowId: string | undefined;
}

/** Client-resolved accessors kept outside Qwik serialization. */
export type ResolvedAccessorFns<T extends object> = NoSerialize<
  Record<string, Accessor<T>>
>;

/** Client-resolved comparator kept outside Qwik serialization. */
export type ResolvedComparator<T extends object> = NoSerialize<Comparator<T>>;

// Public API types

/** Sort direction; `null` means unsorted. */
export type SortDirection = "asc" | "desc" | null;

/** Non-null sort direction for comparators. */
export type ActiveSortDirection = Exclude<SortDirection, null>;

export type SelectionMode = "multiple" | "single";

/** Column visibility keyed by column ID. */
export type ColumnVisibilityMap = Record<string, boolean>;

export type Comparator<T extends object> = (a: T, b: T) => number;

export type Accessor<T extends object> = (row: T) => unknown;

/** Current sort state. */
export interface SortState {
  /** Sorted column ID, or `null`. */
  columnId: string | null;
  direction: SortDirection;
}

/** Pagination state passed to `paginationComponent`. */
export interface PaginationState {
  /** Current one-based page. */
  currentPage: number;
  /** Rows per page, or total rows when paging is disabled. */
  pageSize: number;
  /** Matching row count, or backend total for manual pagination. */
  totalRows: number;
  /** Available page count (at least one). */
  totalPages: number;
}

/** CSS class hooks for table elements. */
export interface TableClassNames {
  container?: string;
  table?: string;
  thead?: string;
  headerRow?: string;
  th?: string;
  tbody?: string;
  tr?: string;
  selectedTr?: string;
  disabledTr?: string;
  td?: string;
  emptyRow?: string;
  emptyCell?: string;
  loadingRow?: string;
  loadingCell?: string;
}

/** Fixed-height row virtualization settings. */
export interface VirtualizationOptions {
  enabled: boolean;
  /** Body row height in pixels. */
  rowHeight: number;
  /** Extra rows on each side of the viewport; defaults to zero. */
  overscan?: number;
  /** Scroll container height in pixels. */
  containerHeight: number;
}

/** Selection state passed to custom header components. */
export interface SelectionFlags {
  isAllPageSelected: boolean;
  isSomePageSelected: boolean;
  isAllRowsSelected: boolean;
}

/** Column definition and optional renderers for `QwikTable`. */
export interface ColumnConfig<
  T extends object = Record<string, unknown>,
  TMeta = Record<string, unknown>,
> {
  /** Row property or dot-path, or a custom column ID. */
  id: Extract<keyof T, string | number> | (string & {});

  label: string;

  /** Hide by default unless overridden by `columnVisibility`. @default false */
  hidden?: boolean;

  /** QRL value resolver for filtering, sorting, and default cell rendering. */
  accessorFn$?: QRL<Accessor<T>>;

  /** Property or dot-path used by default access. */
  accessorKey?: string;

  /** Enable click sorting. @default false */
  sortable?: boolean;

  /** QRL custom comparator. */
  sortFn$?: QRL<Comparator<T>>;

  /** Include in search; defaults to false for custom cells and true otherwise. */
  searchable?: boolean;

  headerClass?: string;

  cellClass?: string;

  headerComponent?: Component<{
    column: ColumnConfig<T, TMeta>;
    sortDirection: SortDirection;
    toggleVisibleRows$: QRL<() => void>;
    toggleAllRows$: QRL<() => void>;
    meta?: TMeta;
    selectionFlags: Signal<SelectionFlags>;
  }>;

  /** Custom cell component; `row` remains the original object after sorting or filtering. */
  cellComponent?: Component<{
    row: T;
    column: ColumnConfig<T, TMeta>;
    rowId: string;
    isSelected: boolean;
    isDisabled: boolean;
    toggleRow$: QRL<(rowId: string) => void>;
    meta?: TMeta;
  }>;
}

/** Props for `<QwikTable />`. */
export interface QwikTableProps<
  T extends object = Record<string, unknown>,
  TMeta = Record<string, unknown>,
> {
  /** Reactive row store; pass it directly to preserve nested updates. */
  rowData: T[];

  columnConfig: ColumnConfig<T, TMeta>[];

  /** Top-level row fields combined into stable row IDs and selection keys. */
  rowKey: Extract<keyof T, string | number>[];

  /** Reactive visibility overrides keyed by column ID. */
  columnVisibility?: Signal<ColumnVisibilityMap>;

  /** Case-insensitive substring query for visible, searchable columns. */
  searchQuery?: string | Signal<string>;

  /** Metadata forwarded to custom components. */
  meta?: TMeta;

  /** Signal mapping row IDs to selection state. */
  rowSelection?: Signal<Record<string, boolean>>;

  /** Reactive store keyed by disabled row IDs. */
  disabledRows?: Record<string, boolean>;

  /** Row selection mode. @default "multiple" */
  selectionMode?: SelectionMode;

  /** Called with selected row IDs and the most recently toggled ID. */
  onRowSelectionChange$?: QRL<
    (selectedRowIds: string[], lastSelectedRowId?: string) => void
  >;

  /** Custom empty-state component. */
  emptyComponent?: Component<object>;

  /** Loading state. @default false */
  loading?: boolean | Signal<boolean>;

  /** Custom loading component; defaults to `"Loading..."`. */
  loadingComponent?: Component<object>;

  /** Called when sorting changes. */
  onSort$?: QRL<(sortState: SortState) => void>;

  /** Disable client-side sorting. @default false */
  manualSort?: boolean;

  /** Page size signal; non-positive values disable client-side paging. */
  pageSize?: Signal<number>;

  /** One-based current page signal. @default 1 */
  currentPage?: Signal<number>;

  /** Use backend pagination without client-side slicing. @default false */
  manualPagination?: boolean;

  /** Backend row count for manual pagination. */
  totalRows?: number | Signal<number>;

  /** Called when the page changes. */
  onPageChange$?: QRL<(page: number) => void>;

  /** Custom pagination component rendered after the table. */
  paginationComponent?: Component<
    PaginationState & {
      onPageChange$: QRL<(page: number) => void>;
      onPageSizeChange$: QRL<(size: number) => void>;
      meta?: TMeta;
    }
  >;

  /** CSS class hooks for table elements. */
  classNames?: TableClassNames;

  /** Fixed-height row virtualization settings. */
  virtualization?: VirtualizationOptions;
}

/** Values supported by default cells. */
export type TableCellValue = string | number | boolean | null | undefined;
