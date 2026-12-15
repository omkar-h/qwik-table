import type { QRL, Component, Signal } from "@builder.io/qwik";
import { SelectionFlags } from "./selectionTypes";

/** Allowed sorting directions for a column (`"asc"`, `"desc"`, or `null` when unsorted). */
export type SortDirection = "asc" | "desc" | null;

/** Non-null sort direction (`"asc"` or `"desc"`) passed to custom sort comparators. */
export type ActiveSortDirection = Exclude<SortDirection, null>;

/** Allowed row selection modes (`"multiple"` or `"single"`). */
export type SelectionMode = "multiple" | "single";

/** Map of column IDs to visibility state (`false` hides the column; `true` shows it). */
export type ColumnVisibilityMap = Record<string, boolean>;

/** Custom synchronous comparator used to compare two rows for sorting. */
export type Comparator<T extends object> = (a: T, b: T) => number;

/** Custom synchronous accessor used to resolve a column value for a row. */
export type Accessor<T extends object> = (row: T) => unknown;

/**
 * Represents the current sorting state of the table.
 */
export interface SortState {
  /** ID of the column currently being sorted, or `null` when unsorted. */
  columnId: string | null;
  /** Active sort direction (`"asc"` or `"desc"`), or `null` when unsorted. */
  direction: SortDirection;
}

/**
 * Represents the computed pagination state passed to `paginationComponent`.
 */
export interface PaginationState {
  /** Current 1-indexed active page number. */
  currentPage: number;
  /** Number of rows displayed per page (or total rows when `pageSize <= 0`). */
  pageSize: number;
  /** Total number of matching rows (or backend total when `manualPagination` is `true`). */
  totalRows: number;
  /** Total number of available pages (`>= 1`). */
  totalPages: number;
}

/**
 * Optional CSS class names applied to individual HTML elements of the table.
 */
export interface TableClassNames {
  /** Class applied to the outer wrapper `<div>`. */
  container?: string;
  /** Class applied to the `<table>` element. */
  table?: string;
  /** Class applied to the `<thead>` element. */
  thead?: string;
  /** Class applied to the header `<tr>` row. */
  headerRow?: string;
  /** Default class applied to every `<th>` header cell. */
  th?: string;
  /** Class applied to the `<tbody>` element. */
  tbody?: string;
  /** Class applied to every body `<tr>` row. */
  tr?: string;
  /** Optional class appended to a body `<tr>` row when selected in `rowSelection`. */
  selectedTr?: string;
  /** Optional class appended to a body `<tr>` row when disabled in `disabledRows`. */
  disabledTr?: string;
  /** Default class applied to every `<td>` data cell. */
  td?: string;
  /** Class applied to the empty-state `<tr>` row when no rows are rendered. */
  emptyRow?: string;
  /** Class applied to the empty-state `<td colSpan={...}>` cell. */
  emptyCell?: string;
  /** Class applied to the loading-state `<tr>` row while data is loading. */
  loadingRow?: string;
  /** Class applied to the loading-state `<td colSpan={...}>` cell. */
  loadingCell?: string;
}

/**
 * Fixed-height vertical row virtualization settings.
 * Virtualization is opt-in and remains inactive unless `enabled` is `true`.
 */
export interface VirtualizationOptions {
  /** Enables vertical row virtualization. */
  enabled: boolean;
  /** Fixed height of each body row, in pixels. */
  rowHeight: number;
  /** Number of rows rendered beyond the visible viewport on each side. */
  overscan?: number;
  /** Height of the scroll viewport, in pixels. */
  containerHeight: number;
}

/**
 * Configuration object defining a single column in `QwikTable`.
 * Function fields (`accessorFn$`, `sortFn$`, `headerComponent`, `cellComponent`) are kept
 * outside the serializable pipeline metadata.
 *
 * @template T - Row data object type.
 * @template TMeta - Optional metadata or action handlers forwarded to header/cell/pagination components.
 */
export interface ColumnConfig<
  T extends object = Record<string, unknown>,
  TMeta = Record<string, unknown>,
