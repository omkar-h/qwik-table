import { describe, expect, it } from "vitest";
import {
  computePaginationState,
  computeProcessedRows,
} from "../components/qwikTable/pipeline";
import type { PipelineColumnMeta } from "../components/qwikTable/pipelineTypes";

interface UserRow {
  id: number;
  name: string;
  role: string;
  age: number | null;
  secretToken: string;
}

const sampleRows: UserRow[] = [
  { id: 1, name: "Charlie", role: "Admin", age: 32, secretToken: "tok-999" },
  { id: 2, name: "Alice", role: "Editor", age: 25, secretToken: "tok-111" },
  { id: 3, name: "Bob", role: "Viewer", age: null, secretToken: "tok-555" },
  { id: 4, name: "alice", role: "Admin", age: 25, secretToken: "tok-222" },
];

const baseColumns: PipelineColumnMeta[] = [
  { id: "id", label: "ID", accessorKey: "id", sortable: true, hidden: false },
  {
    id: "name",
    label: "Name",
    accessorKey: "name",
    sortable: true,
    hidden: false,
  },
  {
    id: "role",
    label: "Role",
    accessorKey: "role",
    sortable: true,
    hidden: false,
  },
  {
    id: "age",
    label: "Age",
    accessorKey: "age",
    sortable: true,
    hidden: false,
  },
  {
    id: "secretToken",
    label: "Secret",
    accessorKey: "secretToken",
    hidden: true,
  },
];

describe("computeProcessedRows", () => {
  it("returns a shallow copy of rows when query is blank and sort is inactive", () => {
    const result = computeProcessedRows({
      rows: sampleRows,
      columns: baseColumns,
      query: "   ",
      sortState: { columnId: null, direction: null },
    });

    expect(result).toEqual(sampleRows);
    expect(result).not.toBe(sampleRows);
  });

  it("filters case-insensitively across visible searchable columns only", () => {
    const byName = computeProcessedRows({
      rows: sampleRows,
      columns: baseColumns,
      query: "ALICE",
      sortState: { columnId: null, direction: null },
    });
    expect(byName.map((r) => r.id)).toEqual([2, 4]);

    // Hidden column does not match unless overridden via columnVisibility
    const hiddenMatch = computeProcessedRows({
      rows: sampleRows,
      columns: baseColumns,
      query: "tok-999",
      sortState: { columnId: null, direction: null },
    });
    expect(hiddenMatch).toEqual([]);

    const unhiddenMatch = computeProcessedRows({
      rows: sampleRows,
      columns: baseColumns,
      columnVisibility: { secretToken: true },
      query: "tok-999",
      sortState: { columnId: null, direction: null },
    });
    expect(unhiddenMatch.map((r) => r.id)).toEqual([1]);

    // Hiding a normally visible column excludes it from search
    const hiddenRole = computeProcessedRows({
      rows: sampleRows,
      columns: baseColumns,
      columnVisibility: { role: false },
      query: "Viewer",
      sortState: { columnId: null, direction: null },
    });
    expect(hiddenRole).toEqual([]);
  });

  it("respects cellComponent default exclusion and explicit searchable true/false", () => {
    const colsWithCustomCell: PipelineColumnMeta[] = [
      {
        id: "name",
        label: "Name",
        accessorKey: "name",
        searchable: false,
        hidden: false,
      },
      {
        id: "role",
        label: "Role",
        accessorKey: "role",
        hasCellComponent: true,
        hidden: false,
      },
    ];

    const skipped = computeProcessedRows({
      rows: sampleRows,
      columns: colsWithCustomCell,
      query: "Editor",
      sortState: { columnId: null, direction: null },
    });
    expect(skipped).toEqual([]);

    const searchableFalseIgnored = computeProcessedRows({
      rows: sampleRows,
      columns: colsWithCustomCell,
      query: "Alice",
      sortState: { columnId: null, direction: null },
    });
    expect(searchableFalseIgnored).toEqual([]);

    const optedIn = computeProcessedRows({
      rows: sampleRows,
      columns: [
        colsWithCustomCell[0],
        { ...colsWithCustomCell[1], searchable: true },
      ],
      query: "Editor",
      sortState: { columnId: null, direction: null },
    });
    expect(optedIn.map((r) => r.id)).toEqual([2]);
  });

  it("uses accessorFns during both filtering and sorting", () => {
    const result = computeProcessedRows({
      rows: sampleRows,
      columns: [
        { id: "computed", label: "Computed", sortable: true, hidden: false },
      ],
      query: "editor-25",
      sortState: { columnId: "computed", direction: "asc" },
      accessorFns: {
        computed: (r) => `${r.role.toLowerCase()}-${r.age ?? "na"}`,
      },
    });

    expect(result.map((r) => r.id)).toEqual([2]);
  });

  it("sorts ascending and descending with tie-breaking, nullish handling, and fallback path lookup", () => {
    const asc = computeProcessedRows({
      rows: sampleRows,
      columns: baseColumns,
      query: "",
      sortState: { columnId: "age", direction: "asc" },
    });
    expect(asc.map((r) => r.id)).toEqual([2, 4, 1, 3]);

    const desc = computeProcessedRows({
      rows: sampleRows,
      columns: baseColumns,
      query: "",
      sortState: { columnId: "age", direction: "desc" },
    });
    expect(desc.map((r) => r.id)).toEqual([3, 1, 4, 2]);

    const byUnlistedKey = computeProcessedRows({
      rows: sampleRows,
      columns: baseColumns,
      query: "",
      sortState: { columnId: "secretToken", direction: "asc" },
    });
    expect(byUnlistedKey.map((r) => r.id)).toEqual([2, 4, 3, 1]);
  });

  it("delegates sorting to activeComparator when provided and skips sorting when manualSort is true", () => {
    const customSorted = computeProcessedRows({
      rows: sampleRows,
      columns: baseColumns,
      query: "",
      sortState: { columnId: "id", direction: "asc" },
      activeComparator: (a, b) => b.id - a.id,
    });
    expect(customSorted.map((r) => r.id)).toEqual([4, 3, 2, 1]);

    const manual = computeProcessedRows({
      rows: sampleRows,
      columns: baseColumns,
      query: "",
      sortState: { columnId: "id", direction: "desc" },
      manualSort: true,
    });
    expect(manual.map((r) => r.id)).toEqual([1, 2, 3, 4]);
  });
});

