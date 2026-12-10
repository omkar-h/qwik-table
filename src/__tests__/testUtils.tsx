import { $, QRL } from "@builder.io/qwik";
import { ColumnConfig, SortDirection } from "../components/qwikTable/types";
import { CustomRoleHeader, CustomActionCell } from "./testComponents";

// =============================================================================
// 1. Core Data Structures and Sample Data
// =============================================================================

export interface UserRow {
  id: string;
  name: string;
  role: string;
  address: {
    city: string;
  };
}

export interface TableMeta {
  onInspect$: QRL<(rowId: string) => void>;
}

export type ScenarioMode = "default" | "classNames" | "empty" | "slots";

export const sampleRows: UserRow[] = [
  {
    id: "1",
    name: "Ada Lovelace",
    role: "Architect",
    address: { city: "London" },
  },
  {
    id: "2",
    name: "Grace Hopper",
    role: "Compiler",
    address: { city: "Arlington" },
  },
];

export const extraRows: UserRow[] = [
  ...sampleRows,
  {
    id: "3",
    name: "Margaret Hamilton",
    role: "Flight Software",
    address: { city: "Boston" },
  },
  {
    id: "4",
    name: "Alan Turing",
    role: "Computation",
    address: { city: "Cambridge" },
  },
];

// =============================================================================
// 2. Table Column Configuration
// =============================================================================

export const baseColumns: ColumnConfig<UserRow, TableMeta>[] = [
  {
    id: "name",
    label: "Name",
    accessorKey: "name",
    headerClass: "col-name-th",
    cellClass: "col-name-td",
  },
  {
    id: "address.city",
    label: "City",
    accessorFn$: $((row: UserRow) => row.address.city),
    headerClass: "col-city-th",
    cellClass: "col-city-td",
  },
];

export const columnsWithSlots: ColumnConfig<UserRow, TableMeta>[] = [
  ...baseColumns,
  {
    id: "actions",
    label: "Actions",
    headerComponent: CustomRoleHeader,
    cellComponent: CustomActionCell,
  },
];

export const sortableAndSelectableColumns: ColumnConfig<
  UserRow,
  PaginatedMeta
>[] = [
  {
    id: "name",
    label: "Name",
    accessorKey: "name",
    sortable: true,
    searchable: true,
  },
  {
    id: "address.city",
    label: "City",
    accessorFn$: $((row: UserRow) => row.address.city),
    sortable: true,
    sortFn$: $((a: UserRow, b: UserRow) =>
      a.address.city.localeCompare(b.address.city),
    ),
    searchable: true,
  },
  {
    id: "role",
    label: "Role",
    accessorKey: "role",
    sortable: false,
    searchable: true,
  },
];

// =============================================================================
// 3. State and Pagination Interfaces
// =============================================================================

export interface PaginatedMeta {
  page: number;
  pageSize: number;
  totalPages: number;
  totalRows: number;
}

export interface HarnessStoreState {
  search: string;
  pageSize: number;
  currentPage: number;
  selectionMode: "single" | "multiple";
}

export interface TestRecorder {
  selectedIds: string[];
  sortEvents: Array<{ columnId: string | null; direction: SortDirection }>;
  pageEvents: number[];
  selectionEvents: string[][];
}

// =============================================================================
// 4. Utility Functions
// =============================================================================

export const flushMacrotasks = async (ms = 20) => {
  await new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });
};
