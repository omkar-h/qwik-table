import {
  component$,
  isSignal,
  type Component,
  type QRL,
  type Signal,
} from "@builder.io/qwik";
import type { ResolvedAccessorFns, TableCellValue } from "./componentTypes";
import { getColumnValue, getRowKey } from "./helper";
import type { ColumnConfig, TableClassNames } from "./types";
import { TableRow } from "./TableRow";

interface TableBodyProps<
  T extends object = Record<string, unknown>,
  TMeta = Record<string, unknown>,
> {
  rows: T[];
  rowKey: Extract<keyof T, string | number>[];
  rowIndexOffset?: number;
  rowHeight?: number;
  topSpacerHeight?: number;
  bottomSpacerHeight?: number;
  visibleColumns: ColumnConfig<T, TMeta>[];
  loading?: boolean | Signal<boolean>;
  loadingComponent?: Component<object>;
  emptyComponent?: Component<object>;
  classNames?: Pick<
    TableClassNames,
    | "tr"
    | "selectedTr"
    | "disabledTr"
    | "td"
    | "emptyRow"
    | "emptyCell"
    | "loadingRow"
    | "loadingCell"
  >;
  rowSelection?: Signal<Record<string, boolean>>;
  disabledRows?: Record<string, boolean>;
  resolvedAccessorFns: Signal<ResolvedAccessorFns<T> | undefined>;
  toggleRow$: QRL<(rowId: string) => void>;
  meta?: TMeta;
}

export const TableBody = component$(
  <T extends object = Record<string, unknown>, TMeta = Record<string, unknown>>(
    props: TableBodyProps<T, TMeta>,
  ) => {
    const loading = isSignal(props.loading)
      ? props.loading.value
      : Boolean(props.loading);

    if (loading) {
      const LoadingComp = props.loadingComponent;
      return (
        <tr class={props.classNames?.loadingRow}>
          <td
            colSpan={Math.max(1, props.visibleColumns.length)}
            class={props.classNames?.loadingCell}
          >
            {LoadingComp ? <LoadingComp /> : "Loading..."}
          </td>
        </tr>
      );
    }

    if (props.rows.length === 0) {
      const EmptyComp = props.emptyComponent;
      return (
        <tr class={props.classNames?.emptyRow}>
          <td
            colSpan={Math.max(1, props.visibleColumns.length)}
            class={props.classNames?.emptyCell}
          >
            {EmptyComp ? <EmptyComp /> : "No records found."}
          </td>
        </tr>
      );
    }

    const rowSelection = props.rowSelection?.value;
    const colSpan = Math.max(1, props.visibleColumns.length);

    // `props.rows` contains references to the original row objects in rowData.
    return (
      <>
        {props.topSpacerHeight ? (
          <tr
            aria-hidden="true"
            data-virtual-spacer="top"
            style={{ height: `${props.topSpacerHeight}px` }}
          >
            <td
              colSpan={colSpan}
              style={{
                height: `${props.topSpacerHeight}px`,
                padding: "0",
                border: "0",
              }}
            />
          </tr>
        ) : null}
        {props.rows.map((row: T, rowIndex: number) => {
          const rowId = getRowKey(
            row,
            rowIndex + (props.rowIndexOffset ?? 0),
            props.rowKey,
          );
          const defaultCellValues: Record<string, TableCellValue> = {};

          for (let i = 0; i < props.visibleColumns.length; i++) {
            const col = props.visibleColumns[i];
            if (col.cellComponent) continue;
            const colKey = String(col.id);
            defaultCellValues[colKey] = getColumnValue(
              row,
              col,
              props.resolvedAccessorFns.value?.[colKey],
            ) as TableCellValue;
          }

          return (
            <TableRow
              key={rowId}
              row={row}
              rowId={rowId}
              rowHeight={props.rowHeight}
              isRowSelected={Boolean(rowSelection?.[rowId])}
              disabledRows={props.disabledRows}
              visibleColumns={props.visibleColumns}
              classNames={props.classNames}
              defaultCellValues={defaultCellValues}
              toggleRow$={props.toggleRow$}
              meta={props.meta}
            />
          );
        })}
        {props.bottomSpacerHeight ? (
          <tr
            aria-hidden="true"
            data-virtual-spacer="bottom"
            style={{ height: `${props.bottomSpacerHeight}px` }}
          >
            <td
              colSpan={colSpan}
              style={{
                height: `${props.bottomSpacerHeight}px`,
                padding: "0",
                border: "0",
              }}
            />
          </tr>
        ) : null}
      </>
    );
  },
);