describe("computePaginationState", () => {
  it("disables pagination when pageSize <= 0 and respects columnVisibility", () => {
    const result = computePaginationState({
      processedRows: sampleRows,
      columns: baseColumns,
      columnVisibility: { secretToken: true, id: false },
      pageSize: 0,
      currentPage: 1,
    });

    expect(result.pagination).toBeNull();
    expect(result.visibleRows).toEqual(sampleRows);
    expect(result.visibleColumns.map((c) => c.id)).toEqual([
      "name",
      "role",
      "age",
      "secretToken",
    ]);
  });

  it("slices rows, floors fractional pages, and clamps out-of-range currentPage values", () => {
    const page2 = computePaginationState({
      processedRows: sampleRows,
      columns: baseColumns,
      pageSize: 2,
      currentPage: 2.8,
    });
    expect(page2.visibleRows.map((r) => r.id)).toEqual([3, 4]);
    expect(page2.pagination).toEqual({
      currentPage: 2,
      pageSize: 2,
      totalRows: 4,
      totalPages: 2,
    });

    const clampedHigh = computePaginationState({
      processedRows: sampleRows,
      columns: baseColumns,
      pageSize: 2,
      currentPage: 99,
    });
    expect(clampedHigh.pagination?.currentPage).toBe(2);
    expect(clampedHigh.visibleRows.map((r) => r.id)).toEqual([3, 4]);

    const clampedLow = computePaginationState({
      processedRows: sampleRows,
      columns: baseColumns,
      pageSize: 2,
      currentPage: -3,
    });
    expect(clampedLow.pagination?.currentPage).toBe(1);
    expect(clampedLow.visibleRows.map((r) => r.id)).toEqual([1, 2]);
  });

  it("handles empty rows with totalPages = 1", () => {
    const empty = computePaginationState({
      processedRows: [],
      columns: baseColumns,
      pageSize: 10,
      currentPage: 1,
    });
    expect(empty.visibleRows).toEqual([]);
    expect(empty.pagination).toEqual({
      currentPage: 1,
      pageSize: 10,
      totalRows: 0,
      totalPages: 1,
    });
  });

  it("does not re-slice processedRows and uses totalRows when manualPagination is true", () => {
    const serverPageRows = sampleRows.slice(0, 2);
    const result = computePaginationState({
      processedRows: serverPageRows,
      columns: baseColumns,
      pageSize: 2,
      currentPage: 3,
      manualPagination: true,
      totalRows: 10,
    });

    expect(result.visibleRows).toEqual(serverPageRows);
    expect(result.pagination).toEqual({
      currentPage: 3,
      pageSize: 2,
      totalRows: 10,
      totalPages: 5,
    });
  });
});