> {
  /**
   * Property key or nested dot-path on `T` (such as `"address.city"`),
   * or a string identifier for computed/action/selection columns (such as `"actions"` or `"select"`).
   */
  id: Extract<keyof T, string | number> | (string & {});

  /** Display label rendered in the column's `<th>` header when `headerComponent` is not provided. */
  label: string;

  /**
   * Hides the column by default when `true`.
   * Overridden for a column ID when `columnVisibility` contains an entry for it.
   * @default false
   */
  hidden?: boolean;

  /**
   * Optional QRL value extractor used for filtering, default sorting, and cell rendering.
   */
  accessorFn$?: QRL<Accessor<T>>;

  /** Optional dot-path accessor used by filtering and default sorting. */
  accessorKey?: string;

  /**
   * Enables click-to-sort cycling (`asc` -> `desc` -> `null`) on this column header.
   * @default false
   */
  sortable?: boolean;

  /** Optional QRL comparator used when sorting rows by this column. */
  sortFn$?: QRL<Comparator<T>>;

  /**
   * Whether `searchQuery` filters rows using this column's resolved value.
   * Defaults to `true` when `cellComponent` is omitted and `false` when `cellComponent` is provided.
   */
  searchable?: boolean;

  /**
   * Optional CSS class appended after `classNames.th` on this column's `<th>` element.
   */
  headerClass?: string;

  /**
   * Optional CSS class appended after `classNames.td` on this column's `<td>` elements.
   */
  cellClass?: string;

  /**
   * Optional Qwik `component$` rendered inside this column's `<th>` header cell.
   */
  headerComponent?: Component<{
    column: ColumnConfig<T, TMeta>;
    sortDirection: SortDirection;
    toggleVisibleRows$: QRL<() => void>;
    toggleAllRows$: QRL<() => void>;
    meta?: TMeta;
    selectionFlags: Signal<SelectionFlags>;
  }>;

  /**
   * Optional Qwik `component$` rendered inside this column's `<td>` data cells.
   * `row` is a reference to the original row object from `rowData`, even when
   * filtering or sorting has moved that row to a different visual position.
   */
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

/**
 * Props accepted by `<QwikTable />`.
 *
 * @template T - Row data object type.
 * @template TMeta - Optional metadata or action handlers forwarded to custom components.
 */
export interface QwikTableProps<
  T extends object = Record<string, unknown>,
  TMeta = Record<string, unknown>,
> {
  /**
   * Reactive `useStore<T[]>()` row collection.
   *
   * Pass the store directly so additions, removals, and nested property mutations
   * remain reactive (for example `row.note = value`).
   */
  rowData: T[];

  /** Column definitions controlling headers, value extraction, sorting, visibility, and custom slots. */
  columnConfig: ColumnConfig<T, TMeta>[];

  /**
   * Top-level property keys on each row object concatenated to form a composite row key (`rowId`)
   * for `<tr>` keys, row selection state, and pre-resolved value lookup.
   */
  rowKey: Extract<keyof T, string | number>[];

  /**
   * Optional reactive `Signal<ColumnVisibilityMap>` keyed by column `id`.
   * Overrides `ColumnConfig.hidden` for matching column IDs.
   */
  columnVisibility?: Signal<ColumnVisibilityMap>;

  /**
   * Optional search string or reactive `Signal<string>` for case-insensitive substring filtering
   * across visible, searchable columns.
   */
  searchQuery?: string | Signal<string>;

  /**
   * Optional metadata or QRL callbacks (such as `onDelete$`) forwarded to
   * `headerComponent`, `cellComponent`, and `paginationComponent`.
   */
  meta?: TMeta;

  /**
   * Optional reactive signal containing a map keyed by composite `rowId` for selected rows.
   */
  rowSelection?: Signal<Record<string, boolean>>;

  /**
   * Optional reactive store keyed by composite `rowId` for marking rows as disabled.
   */
  disabledRows?: Record<string, boolean>;

  /**
   * Row selection mode (`"multiple"` or `"single"`).
   * @default "multiple"
   */
  selectionMode?: SelectionMode;

  /**
   * Optional QRL invoked when row selection changes, receiving selected composite `rowId` keys
   * and the most recently toggled composite `rowId` as an anchor for range selection.
   */
  onRowSelectionChange$?: QRL<
    (selectedRowIds: string[], lastSelectedRowId?: string) => void
  >;

  /**
   * Optional Qwik `component$` rendered in the empty-state row when no rows are displayed.
   */
  emptyComponent?: Component<object>;

  /**
   * Whether data is currently loading. Accepts a reactive `Signal<boolean>` for updates
   * without replacing the table props.
   * @default false
   */
  loading?: boolean | Signal<boolean>;

  /**
   * Optional Qwik `component$` rendered in the loading-state row.
   * Defaults to the text `"Loading..."`.
   */
  loadingComponent?: Component<object>;

  /**
   * Optional QRL invoked when sort state changes via a sortable column header.
   */
  onSort$?: QRL<(sortState: SortState) => void>;

  /**
   * When `true`, skips internal client-side sorting (for server-side or external sorting).
   * @default false
   */
  manualSort?: boolean;

  /**
   * Optional reactive `Signal<number>` setting the number of rows per page.
   * When omitted or `<= 0`, client-side page slicing is disabled.
   */
  pageSize?: Signal<number>;

  /**
   * Optional 1-indexed reactive `Signal<number>` representing the active page.
   * @default 1
   */
  currentPage?: Signal<number>;

  /**
   * When `true`, skips internal client-side page slicing and uses `totalRows` for pagination metadata.
   * @default false
   */
  manualPagination?: boolean;

  /**
   * Total record count used for pagination when `manualPagination` is `true`.
   */
  totalRows?: number | Signal<number>;

  /**
   * Optional QRL invoked when the active page changes.
   */
  onPageChange$?: QRL<(page: number) => void>;

  /**
   * Optional Qwik `component$` rendered below `<table>` inside the container when `pageSize` is set.
   */
  paginationComponent?: Component<
    PaginationState & {
      onPageChange$: QRL<(page: number) => void>;
      onPageSizeChange$: QRL<(size: number) => void>;
      meta?: TMeta;
    }
  >;

  /** Optional slot-based CSS class names applied to table elements. */
  classNames?: TableClassNames;

  /** Optional fixed-height row virtualization settings. */
  virtualization?: VirtualizationOptions;
}
