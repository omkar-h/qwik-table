import {
  $,
  component$,
  Signal,
  useSignal,
  useStore,
  type QRL,
} from "@builder.io/qwik";
import { SelectionFlags } from "../components/qwikTable/selectionTypes";
import {
  ColumnVisibilityMap,
  QwikTable,
  type ColumnConfig,
  type SortDirection,
  type SortState,
} from "../index";
import { ColumnVisibilityToggle } from "./ColumnVisibilityToggle";
import { MOCK_USERS } from "./contants";
import { GreetButton } from "./GreetButton";
import { TablePagination } from "./Pagination";
import { SelectionToolbar } from "./SelectionToolbar";
import type { User } from "./types";

/** Typed meta object forwarded to all custom header/cell components */
interface SandboxMeta {
  onDelete$: QRL<(user: User) => void>;
  onToggleRowDisabled$: QRL<(rowId: string) => void>;
  onShiftSelect$: QRL<
    (rowId: string, toggleRow$: QRL<(rowId: string) => void>) => Promise<void>
  >;
}

/** Header checkbox matching `toggleVisibleRows$` in your current `types.ts` */
const SelectAllHeader = component$<{
  column: ColumnConfig<User, SandboxMeta>;
  sortDirection: SortDirection;
  toggleVisibleRows$: QRL<() => void>;
  toggleAllRows$: QRL<() => void>;
  meta?: SandboxMeta;
  selectionFlags: Signal<SelectionFlags>;
}>((props) => {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
      <input
        type="checkbox"
        aria-label="Select all rows on page"
        indeterminate={props.selectionFlags.value.isSomePageSelected}
        checked={props.selectionFlags.value.isAllPageSelected}
        onChange$={props.toggleVisibleRows$}
        style={{ cursor: "pointer", width: "16px", height: "16px" }}
      />
    </div>
  );
});

/** Per-row checkbox supporting shift-click range selection */
const SelectCell = component$<{
  row: User;
  rowId: string;
  isSelected: boolean;
  isDisabled: boolean;
  toggleRow$: QRL<(rowId: string) => void>;
  meta?: SandboxMeta;
}>((props) => {
  const firstName = props.row.firstName;
  const lastName = props.row.lastName;
  const shiftSelect = props.meta?.onShiftSelect$;
  const toggleRow = props.toggleRow$;
  const rowId = props.rowId;
  const isSelected = props.isSelected;
  return (
    <input
      type="checkbox"
      aria-label={`Select ${firstName} ${lastName}`}
      checked={isSelected}
      disabled={props.isDisabled}
      aria-disabled={props.isDisabled ? "true" : undefined}
      preventdefault:click
      onClick$={async (event) => {
        if (event.shiftKey && shiftSelect) {
          shiftSelect?.(rowId, toggleRow);
        } else {
          toggleRow(rowId);
        }
      }}
      style={{ cursor: "pointer", width: "16px", height: "16px" }}
    />
  );
});

const DisabledCell = component$<{
  rowId: string;
  isDisabled: boolean;
  meta?: SandboxMeta;
}>((props) => (
  <button
    type="button"
    aria-pressed={props.isDisabled}
    onClick$={() => props.meta?.onToggleRowDisabled$(props.rowId)}
  >
    {props.isDisabled ? "Enable row" : "Disable row"}
  </button>
));

const FirstNameHeader = component$<{
  column: ColumnConfig<User, SandboxMeta>;
  sortDirection: SortDirection;
}>((props) => (
  <span>
    {props.column.label}{" "}
    {props.sortDirection === "asc"
      ? "↑"
      : props.sortDirection === "desc"
        ? "↓"
        : "↕"}
  </span>
));

const AgeCell = component$<{ row: User; isDisabled: boolean }>((props) => (
  <span>{String(props.row.age)} yrs</span>
));

const NoteCell = component$<{ row: User; isDisabled: boolean }>((props) => (
  <input
    type="text"
    placeholder="Add note..."
    value={props.row.note ?? ""}
    disabled={props.isDisabled}
    onInput$={(_event, el) => {
      props.row.note = el.value;
    }}
  />
));

const EphemeralCounterCell = component$<{ row: User }>((props) => {
  const count = useSignal(0);
  const userName = `${props.row.firstName} ${props.row.lastName}`;

  return (
    <button
      type="button"
      aria-label={`Temporary clicks for ${userName}`}
      onClick$={$(() => {
        count.value++;
      })}
    >
      Clicks: {count.value}
    </button>
  );
});

const ActionCell = component$<{ row: User; isDisabled: boolean }>((props) => (
  <GreetButton user={props.row} disabled={props.isDisabled} />
));

