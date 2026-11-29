import type { PipelineColumnMeta, ResolvedRowValuesMap } from "./pipelineTypes";
import type { ColumnConfig, ColumnVisibilityMap, SortDirection } from "./types";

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

export const getValueByPath = (obj: unknown, path: string): unknown => {
  if (obj == null || typeof obj !== "object") return undefined;

  const record = obj as Record<string, unknown>;
  if (Object.prototype.hasOwnProperty.call(record, path)) {
    return record[path];
  }

  if (!path.includes(".")) {
    return record[path];
  }

  const segments = path.split(".");
  let current: unknown = obj;

  for (let i = 0; i < segments.length; i++) {
    if (current == null || typeof current !== "object") {
      return undefined;
    }
    current = (current as Record<string, unknown>)[segments[i]];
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
): unknown => {
  if (col.accessorFn) {
    return col.accessorFn(row);
  }
  return getValueByPath(row, String(col.id));
};

/** Extracts serializable column metadata for the pipeline without non-serializable fields. */
export const toPipelineColumns = <
  T extends object,
  TMeta = Record<string, unknown>,
>(
  columns: readonly ColumnConfig<T, TMeta>[],
): PipelineColumnMeta[] =>
  columns.map(
    (col: ColumnConfig<T, TMeta>): PipelineColumnMeta => ({
      id: String(col.id),
      label: col.label,
      hidden: col.hidden,
      searchable: col.searchable,
      sortable: col.sortable,
      hasCellComponent: Boolean(col.cellComponent),
    }),
  );

/** Pre-resolves column values per `rowKey` outside `$` boundaries into a plain map. */
export const buildResolvedValuesMap = <
  T extends object,
  TMeta = Record<string, unknown>,
>(
  rows: readonly T[],
  rowKeys: readonly string[],
  columns: readonly ColumnConfig<T, TMeta>[],
): ResolvedRowValuesMap => {
  const map: ResolvedRowValuesMap = {};
  for (let i = 0; i < rows.length; i++) {
    const row: T = rows[i];
    const key: string = rowKeys[i];
    const rowEntry: Record<string, unknown> = {};
    for (let j = 0; j < columns.length; j++) {
      const col: ColumnConfig<T, TMeta> = columns[j];
      rowEntry[String(col.id)] = getColumnValue(row, col);
    }
    map[key] = rowEntry;
  }
  return map;
};
