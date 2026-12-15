import type { NoSerialize } from "@builder.io/qwik";
import type { Accessor, Comparator } from "./types";

/** Client-resolved accessors kept outside Qwik serialization. */
export type ResolvedAccessorFns<T extends object> = NoSerialize<
  Record<string, Accessor<T>>
>;

/** Client-resolved comparator kept outside Qwik serialization. */
export type ResolvedComparator<T extends object> = NoSerialize<Comparator<T>>;

/** Values supported by default cells. */
export type TableCellValue = string | number | boolean | null | undefined;