const DeleteCell = component$<{
  row: User;
  isDisabled: boolean;
  meta?: SandboxMeta;
}>((props) => {
  return (
    <button
      type="button"
      disabled={props.isDisabled}
      onClick$={() => {
        props.meta?.onDelete$(props.row);
      }}
    >
      Delete {props.row.firstName} {props.row.lastName}
    </button>
  );
});

const EmptyState = component$(() => (
  <span>No matching users. Try changing the search or column visibility.</span>
));

const LoadingState = component$(() => (
  <span data-testid="loading-users">Loading users...</span>
));

export const TableSandbox = component$(() => {
  const users = useStore<User[]>(structuredClone(MOCK_USERS));
  const searchQuery = useSignal("");
  const isLoading = useSignal(false);
  const lastSortEvent = useSignal("None yet");
  const currentPage = useSignal(1);
  const pageSize = useSignal(500);
  const virtualizationEnabled = useSignal(false);
  const rowSelection = useSignal<Record<string, boolean>>({});
  const disabledRows = useStore<Record<string, boolean>>({});
  const lastSelectedRowId = useSignal<string>();
  const columnVisibility = useSignal<ColumnVisibilityMap>({});

  const columns: ColumnConfig<User, SandboxMeta>[] = [
    {
      id: "select",
      label: "Select",
      headerComponent: SelectAllHeader,
      cellComponent: SelectCell,
    },
    {
      id: "firstName",
      label: "First Name",
      sortable: true,
      headerComponent: FirstNameHeader,
    },
    { id: "lastName", label: "Last Name", sortable: true },
    {
      id: "fullName",
      label: "Full Name (accessorFn$)",
      accessorFn$: $((row: User) => `${row.firstName} ${row.lastName}`),
      sortable: true,
    },
    {
      id: "age",
      label: "Age",
      sortable: true,
      headerClass: "age-header",
      cellClass: "age-cell",
      cellComponent: AgeCell,
    },
    { id: "email", label: "Email", sortable: true },
    { id: "department", label: "Department", sortable: true },
    {
      id: "city",
      label: "City (accessorKey)",
      accessorKey: "address.city",
      sortable: true,
    },
    {
      id: "startDate",
      label: "Start Date (custom sort)",
      accessorKey: "employment.startDate",
      accessorFn$: $((row: User) =>
        new Intl.DateTimeFormat("en-US", {
          year: "numeric",
          month: "short",
          day: "numeric",
          timeZone: "UTC",
        }).format(new Date(`${row.employment.startDate}T00:00:00Z`)),
      ),
      sortable: true,
      sortFn$: $(
        (a: User, b: User) =>
          Date.parse(a.employment.startDate) -
          Date.parse(b.employment.startDate),
      ),
    },
    {
      id: "annualSalary",
      label: "Annual Salary",
      accessorKey: "annualSalary",
      sortable: true,
    },
    {
      id: "note",
      label: "Notes (Persistent)",
      cellComponent: NoteCell,
    },
    {
      id: "ephemeralCounter",
      label: "Temporary clicks",
      cellComponent: EphemeralCounterCell,
    },
    {
      id: "actions",
      label: "Actions",
      cellComponent: ActionCell,
    },
    {
      id: "delete",
      label: "Delete",
      cellComponent: DeleteCell,
    },
    {
      id: "disabled",
      label: "Row availability",
      cellComponent: DisabledCell,
    },
  ];

  const handleSort$ = $((state: SortState) => {
    lastSortEvent.value = `${state.columnId ?? "reset"} (${state.direction ?? "none"})`;
  });

  const handleDelete$ = $((targetUser: User) => {
    const index = users.findIndex(
      (u) =>
        u.firstName === targetUser.firstName &&
        u.lastName === targetUser.lastName,
    );
    if (index !== -1) {
      users.splice(index, 1);
      if (
        lastSelectedRowId.value ===
        `${targetUser.lastName}-${targetUser.firstName}`
      ) {
        lastSelectedRowId.value = undefined;
      }
    }
  });

  const handleRowSelectionChange$ = $(
    (_selectedRowIds: string[], selectedRowId?: string) => {
      lastSelectedRowId.value = selectedRowId;
    },
  );

  const handleToggleRowDisabled$ = $((rowId: string) => {
    if (disabledRows[rowId]) {
      delete disabledRows[rowId];
    } else {
      disabledRows[rowId] = true;
    }
  });

  const handleShiftSelect$ = $(
    async (targetRowId: string, toggleRow$: QRL<(rowId: string) => void>) => {
      let anchorIndex = -1;
      let targetIndex = -1;
      for (let i = 0; i < users.length; i++) {
        const user = users[i];

        if (`${user.lastName}-${user.firstName}` === lastSelectedRowId.value) {
          anchorIndex = i;
        }

        if (`${user.lastName}-${user.firstName}` === targetRowId) {
          targetIndex = i;
        }
      }

      if (anchorIndex < 0 || targetIndex < 0) {
        await toggleRow$(targetRowId);
        return;
      }

      const start = Math.min(anchorIndex, targetIndex);
      const end = Math.max(anchorIndex, targetIndex);
      for (let index = start; index <= end; index++) {
        const user = users[index];
        const rowId = `${user.lastName}-${user.firstName}`;
        if (!rowSelection.value[rowId]) {
          // on dev side it could be better instead of toggling on per row basis
          await toggleRow$(rowId);
        }
      }
      lastSelectedRowId.value = targetRowId;
    },
  );

  const handleBulkDelete$ = $(() => {
    const selectedMap = rowSelection.value;
    for (let i = users.length - 1; i >= 0; i--) {
      const key = `${users[i].lastName}-${users[i].firstName}`;
      if (selectedMap[key]) {
        users.splice(i, 1);
      }
    }
    rowSelection.value = {};
    lastSelectedRowId.value = undefined;
  });

  return (
    <div style={{ padding: "2rem", fontFamily: "sans-serif" }}>
      <div style={{ display: "flex", gap: "1rem" }}>
        <p>
          <strong>Last onSort$:</strong> {lastSortEvent.value}
        </p>

        <SelectionToolbar
          users={users}
          rowSelection={rowSelection}
          onBulkDelete$={handleBulkDelete$}
        />
      </div>
      <p>Click a row, then Shift-click another row to select the range.</p>
      <p>
        Use the Row availability column to disable rows and test individual,
        page, and all-row selection.
      </p>
      <p>
        Enable virtualization, increment a Temporary clicks counter, and scroll
        that row out of view and back: its count resets. Notes are stored on the
        row object, so they persist when the row is remounted.
      </p>

      <div style={{ display: "flex", gap: "0.5rem", margin: "1rem 0" }}>
        <button
          type="button"
          onClick$={$(() => {
            isLoading.value = true;
          })}
        >
          Show loading state
        </button>
        <button
          type="button"
          onClick$={$(() => {
            isLoading.value = false;
          })}
        >
          Finish loading
        </button>
        <button
          type="button"
          onClick$={$(() => {
            users.splice(0, users.length, ...structuredClone(MOCK_USERS));
            isLoading.value = false;
          })}
        >
          Restore sample users
        </button>
        <button
          type="button"
          onClick$={$(() => {
            users.splice(0, users.length);
            isLoading.value = false;
          })}
        >
          Clear users
        </button>
      </div>

      <label
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.5rem",
          margin: "1rem 0",
        }}
      >
        Search visible columns:
        <input
          type="search"
          value={searchQuery.value}
          onInput$={(_event, element) => {
            searchQuery.value = element.value;
            currentPage.value = 1;
          }}
          placeholder="Try a city, department, date, or salary..."
        />
      </label>

      <div
        style={{
          display: "flex",
          alignItems: "center",
          gap: "0.75rem",
          margin: "1rem 0",
        }}
      >
        <button
          type="button"
          aria-pressed={virtualizationEnabled.value}
          onClick$={$(() => {
            virtualizationEnabled.value = !virtualizationEnabled.value;
          })}
        >
          {virtualizationEnabled.value
            ? "Disable row virtualization"
            : "Enable row virtualization"}
        </button>
        <span>48px rows, 480px viewport, 5-row overscan</span>
      </div>

      <ColumnVisibilityToggle
        columns={columns}
        columnVisibility={columnVisibility}
      />

      <QwikTable<User, SandboxMeta>
        rowData={users}
        columnConfig={columns}
        rowKey={["lastName", "firstName"]}
        columnVisibility={columnVisibility}
        searchQuery={searchQuery}
        virtualization={
          virtualizationEnabled.value
            ? {
                enabled: true,
                rowHeight: 48,
                overscan: 5,
                containerHeight: 480,
              }
            : undefined
        }
        loading={isLoading}
        loadingComponent={LoadingState}
        rowSelection={rowSelection}
        disabledRows={disabledRows}
        onSort$={handleSort$}
        onRowSelectionChange$={handleRowSelectionChange$}
        meta={{
          onDelete$: handleDelete$,
          onToggleRowDisabled$: handleToggleRowDisabled$,
          onShiftSelect$: handleShiftSelect$,
        }}
        classNames={{
          table: "demo-table",
          th: "demo-th",
          td: "demo-td",
          container: virtualizationEnabled.value
            ? "demo-container demo-virtualized-container"
            : "demo-container",
          selectedTr: "selected-row",
          disabledTr: "disabled-row",
          tr: "demo-tr",
          loadingRow: "demo-loading-row",
          loadingCell: "demo-loading-cell",
        }}
        currentPage={currentPage}
        pageSize={pageSize}
        paginationComponent={TablePagination}
        emptyComponent={EmptyState}
      />
    </div>
  );
});
