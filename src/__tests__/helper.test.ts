import { describe, expect, it } from "vitest";
import {
  buildColumnFunctions,
  buildSerializableColumns,
  cx,
  defaultCompare,
  getColumnValue,
  getPipelineColumnValue,
  getRowKey,
  getValueByPath,
  isColumnVisible,
  normalizeForDefaultSort,
  toAriaSort,
} from "../components/qwikTable/helper";
import type { ColumnConfig } from "../components/qwikTable/types";
import type { QRL } from "@builder.io/qwik";
import { PipelineColumnMeta } from "../components/qwikTable/pipelineTypes";

describe("cx", () => {
  it("joins truthy class names and ignores undefined/empty values", () => {
    expect(cx("table", undefined, "table-striped", "")).toBe(
      "table table-striped",
    );
  });

  it("returns undefined when no valid class names are provided", () => {
    expect(cx(undefined, "", undefined)).toBeUndefined();
    expect(cx()).toBeUndefined();
  });
});

describe("getRowKey", () => {
  const row = { id: 42, tenant: "acme", name: "Widget" };

  it("falls back to stringified rowIndex when keys are omitted or empty", () => {
    expect(getRowKey(row, 0)).toBe("0");
    expect(getRowKey(row, 5, [])).toBe("5");
  });

  it("builds single and composite keys joined by hyphen", () => {
    expect(getRowKey(row, 0, ["id"])).toBe("42");
    expect(getRowKey(row, 0, ["tenant", "id"])).toBe("acme-42");
  });
});

describe("getValueByPath", () => {
  const sample = {
    name: "Alice",
    "meta.version": 2,
    user: {
      profile: {
        email: "alice@example.com",
      },
    },
    nullish: null,
  };

  it("returns undefined for null, non-object, or empty path", () => {
    expect(getValueByPath(null, "name")).toBeUndefined();
    expect(getValueByPath(undefined, "name")).toBeUndefined();
    expect(getValueByPath("string", "length")).toBeUndefined();
    expect(getValueByPath(sample, "")).toBeUndefined();
  });

  it("resolves direct properties including literal dotted keys before traversal", () => {
    expect(getValueByPath(sample, "name")).toBe("Alice");
    expect(getValueByPath(sample, "meta.version")).toBe(2);
    expect(getValueByPath(sample, "nullish")).toBeNull();
  });

  it("resolves nested dot-separated paths", () => {
    expect(getValueByPath(sample, "user.profile.email")).toBe(
      "alice@example.com",
    );
    expect(getValueByPath(sample, "user.profile.missing")).toBeUndefined();
    expect(getValueByPath(sample, "nullish.deep")).toBeUndefined();
  });

  it("supports case-insensitive lookup only when enabled", () => {
    expect(getValueByPath(sample, "NAME")).toBeUndefined();
    expect(getValueByPath(sample, "NAME", { caseInsensitive: true })).toBe(
      "Alice",
    );
    expect(
      getValueByPath(sample, "USER.Profile.EMAIL", { caseInsensitive: true }),
    ).toBe("alice@example.com");
  });
});

describe("toAriaSort", () => {
  it("returns undefined when column is not sortable", () => {
    expect(toAriaSort(false, "asc")).toBeUndefined();
    expect(toAriaSort(undefined, "desc")).toBeUndefined();
  });

  it("maps sort directions to valid aria-sort values when sortable", () => {
    expect(toAriaSort(true, "asc")).toBe("ascending");
    expect(toAriaSort(true, "desc")).toBe("descending");
    expect(toAriaSort(true, null)).toBe("none");
  });
});

describe("isColumnVisible", () => {
  it("respects columnVisibility map overrides over col.hidden", () => {
    expect(isColumnVisible({ id: "age", hidden: true }, { age: true })).toBe(
      true,
    );
    expect(isColumnVisible({ id: "age", hidden: false }, { age: false })).toBe(
      false,
    );
  });

  it("falls back to col.hidden when no override is present", () => {
    expect(isColumnVisible({ id: "age", hidden: true }, undefined)).toBe(false);
    expect(isColumnVisible({ id: "age", hidden: true }, {})).toBe(false);
    expect(isColumnVisible({ id: "age" }, {})).toBe(true);
  });
});

