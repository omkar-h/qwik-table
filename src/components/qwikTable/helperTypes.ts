import type { QRL } from "@builder.io/qwik";
import type { ColumnConfig } from "./types";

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
