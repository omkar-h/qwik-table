import { component$, type QRL, type Signal } from "@builder.io/qwik";
import { PaginationState, ColumnConfig } from "../components/qwikTable/types";
import type { SelectionFlags } from "../components/qwikTable/selectionTypes";
import { PaginatedMeta, UserRow, TableMeta } from "./testUtils";

export const TestPaginationBar = component$<
  PaginationState & {
    onPageChange$: QRL<(page: number) => void>;
    onPageSizeChange$: QRL<(pageSize: number) => void>;
    meta?: PaginatedMeta;
  }
>(({ currentPage, totalPages, onPageChange$ }) => {
  return (
    <div data-testid="pagination-bar">
      <span data-testid="pagination-info">
        Page {currentPage} of {totalPages}
      </span>
      <button
        type="button"
        data-testid="page-prev"
        onClick$={async () => {
          await onPageChange$(currentPage - 1);
        }}
      >
        Prev
      </button>
      <button
        type="button"
        data-testid="page-next"
        onClick$={async () => {
          await onPageChange$(currentPage + 1);
        }}
      >
        Next
      </button>
    </div>
  );
});

export const SelectionBatchHeader = component$<{
  selectionFlags: Signal<SelectionFlags>;
  toggleVisibleRows$: QRL<() => void>;
  toggleAllRows$: QRL<() => void>;
}>(({ selectionFlags, toggleVisibleRows$, toggleAllRows$ }) => {
  return (
    <div>
      <button
        type="button"
        data-testid="toggle-page-selection"
        onClick$={async () => {
          await toggleVisibleRows$();
        }}
      >
        {selectionFlags.value.isAllPageSelected
          ? "Unselect Page"
          : "Select Page"}
      </button>
      <button
        type="button"
        data-testid="toggle-all-selection"
        onClick$={async () => {
          await toggleAllRows$();
        }}
      >
        Toggle All
      </button>
    </div>
  );
});

export const SelectionRowCell = component$<{
  row: UserRow;
  rowId: string;
  isSelected: boolean;
  toggleRow$: QRL<(rowId: string) => void>;
}>(({ rowId, isSelected, toggleRow$ }) => {
  return (
    <button
      type="button"
      data-testid={`select-row-${rowId}`}
      aria-pressed={isSelected}
      onClick$={async () => {
        await toggleRow$(rowId);
      }}
    >
      {isSelected ? "Selected" : "Select"} {rowId}
    </button>
  );
});

export const CustomEmptyState = component$(() => {
  return <div data-testid="custom-empty">No matching records found.</div>;
});

export const CustomRoleHeader = component$<{
  column: ColumnConfig<UserRow, TableMeta>;
}>(({ column }) => {
  return <span data-testid="custom-role-header">Header: {column.label}</span>;
});

export const CustomActionCell = component$<{
  row: UserRow;
  rowId: string;
  meta?: TableMeta;
}>(({ row, rowId, meta }) => {
  return (
    <button
      type="button"
      data-testid={`inspect-${rowId}`}
      onClick$={async () => {
        if (meta?.onInspect$) {
          await meta.onInspect$(row.id);
        }
      }}
    >
      Inspect {row.name}
    </button>
  );
});
