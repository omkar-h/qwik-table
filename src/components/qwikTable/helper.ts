import type { PipelineColumnMeta } from "./pipelineTypes";
import type {
  Accessor,
  ColumnConfig,
  ColumnVisibilityMap,
  SortDirection,
} from "./types";
import type { QRL } from "@builder.io/qwik";

export const cx = (...classes: (string | undefined)[]): string | undefined => {
  const joined = classes.filter(Boolean).join(" ");
  return joined || undefined;
};

export const getRowKey = <T extends object>(
  row: T,
  rowIndex: number,
  keys?: Extract<keyof T, string | number>[],
): string => {
  if (!keys || keys.length === 0) return String(rowIndex);
  return keys
    .map((key: Extract<keyof T, string | number>): string =>
      String((row as Record<string, unknown>)[String(key)]),
    )
    .join("-");
};

export const getValueByPath = (
  obj: unknown,
  path: string,
  options?: { caseInsensitive?: boolean },
): unknown => {
  if (obj == null || typeof obj !== "object" || !path) {
    return undefined;
  }

  const record = obj as Record<string, unknown>;

  // 1. Direct property match (including literal keys with dots if defined)
  if (Object.prototype.hasOwnProperty.call(record, path)) {
    const direct = record[path];
    if (direct !== undefined) {
      return direct;
    }
  }

  if (!path.includes(".")) {
    if (!options?.caseInsensitive) {
      return undefined;
    }
    const lowerTarget = path.toLowerCase();
    const matchedKey = Object.keys(record).find(
      (k) => k.toLowerCase() === lowerTarget,
    );
    return matchedKey ? record[matchedKey] : undefined;
  }

  // 2. Nested dot-path traversal
  const segments = path.split(".");
  let current: unknown = obj;

  for (let i = 0; i < segments.length; i++) {
    if (current == null || typeof current !== "object") {
      return undefined;
    }
    const segRecord = current as Record<string, unknown>;
    const segment = segments[i];

    if (Object.prototype.hasOwnProperty.call(segRecord, segment)) {
      current = segRecord[segment];
    } else if (options?.caseInsensitive) {
      const lowerSeg = segment.toLowerCase();
      const matchedKey = Object.keys(segRecord).find(
        (k) => k.toLowerCase() === lowerSeg,
      );
      current = matchedKey ? segRecord[matchedKey] : undefined;
    } else {
      return undefined;
    }
  }

  return current;
};

export const toAriaSort = (
  sortable: boolean | undefined,
  direction: SortDirection,
): "ascending" | "descending" | "none" | undefined => {
  if (!sortable) return undefined;
  if (direction === "asc") return "ascending";
  if (direction === "desc") return "descending";
  return "none";
};

export interface ColumnVisibilityTarget {
  id: ColumnConfig<object, unknown>["id"];
  hidden?: boolean;
}

export const isColumnVisible = (
  col: ColumnVisibilityTarget,
  columnVisibility: ColumnVisibilityMap | undefined,
): boolean => {
  const colId = String(col.id);
  if (
    columnVisibility !== undefined &&
    Object.prototype.hasOwnProperty.call(columnVisibility, colId)
  ) {
    const override = columnVisibility[colId];
    if (override !== undefined) {
      return override;
    }
  }
  return col.hidden !== true;
};

export const getColumnValue = <T extends object>(
  row: T,
  col: ColumnConfig<T, unknown>,
  accessorFn?: Accessor<T>,
): unknown => {
  if (accessorFn) {
    return accessorFn(row);
  }

  return getValueByPath(row, col.accessorKey ?? String(col.id));
};

export const normalizeForDefaultSort = (value: unknown): unknown => {
  if (value === null || value === undefined) return null;
  if (value instanceof Date) return value.getTime();
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed === "") return null;
    const numeric = Number(trimmed);
    if (!Number.isNaN(numeric) && /^[+-]?(\d+\.?\d*|\.\d+)$/.test(trimmed)) {
      return numeric;
    }
    return trimmed.toLowerCase();
  }
  return value;
};

export const defaultCompare = (a: unknown, b: unknown): number => {
  const normA = normalizeForDefaultSort(a);
  const normB = normalizeForDefaultSort(b);

  if (normA === normB) return 0;
  // Always push null/empty values to the end regardless of asc/desc
  if (normA === null) return 1;
  if (normB === null) return -1;

  if (typeof normA === "number" && typeof normB === "number") {
    return normA - normB;
  }

  return String(normA).localeCompare(String(normB), undefined, {
    numeric: true,
    sensitivity: "base",
  });
};

export const getPipelineColumnValue = <T extends object>(
  row: T,
  column: PipelineColumnMeta,
  accessorFns: Readonly<Record<string, Accessor<T>>> | undefined,
): unknown => {
  const accessorFn = accessorFns?.[column.id];
  if (accessorFn) {
    return accessorFn(row);
  }
  return getValueByPath(row, column.accessorKey ?? column.id);
};

/** Extracts serializable column metadata for the pipeline without non-serializable fields. */
export const buildSerializableColumns = <
  T extends object,
  TMeta = Record<string, unknown>,
>(
  columns: readonly ColumnConfig<T, TMeta>[],
): PipelineColumnMeta[] =>
  columns.map(
    (col: ColumnConfig<T, TMeta>): PipelineColumnMeta => ({
      id: String(col.id),
      label: col.label,
      accessorKey: col.accessorKey,
      hidden: col.hidden === true,
      searchable: col.searchable,
      sortable: col.sortable,
      hasCellComponent: Boolean(col.cellComponent),
    }),
  );

export type SortFnMap<T extends object> = Record<
  string,
  QRL<(a: T, b: T) => number>
>;

export type AccessorFnEntry<T extends object> = {
  id: string;
  accessorFn$: QRL<(row: T) => unknown>;
};

export interface BuiltColumnFunctions<T extends object> {
  sortFnMap: SortFnMap<T>;
  accessorsFnQrls: AccessorFnEntry<T>[];
}

export const buildColumnFunctions = <
  T extends object,
  TMeta = Record<string, unknown>,
>(
  columns: readonly ColumnConfig<T, TMeta>[],
): BuiltColumnFunctions<T> => {
  const sortFnMap: SortFnMap<T> = {};
  const accessorsFnQrls: AccessorFnEntry<T>[] = [];

  for (const column of columns) {
    const id = String(column.id);
    if (column.sortFn$) {
      sortFnMap[id] = column.sortFn$ as QRL<(a: T, b: T) => number>;
    }
    if (column.accessorFn$) {
      accessorsFnQrls.push({
        id,
        accessorFn$: column.accessorFn$ as QRL<(row: T) => unknown>,
      });
    }
  }

  return { sortFnMap, accessorsFnQrls };
};
