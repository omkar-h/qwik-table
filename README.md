# qwik-table-core

[![npm version](https://img.shields.io/npm/v/qwik-table-core.svg)](https://www.npmjs.com/package/qwik-table-core)
[![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)](https://github.com/omkar-h/qwik-table/blob/master/LICENSE)
[![CI](https://github.com/omkar-h/qwik-table/actions/workflows/ci.yml/badge.svg?branch=master)](https://github.com/omkar-h/qwik-table/actions/workflows/ci.yml)

`qwik-table-core` is a headless data table library for Qwik. It provides SSR-first table rendering, search, sorting, pagination, row selection, custom renderers, and slot-based styling.

Event handlers are QRL-based, while custom sort comparators (`sortFn$`) are resolved lazily when sorting is activated. Custom accessor QRLs (`accessorFn$`) are resolved on the client with `useVisibleTask$` when they are configured.

### Rendering and value resolution

The table renders its data during SSR. Filtering, sorting, and default cell rendering resolve a column value in this order:

1. `accessorFn$`, when it is configured and has been resolved on the client.
2. `accessorKey`, as a nested dot-path such as `"address.city"`.
3. `column.id`, also looked up as a direct property or nested dot-path.

For filtering, the resolved value is converted to a case-insensitive string. The default sorter compares normalized values; `sortFn$` replaces that default comparison for a column. Columns with `cellComponent` default to `searchable: false`; set `searchable: true` explicitly to include such a column in text filtering.

### Row identity and reactivity

`rowData` is a collection of row objects. Search and sorting derive new arrays, but they preserve references to those original row objects:

```text
useStore<User[]>(...)
        |
        v
source row objects
  [ Aarav object, Ananya object, Rohan object ]
        |
        | filter/sort
        v
derived arrays contain the same objects in a new position
  [ Rohan object, Ananya object, Aarav object ]
        |
        v
custom cells receive the object for that visual row
  Rohan row -> Rohan.note -> Rohan.greetCount
```

This means filtering and sorting do not copy fields such as `note` or `greetCount`. Mutating `props.row.note` or `props.user.greetCount` updates the original reactive row object, so the value remains associated with the correct person even after the visual row moves.

Use `useStore<User[]>` for `rowData`. It keeps both array mutations and nested row-property mutations reactive:

```tsx
const users = useStore<User[]>(structuredClone(MOCK_USERS));

// Mutates the original Aarav row object.
props.row.note = el.value;

// Mutates the original Rohan row object.
props.user.greetCount = (props.user.greetCount ?? 0) + 1;
```

| Section                                                          |                                                                      |
| ---------------------------------------------------------------- | -------------------------------------------------------------------- |
| [Installation](#installation)                                    | [Quick Start](#quick-start)                                          |
| [Core Features & Usage Examples](#core-features--usage-examples) | [Complete Props & Types Reference](#complete-props--types-reference) |
| [Performance Guidelines](#performance-guidelines)                | [License](#license)                                                  |

## Installation

```bash
pnpm add qwik-table-core
```

```bash
npm install qwik-table-core
```

## Quick Start

```tsx
import { component$, useStore } from "@builder.io/qwik";
import { QwikTable, type ColumnConfig } from "qwik-table-core";

interface User {
  id: number;
  name: string;
  email: string;
}

export default component$(() => {
  const rowData = useStore<User[]>([
    { id: 1, name: "Ada Lovelace", email: "ada@example.com" },
    { id: 2, name: "Grace Hopper", email: "grace@example.com" },
  ]);

  const columnConfig: ColumnConfig<User>[] = [
    { id: "name", label: "Name", sortable: true, searchable: true },
    { id: "email", label: "Email", searchable: true },
  ];

  return (
    <QwikTable rowData={rowData} columnConfig={columnConfig} rowKey={["id"]} />
  );
});
```

## Core Features & Usage Examples

### Signal-based Search

Pass `searchQuery` as a string or a `Signal<string>`. Filtering is case-insensitive and checks columns whose `searchable` flag is enabled. `searchable` defaults to `true` for columns without a `cellComponent` and `false` for columns with a `cellComponent`.

```tsx
import { component$, useSignal, useStore } from "@builder.io/qwik";
import { QwikTable, type ColumnConfig } from "qwik-table-core";

interface User {
  id: number;
  name: string;
  email: string;
}

export default component$(() => {
  const searchQuery = useSignal("");
  const rowData = useStore<User[]>([
    { id: 1, name: "Ada Lovelace", email: "ada@example.com" },
  ]);
  const columnConfig: ColumnConfig<User>[] = [
    { id: "name", label: "Name", searchable: true },
    { id: "email", label: "Email", searchable: false },
  ];

  return (
    <>
      <input bind:value={searchQuery} aria-label="Search users" />
      <QwikTable
        rowData={rowData}
        columnConfig={columnConfig}
        rowKey={["id"]}
        searchQuery={searchQuery}
      />
    </>
  );
});
```

### Loading State

Set `loading` to `true` while fetching data. It accepts either a boolean or a
`Signal<boolean>`; the signal is read within the table body so changing it does
not invalidate the table headers. While loading, the table renders only the
loading row, even if old rows are still present or the current page is empty.
When loading ends, the table renders its rows or the empty state as usual.

Provide `loadingComponent` to customize the loading cell. Without it, the table
renders `"Loading..."`. The `loadingRow` and `loadingCell` class slots are
available for consumer-defined styling.

```tsx
import { component$, useSignal, useStore } from "@builder.io/qwik";
import { QwikTable, type ColumnConfig } from "qwik-table-core";

interface User {
  id: number;
  name: string;
}

const LoadingState = component$(() => <span>Loading users...</span>);

export default component$(() => {
  const loading = useSignal(true);
  const rows = useStore<User[]>([]);
  const columns: ColumnConfig<User>[] = [{ id: "name", label: "Name" }];

  return (
    <QwikTable
      rowData={rows}
      columnConfig={columns}
      rowKey={["id"]}
      loading={loading}
      loadingComponent={LoadingState}
    />
  );
});
```

### Client & Server Sorting

Set `sortable: true` on a column for client-side sorting. Header clicks and `Enter`/`Space` key presses cycle through `asc`, `desc`, and `null`. Sortable headers receive `aria-sort` and `data-sortable="true"` attributes.

```tsx
import { $, component$ } from "@builder.io/qwik";
import { QwikTable, type ColumnConfig, type SortState } from "qwik-table-core";

const columns: ColumnConfig<{ id: number; name: string }>[] = [
  { id: "name", label: "Name", sortable: true },
];

export default component$(() => {
  const onSort$ = $((sortState: SortState) => {
    // Fetch sorted server data here.
  });

  return (
    <QwikTable
      rowData={[{ id: 1, name: "Ada Lovelace" }]}
      columnConfig={columns}
      rowKey={["id"]}
      onSort$={onSort$}
    />
  );
});
```

For a custom comparator, provide `sortFn$` as a QRL. The comparator returns a standard negative/zero/positive number for the ascending comparison; the table automatically reverses it for descending sort.

```tsx
import { $ } from "@builder.io/qwik";
import { type ColumnConfig } from "qwik-table-core";

interface Item {
  score: number;
  label: string;
}

const columns: ColumnConfig<Item>[] = [
  {
    id: "score",
    label: "Score",
    sortable: true,
    sortFn$: $((a: Item, b: Item) => a.score - b.score),
  },
];
```

Custom values can also be resolved from a nested property or a QRL accessor:

```tsx
import { $ } from "@builder.io/qwik";
import { type ColumnConfig } from "qwik-table-core";

interface User {
  id: number;
  profile: { displayName: string };
  givenName: string;
  familyName: string;
}

const columns: ColumnConfig<User>[] = [
  {
    id: "name",
    accessorKey: "profile.displayName",
    label: "Name",
    sortable: true,
  },
  {
    id: "fullName",
    accessorFn$: $((row: User) => `${row.givenName} ${row.familyName}`),
    label: "Full name",
  },
];
```

Set `manualSort` to `true` to disable client sorting and use `onSort$` for server-side sorting:

```tsx
<QwikTable
  rowData={serverRows}
  columnConfig={columns}
  rowKey={["id"]}
  manualSort
  onSort$={onSort$}
/>
```

### Client & Server Pagination

Pass `pageSize` and `currentPage` as `Signal<number>` values and provide a `paginationComponent`. When `pageSize` is omitted or `<= 0`, pagination is disabled and all matching rows are rendered.

```tsx
import { component$, useSignal, useStore, type QRL } from "@builder.io/qwik";
import {
  QwikTable,
  type PaginationState,
  type ColumnConfig,
} from "qwik-table-core";

interface Row {
  id: number;
  name: string;
}

const Pagination = component$<
  PaginationState & {
    onPageChange$: QRL<(page: number) => void>;
    onPageSizeChange$: QRL<(size: number) => void>;
  }
>((props) => (
  <nav>
    <button
      disabled={props.currentPage <= 1}
      onClick$={() => props.onPageChange$(props.currentPage - 1)}
    >
      Previous
    </button>
    <span>
      {props.currentPage} / {props.totalPages}
    </span>
    <button
      disabled={props.currentPage >= props.totalPages}
      onClick$={() => props.onPageChange$(props.currentPage + 1)}
    >
      Next
    </button>
  </nav>
));

export default component$(() => {
  const currentPage = useSignal(1);
  const pageSize = useSignal(10);
  const rowData = useStore<Row[]>([{ id: 1, name: "Ada Lovelace" }]);
  const columnConfig: ColumnConfig<Row>[] = [{ id: "name", label: "Name" }];

  return (
    <QwikTable
      rowData={rowData}
      columnConfig={columnConfig}
      rowKey={["id"]}
      currentPage={currentPage}
      pageSize={pageSize}
      paginationComponent={Pagination}
    />
  );
});
```

For server-side pagination, set `manualPagination` and `totalRows`, then handle page changes with `onPageChange$`. The table does not slice `rowData` in this mode:

```tsx
import { $, component$, useSignal } from "@builder.io/qwik";
import { QwikTable } from "qwik-table-core";

export default component$(() => {
  const currentPage = useSignal(1);
  const pageSize = useSignal(10);
  const onPageChange$ = $((page: number) => {
    // Fetch the requested server page.
  });

  return (
    <QwikTable
      rowData={serverRows}
      columnConfig={columns}
      rowKey={["id"]}
      manualPagination
      totalRows={serverTotalRows}
      currentPage={currentPage}
      pageSize={pageSize}
      onPageChange$={onPageChange$}
      paginationComponent={Pagination}
    />
  );
});
```

### Headless Row Selection

Pass a signal created with `useSignal<Record<string, boolean>>({})` to `rowSelection`. Keys are composite `rowKey` values. Use `selectionMode="multiple"` for batch selection or `selectionMode="single"` for at most one selected row. `onRowSelectionChange$` receives the currently selected row IDs and the most recently toggled row ID as an optional second argument. For batch selection, this is the last enabled row in the affected page or row set. The table replaces the signal value with a new selection map; consumers should also replace selection by assigning a new record to `.value`.

Selected rows set `data-selected="true"` and receive `classNames.selectedTr` in addition to `classNames.tr`.
Pass a reactive store created with `useStore<Record<string, boolean>>({})` to `disabledRows` to disable rows by the same composite key. Disabled rows cannot be toggled individually or through batch selection; their existing selection state is preserved. Their `<tr>` receives `aria-disabled="true"` and `classNames.disabledTr`, and custom cells receive `isDisabled`.

```tsx
import { component$, useSignal, $ } from "@builder.io/qwik";
import { QwikTable, type ColumnConfig } from "qwik-table-core";

interface User {
  id: number;
  name: string;
}

const SelectHeader = component$<{
  isAllPageSelected: boolean;
  isSomePageSelected: boolean;
  toggleVisibleRows$: import("@builder.io/qwik").QRL<() => void>;
}>((props) => (
  <input
    type="checkbox"
    checked={props.isAllPageSelected}
    aria-checked={props.isSomePageSelected ? "mixed" : props.isAllPageSelected}
    onChange$={() => props.toggleVisibleRows$()}
  />
));

const SelectCell = component$<{
  rowId: string;
  isSelected: boolean;
  toggleRow$: import("@builder.io/qwik").QRL<(rowId: string) => void>;
}>((props) => (
  <input
    type="checkbox"
    checked={props.isSelected}
    onChange$={() => props.toggleRow$(props.rowId)}
  />
));

export default component$(() => {
  const rowSelection = useSignal<Record<string, boolean>>({});
  const onRowSelectionChange$ = $(
    (selectedRowIds: string[], lastSelectedRowId?: string) => {
      // `selectedRowIds` contains the composite rowKey values.
      // `lastSelectedRowId` is the composite rowKey value most recently toggled.
    },
  );
  const columnConfig: ColumnConfig<User>[] = [
    {
      id: "select",
      label: "",
      headerComponent: SelectHeader,
      cellComponent: SelectCell,
      searchable: false,
    },
    { id: "name", label: "Name" },
  ];

  return (
    <QwikTable
      rowData={[{ id: 1, name: "Ada Lovelace" }]}
      columnConfig={columnConfig}
      rowKey={["id"]}
      rowSelection={rowSelection}
      selectionMode="multiple"
      onRowSelectionChange$={onRowSelectionChange$}
    />
  );
});
```

Header components also receive `isAllRowsSelected` and `toggleAllRows$`. `toggleVisibleRows$` toggles the current page; `toggleAllRows$` toggles all filtered/sorted rows. In `selectionMode="single"`, both batch toggle handlers are no-ops.

### Custom Header & Cell Components + `meta`

Use `QwikTable<T, TMeta>` for typed custom renderers. `headerComponent` receives `column`, `sortDirection`, selection state, selection toggle QRLs, and `meta`. `cellComponent` receives `row`, `column`, `rowId`, `isSelected`, `toggleRow$`, and `meta`. The same `meta` value is also forwarded to `paginationComponent`.

```tsx
import { $, component$, useStore, type QRL } from "@builder.io/qwik";
import { QwikTable, type ColumnConfig } from "qwik-table-core";

interface User {
  id: number;
  name: string;
}

interface TableMeta {
  onDelete$: QRL<(row: User) => void>;
}

const NameCell = component$<{
  row: User;
  meta?: TableMeta;
}>((props) => (
  <button onClick$={() => props.meta?.onDelete$(props.row)}>
    Delete {props.row.name}
  </button>
));

export default component$(() => {
  const rowData = useStore<User[]>([{ id: 1, name: "Ada Lovelace" }]);
  const onDelete$ = $((row: User) => {
    // Delete `row`.
  });
  const columnConfig: ColumnConfig<User, TableMeta>[] = [
    {
      id: "name",
      label: "Name",
      cellComponent: NameCell,
    },
  ];

  return (
    <QwikTable<User, TableMeta>
      rowData={rowData}
      columnConfig={columnConfig}
      rowKey={["id"]}
      meta={{ onDelete$ }}
    />
  );
});
```

### Styling via `classNames`

`classNames` applies CSS classes to named table slots. `headerClass` and `cellClass` are appended to the corresponding default classes.

```tsx
<QwikTable
  rowData={rowData}
  columnConfig={columnConfig}
  rowKey={["id"]}
  classNames={{
    container: "table-container",
    table: "table",
    thead: "table-head",
    headerRow: "table-header-row",
    th: "table-header-cell",
    tbody: "table-body",
    tr: "table-row",
    selectedTr: "table-row-selected",
    td: "table-cell",
    emptyRow: "table-empty-row",
    emptyCell: "table-empty-cell",
    loadingRow: "table-loading-row",
    loadingCell: "table-loading-cell",
  }}
/>
```

## Complete Props & Types Reference

### `QwikTableProps`

| Prop                    | Type                                                                                                                                        | Required | Default      | Description                                                                                                   |
| ----------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- | :------: | ------------ | ------------------------------------------------------------------------------------------------------------- |
| `rowData`               | `T[]` reactive store                                                                                                                        |   Yes    | -            | Source row objects; use `useStore<T[]>()`; filtering/sorting derive arrays without cloning or replacing rows. |
| `columnConfig`          | `ColumnConfig<T, TMeta>[]`                                                                                                                  |   Yes    | -            | Column definitions and renderers.                                                                             |
| `rowKey`                | `Extract<keyof T, string \| number>[]`                                                                                                      |   Yes    | -            | Property keys used to build the composite DOM key for each row.                                               |
| `columnVisibility`      | `Signal<ColumnVisibilityMap>`                                                                                                               |    No    | -            | Reactive per-column visibility overrides keyed by column `id`.                                                |
| `searchQuery`           | `string \| Signal<string>`                                                                                                                  |    No    | `""`         | Case-insensitive search value.                                                                                |
| `meta`                  | `TMeta`                                                                                                                                     |    No    | -            | Metadata or QRL handlers forwarded to header, cell, and pagination components.                                |
| `rowSelection`          | `Signal<Record<string, boolean>>`                                                                                                           |    No    | -            | Selected state keyed by composite `rowKey` string.                                                            |
| `disabledRows`          | `Record<string, boolean>` reactive store                                                                                                    |    No    | -            | Disabled state keyed by composite `rowKey` string.                                                            |
| `selectionMode`         | `"multiple" \| "single"`                                                                                                                    |    No    | `"multiple"` | Whether multiple or at most one row can be selected.                                                          |
| `onRowSelectionChange$` | `QRL<(selectedRowIds: string[], lastSelectedRowId?: string) => void>`                                                                       |    No    | -            | Called when selection changes; the second argument is the last toggled row ID.                                |
| `emptyComponent`        | `Component<object>`                                                                                                                         |    No    | -            | Rendered when there are no matching records.                                                                  |
| `loading`               | `boolean \| Signal<boolean>`                                                                                                                |    No    | `false`      | Shows the loading row in preference to rows or the empty state.                                               |
| `loadingComponent`      | `Component<object>`                                                                                                                         |    No    | -            | Custom content rendered in the loading row; defaults to `"Loading..."`.                                       |
| `onSort$`               | `QRL<(sortState: SortState) => void>`                                                                                                       |    No    | -            | Called when a sortable header is activated.                                                                   |
| `manualSort`            | `boolean`                                                                                                                                   |    No    | `false`      | Disables internal sorting.                                                                                    |
| `pageSize`              | `Signal<number>`                                                                                                                            |    No    | -            | Rows per page; omitted or `<= 0` disables pagination.                                                         |
| `currentPage`           | `Signal<number>`                                                                                                                            |    No    | `1`          | 1-indexed active page.                                                                                        |
| `manualPagination`      | `boolean`                                                                                                                                   |    No    | `false`      | Disables internal slicing for server pagination.                                                              |
| `totalRows`             | `number \| Signal<number>`                                                                                                                  |    No    | -            | Backend row count used when `manualPagination` is `true`.                                                     |
| `onPageChange$`         | `QRL<(page: number) => void>`                                                                                                               |    No    | -            | Called when the pagination component changes the page or page size.                                           |
| `paginationComponent`   | `Component<PaginationState & { onPageChange$: QRL<(page: number) => void>; onPageSizeChange$: QRL<(size: number) => void>; meta?: TMeta }>` |    No    | -            | Rendered below the table when pagination is active.                                                           |
| `classNames`            | `TableClassNames`                                                                                                                           |    No    | -            | Slot-based CSS classes.                                                                                       |

### `ColumnConfig`

| Prop              | Type                                                                                                                                                                                                                                                   | Required | Description                                                                                                                     |
| ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | :------: | ------------------------------------------------------------------------------------------------------------------------------- |
| `id`              | `Extract<keyof T, string \| number> \| string`                                                                                                                                                                                                         |   Yes    | Row property key or virtual column identifier.                                                                                  |
| `label`           | `string`                                                                                                                                                                                                                                               |   Yes    | Header text used when `headerComponent` is omitted.                                                                             |
| `hidden`          | `boolean`                                                                                                                                                                                                                                              |    No    | Hides the column by default; `columnVisibility` overrides this value.                                                           |
| `accessorFn$`     | `QRL<(row: T) => unknown>`                                                                                                                                                                                                                             |    No    | QRL value accessor used for filtering, sorting, and default rendering after client resolution.                                  |
| `accessorKey`     | `string`                                                                                                                                                                                                                                               |    No    | Nested dot-path used for filtering, sorting, and default rendering, for example `"address.city"`.                               |
| `sortable`        | `boolean`                                                                                                                                                                                                                                              |    No    | Enables header sorting. Default: `false`.                                                                                       |
| `sortFn$`         | `QRL<(a: T, b: T) => number>`                                                                                                                                                                                                                          |    No    | Lazy custom comparator; return negative/zero/positive for ascending comparison. The table inverts direction automatically.      |
| `searchable`      | `boolean`                                                                                                                                                                                                                                              |    No    | Includes the column in search filtering. Plain text columns default to `true`; columns with `cellComponent` default to `false`. |
| `headerClass`     | `string`                                                                                                                                                                                                                                               |    No    | CSS class appended to this column's header.                                                                                     |
| `cellClass`       | `string`                                                                                                                                                                                                                                               |    No    | CSS class appended to this column's cells.                                                                                      |
| `headerComponent` | `Component<{ column: ColumnConfig<T, TMeta>; sortDirection: SortDirection; isAllPageSelected: boolean; isSomePageSelected: boolean; toggleVisibleRows$: QRL<() => void>; isAllRowsSelected: boolean; toggleAllRows$: QRL<() => void>; meta?: TMeta }>` |    No    | Custom header renderer.                                                                                                         |
| `cellComponent`   | `Component<{ row: T; column: ColumnConfig<T, TMeta>; rowId: string; isSelected: boolean; isDisabled: boolean; toggleRow$: QRL<(rowId: string) => void>; meta?: TMeta }>`                                                                               |    No    | Custom cell renderer.                                                                                                           |

### `TableClassNames`

| Slot          | Applied element                    |
| ------------- | ---------------------------------- |
| `container`   | Outer wrapper `<div>`              |
| `table`       | `<table>`                          |
| `thead`       | `<thead>`                          |
| `headerRow`   | Header `<tr>`                      |
| `th`          | Default header `<th>`              |
| `tbody`       | `<tbody>`                          |
| `tr`          | Body `<tr>`                        |
| `selectedTr`  | Appended to a selected body `<tr>` |
| `disabledTr`  | Appended to a disabled body `<tr>` |
| `td`          | Default body `<td>`                |
| `emptyRow`    | Empty-state `<tr>`                 |
| `emptyCell`   | Empty-state `<td colSpan>`         |
| `loadingRow`  | Loading-state `<tr>`               |
| `loadingCell` | Loading-state `<td colSpan>`       |

### `PaginationState`

| Property      | Type     | Description                                         |
| ------------- | -------- | --------------------------------------------------- |
| `currentPage` | `number` | 1-indexed active page.                              |
| `pageSize`    | `number` | Configured rows per page.                           |
| `totalRows`   | `number` | Matching client-side rows or server-reported total. |
| `totalPages`  | `number` | Available pages, always at least `1`.               |

### Exported types

The package exports `Accessor<T>`, `Comparator<T>`, `ActiveSortDirection`, `ColumnConfig<T, TMeta>`, `ColumnVisibilityMap`, `PaginationState`, `QwikTableProps<T, TMeta>`, `RowViewModel<T>`, `SelectionMode`, `SortDirection`, `SortState`, `TableCellValue`, and `TableClassNames`.

- `Accessor<T>` is `(row: T) => unknown`.
- `Comparator<T>` is `(a: T, b: T) => number`.
- `ActiveSortDirection` is `"asc" | "desc"`.
- `SelectionMode` is `"multiple" | "single"`.
- `SortDirection` is `"asc" | "desc" | null`.
- `ColumnVisibilityMap` maps a column ID to `true` (visible) or `false` (hidden).

## Performance Guidelines

- Use `useStore<T[]>()` for `rowData` so additions, removals, array mutations, and nested row-property mutations remain reactive. Pass QRL handlers outside row objects and into `meta`.
- Filtering and sorting reorder references to the original row objects. A custom cell's `row`/`user` prop belongs to the source `rowData`; mutating it updates that same row after search or sort.
- Use `useSignal<Record<string, boolean>>` for `rowSelection` and replace its `.value` with a new selection map. Keep `disabledRows` as a reactive store keyed by the same composite row IDs.
- Pass QRL handlers and shared configuration through `meta` instead of creating non-QRL closures across the table API.
- Keep `pageSize` large enough to avoid unnecessary visible rows, and use `manualPagination` with `totalRows` for server-managed datasets.
- Use one or more unique, stable `rowKey` properties. Composite keys produce a stable row ID and are used by selection state.

## License

MIT © Omkar D. Hankare
