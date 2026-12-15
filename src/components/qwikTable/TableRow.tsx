import { component$, type QRL } from "@builder.io/qwik";
import type { TableCellValue } from "./componentTypes";
import { cx } from "./helper";
import type { ColumnConfig, TableClassNames } from "./types";

export interface TableRowProps<
  T extends object = Record<string, unknown>,
  TMeta = Record<string, unknown>,
> {
  row: T;
  rowId: string;
  rowHeight?: number;
  isRowSelected: boolean;
  disabledRows?: Record<string, boolean>;
  visibleColumns: ColumnConfig<T, TMeta>[];
  classNames?: Pick<TableClassNames, "tr" | "selectedTr" | "disabledTr" | "td">;
  defaultCellValues: Record<string, TableCellValue>;
  toggleRow$: QRL<(rowId: string) => void>;
  meta?: TMeta;
}

export const TableRow = component$(
  <T extends object = Record<string, unknown>, TMeta = Record<string, unknown>>(
    props: TableRowProps<T, TMeta>,
  ) => {
    const {
      row,
      rowId,
      isRowSelected,
      disabledRows,
      visibleColumns,
      classNames,
      defaultCellValues,
      toggleRow$,
      meta,
    } = props;

    const isRowDisabled = Boolean(disabledRows?.[rowId]);

    return (
      <tr
        style={
          props.rowHeight === undefined
            ? undefined
            : { height: `${props.rowHeight}px` }
        }
        data-selected={isRowSelected ? "true" : undefined}
        aria-disabled={isRowDisabled ? "true" : undefined}
        class={cx(
          classNames?.tr,
          isRowSelected ? classNames?.selectedTr : undefined,
          isRowDisabled ? classNames?.disabledTr : undefined,
        )}
      >
        {visibleColumns.map((col: ColumnConfig<T, TMeta>) => {
          const colKey = String(col.id);
          const CellComp = col.cellComponent;

          return (
            <td key={colKey} class={cx(classNames?.td, col.cellClass)}>
              {CellComp ? (
                <CellComp
                  row={row}
                  column={col}
                  rowId={rowId}
                  isSelected={isRowSelected}
                  isDisabled={isRowDisabled}
                  toggleRow$={toggleRow$}
                  meta={meta}
                />
              ) : (
                defaultCellValues[colKey]
              )}
            </td>
          );
        })}
      </tr>
    );
  },
);