describe("getColumnValue & getPipelineColumnValue", () => {
  const row = { id: 1, first: "Ada", last: "Lovelace", nested: { score: 99 } };

  it("prefers accessorFn over accessorKey and id", () => {
    const col: ColumnConfig<typeof row> = {
      id: "fullName",
      label: "Full Name",
      accessorKey: "first",
    };
    expect(getColumnValue(row, col, (r) => `${r.first} ${r.last}`)).toBe(
      "Ada Lovelace",
    );
    expect(getColumnValue(row, col)).toBe("Ada");
  });

  it("resolves pipeline column value via accessorFns map or path fallback", () => {
    const meta: PipelineColumnMeta = {
      id: "score",
      label: "Score",
      accessorKey: "nested.score",
      hidden: false,
    };
    expect(getPipelineColumnValue(row, meta, undefined)).toBe(99);
    expect(
      getPipelineColumnValue(row, meta, { score: (r) => r.nested.score * 2 }),
    ).toBe(198);
  });
});

describe("normalizeForDefaultSort & defaultCompare", () => {
  it("normalizes nullish, empty strings, Dates, numeric strings, and text", () => {
    expect(normalizeForDefaultSort(null)).toBeNull();
    expect(normalizeForDefaultSort(undefined)).toBeNull();
    expect(normalizeForDefaultSort("   ")).toBeNull();
    expect(normalizeForDefaultSort("  -42.5 ")).toBe(-42.5);
    expect(normalizeForDefaultSort("  Hello ")).toBe("hello");

    const date = new Date("2026-01-01T00:00:00.000Z");
    expect(normalizeForDefaultSort(date)).toBe(date.getTime());
  });

  it("compares numbers and numeric strings numerically", () => {
    expect(defaultCompare(2, 10)).toBeLessThan(0);
    expect(defaultCompare("2", "10")).toBeLessThan(0);
    expect(defaultCompare("-5", "0")).toBeLessThan(0);
  });

  it("compares Dates chronologically", () => {
    const earlier = new Date("2026-01-01");
    const later = new Date("2026-06-01");
    expect(defaultCompare(earlier, later)).toBeLessThan(0);
    expect(defaultCompare(later, earlier)).toBeGreaterThan(0);
  });

  it("compares strings with natural numeric ordering and case insensitivity", () => {
    expect(defaultCompare("item-2", "item-10")).toBeLessThan(0);
    expect(defaultCompare("Alpha", "alpha")).toBe(0);
  });

  it("always pushes null, undefined, and empty strings to the end", () => {
    expect(defaultCompare(null, "a")).toBe(1);
    expect(defaultCompare("", 0)).toBe(1);
    expect(defaultCompare("a", undefined)).toBe(-1);
    expect(defaultCompare(null, "")).toBe(0);
  });
});

describe("buildSerializableColumns & buildColumnFunctions", () => {
  const fakeCell = (() =>
    null) as unknown as ColumnConfig<object>["cellComponent"];
  const fakeSort$ = (() => 0) as unknown as QRL<
    (a: object, b: object) => number
  >;
  const fakeAccessor$ = ((r: object) => r) as unknown as QRL<
    (row: object) => unknown
  >;

  const columns: ColumnConfig<object>[] = [
    {
      id: "id",
      label: "ID",
      accessorKey: "id",
      sortable: true,
      sortFn$: fakeSort$,
    },
    {
      id: "custom",
      label: "Custom",
      hidden: true,
      searchable: false,
      cellComponent: fakeCell,
      accessorFn$: fakeAccessor$,
    },
  ];

  it("extracts strictly serializable metadata without function references", () => {
    const serialized = buildSerializableColumns(columns);
    expect(serialized).toEqual([
      {
        id: "id",
        label: "ID",
        accessorKey: "id",
        hidden: false,
        searchable: undefined,
        sortable: true,
        hasCellComponent: false,
      },
      {
        id: "custom",
        label: "Custom",
        accessorKey: undefined,
        hidden: true,
        searchable: false,
        sortable: undefined,
        hasCellComponent: true,
      },
    ]);
  });

  it("extracts sortFn$ and accessorFn$ QRL entries keyed by column id", () => {
    const fns = buildColumnFunctions(columns);
    expect(fns.sortFnMap).toEqual({ id: fakeSort$ });
    expect(fns.accessorsFnQrls).toEqual([
      { id: "custom", accessorFn$: fakeAccessor$ },
    ]);
  });
});
