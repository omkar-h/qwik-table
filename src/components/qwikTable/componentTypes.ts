import type { NoSerialize } from "@builder.io/qwik";
import type { Accessor, Comparator } from "./types";

/** Resolved accessor functions stored in a non-serialized Qwik signal. */
export type ResolvedAccessorFns<T extends object> = NoSerialize<
  Record<string, Accessor<T>>
>;

/** Resolved custom comparator stored in a non-serialized Qwik signal. */
export type ResolvedComparator<T extends object> = NoSerialize<Comparator<T>>;

/** Values supported by default table-cell rendering. */
export type TableCellValue = string | number | boolean | null | undefined;

/** Row metadata derived from table signals without modifying the source row. */
export interface RowViewModel<T extends object> {
  row: T;
  rowId: string;
  isDisabled: boolean;
  isSelected: boolean;
}
