import {
  $,
  component$,
  isSignal,
  noSerialize,
  useComputed$,
  useSignal,
  useStore,
  useTask$,
  useVisibleTask$,
} from "@builder.io/qwik";
import type {
  ResolvedAccessorFns,
  ResolvedComparator,
  TableCellValue,
} from "./componentTypes";
import {
  buildColumnFunctions,
  buildSerializableColumns,
  cx,
  getColumnValue,
  getRowKey,
  toAriaSort,
} from "./helper";
import { computePaginationState, computeProcessedRows } from "./pipeline";
import type { PipelineColumnMeta } from "./pipelineTypes";
import {
  computeSelectionFlags,
  toggleBatchRowSelection,
  toggleSingleRowSelection,
} from "./selection";
import type {
  ColumnConfig,
  QwikTableProps,
  SortDirection,
  SortState,
} from "./types";

export type {
  ResolvedAccessorFns,
  ResolvedComparator,
  TableCellValue,
} from "./componentTypes";

export const QwikTable = component$(
  <T extends object = Record<string, unknown>, TMeta = Record<string, unknown>>(
    props: QwikTableProps<T, TMeta>,
  ) => {
    // 1. Props & local reactive state
    const sortState = useStore<SortState>({ columnId: null, direction: null });
    const sortRunId = useSignal(0);
    const accessorRunId = useSignal(0);
    const activeComparator = useSignal<ResolvedComparator<T>>(undefined);
    const resolvedAccessorFns = useSignal<ResolvedAccessorFns<T>>(undefined);

    const rawRowData = props.rowData;
    const rawSearchQuery = props.searchQuery;
    const rowKeyFields = props.rowKey;

    const columns = props.columnConfig;
    const rawColumnVisibility = props.columnVisibility;
    const EmptyComp = props.emptyComponent;
    const PaginationComp = props.paginationComponent;
    const tableMeta = props.meta;

    const manualSort = Boolean(props.manualSort);
    const rawPageSize = props.pageSize;
    const rawCurrentPage = props.currentPage;
    const rawTotalRows = props.totalRows;
    const manualPagination = Boolean(props.manualPagination);

    const rowSelection = props.rowSelection;
    const selectionMode = props.selectionMode ?? "multiple";

    const onRowSelectionChange$ = props.onRowSelectionChange$;
    const onSort$ = props.onSort$;
    const onPageChange$ = props.onPageChange$;

    const serializableColumns: PipelineColumnMeta[] =
      buildSerializableColumns(columns);
    const { sortFnMap, accessorsFnQrls } = buildColumnFunctions(columns);

    // 2. Client QRL resolution (sort comparator)
    useTask$(async ({ track, cleanup }) => {
      const columnId = track(() => sortState.columnId);
      const direction = track(() => sortState.direction);
      track(() => manualSort);

      const runId = ++sortRunId.value;
      let cancelled = false;
      cleanup(() => {
        cancelled = true;
      });

      // Always clear stale comparator (e.g., from a previous date sort) before resolving
      activeComparator.value = undefined;

      if (manualSort || !columnId || !direction) return;

      const sortFn$ = Object.prototype.hasOwnProperty.call(sortFnMap, columnId)
        ? sortFnMap[columnId]
        : undefined;
      if (!sortFn$) return;

      const comparator = await sortFn$.resolve();
      if (
        !cancelled &&
        runId === sortRunId.value &&
        sortState.columnId === columnId
      ) {
        const dirMultiplier = direction === "asc" ? 1 : -1;
        activeComparator.value = noSerialize((a: T, b: T): number => {
          const raw = comparator(a, b);
          if (!Number.isFinite(raw)) return 0;
          return raw * dirMultiplier;
        });
      }
    });

    const resolveAccessorsOnClient = $(async () => {
      if (accessorsFnQrls.length === 0) {
        resolvedAccessorFns.value = undefined;
        return;
      }

      const current = resolvedAccessorFns.value;
      const hasAll =
        current !== undefined &&
        accessorsFnQrls.every(({ id }) => typeof current[id] === "function");
      if (hasAll) return;

      const runId = ++accessorRunId.value;
      const entries = await Promise.all(
        accessorsFnQrls.map(
          async ({ id, accessorFn$ }) =>
            [id, await accessorFn$.resolve()] as const,
        ),
      );

      if (runId === accessorRunId.value) {
        resolvedAccessorFns.value = noSerialize(Object.fromEntries(entries));
      }
    });

    useTask$(async () => {
      // resolving accessorFns once on Server
      resolveAccessorsOnClient();
    });

    // eslint-disable-next-line qwik/no-use-visible-task
    useVisibleTask$(async () => {
      // re-populating accessorFns on browser once
      // will need to do some weird hack to stop compute from re-running
      // to avoid waste of computation
      await resolveAccessorsOnClient();
    });

    // 3. Derived pipeline data
    const processedRows = useComputed$(() => {
      const currentRows: T[] = isSignal(rawRowData)
        ? rawRowData.value
        : rawRowData;
      void currentRows.length;
      const query = isSignal(rawSearchQuery)
        ? rawSearchQuery.value
        : (rawSearchQuery ?? "");
      void sortState.columnId;
      void sortState.direction;

      return computeProcessedRows<T>({
        rows: currentRows,
        columns: serializableColumns,
        columnVisibility: rawColumnVisibility?.value,
        query,
        sortState: {
          columnId: sortState.columnId,
          direction: sortState.direction,
        },
        manualSort,
        activeComparator: activeComparator.value,
        accessorFns: resolvedAccessorFns.value,
      });
    });

    const paginationState = useComputed$(() => {
      const processed = processedRows.value;
      void processed.length;
      return computePaginationState<T>({
        processedRows: processed,
        columns: serializableColumns,
        columnVisibility: rawColumnVisibility?.value,
        pageSize: rawPageSize ? rawPageSize.value : 0,
        currentPage: rawCurrentPage ? rawCurrentPage.value : 1,
        manualPagination,
        totalRows: isSignal(rawTotalRows) ? rawTotalRows.value : rawTotalRows,
      });
    });

    const selectionMap = rowSelection?.value;
    const accessorFns = resolvedAccessorFns.value;
    const pageRows = paginationState.value.visibleRows;
    const visibleColumnIds = new Set<string>(
      paginationState.value.visibleColumns.map(
        (col: PipelineColumnMeta): string => col.id,
      ),
    );
    const visibleColumns: ColumnConfig<T, TMeta>[] = columns.filter(
      (col: ColumnConfig<T, TMeta>): boolean =>
        visibleColumnIds.has(String(col.id)),
    );
    const selectionFlags = computeSelectionFlags(
      selectionMap,
      pageRows,
      processedRows.value,
      rowKeyFields,
    );

    // 4. Event handlers
    const handleSort = $((columnId: string) => {
      if (sortState.columnId !== columnId) {
        sortState.columnId = columnId;
        sortState.direction = "asc";
      } else if (sortState.direction === "asc") {
        sortState.direction = "desc";
      } else {
        sortState.columnId = null;
        sortState.direction = null;
      }
      onSort$?.({
        columnId: sortState.columnId,
        direction: sortState.direction,
      });
    });

    const handlePageChange = $((nextPage: number) => {
      const safePage = Math.max(1, Math.floor(nextPage));
      if (rawCurrentPage) rawCurrentPage.value = safePage;
      onPageChange$?.(safePage);
    });

    const handlePageSizeChange = $((nextSize: number) => {
      const safeSize = Math.max(1, Math.floor(nextSize));
      if (rawPageSize) rawPageSize.value = safeSize;
      if (rawCurrentPage) rawCurrentPage.value = 1;
      onPageChange$?.(1);
    });

    const handleToggleRow = $((targetRowId: string) => {
      if (!rowSelection) return;
      const ids = toggleSingleRowSelection(
        rowSelection,
        targetRowId,
        selectionMode,
      );
      onRowSelectionChange$?.(ids, targetRowId);
    });

    const toggleVisibleRows$ = $(() => {
      if (!rowSelection || selectionMode === "single") return;
      const pageRows = paginationState.value.visibleRows;
      const ids = toggleBatchRowSelection(rowSelection, pageRows, rowKeyFields);
      const lastRow = pageRows[pageRows.length - 1];
      const lastSelectedRowId = lastRow
        ? getRowKey(lastRow, pageRows.length - 1, rowKeyFields)
        : undefined;
      onRowSelectionChange$?.(ids, lastSelectedRowId);
    });

    const toggleAllRows$ = $(() => {
      if (!rowSelection || selectionMode === "single") return;
      const rows = processedRows.value;
      const ids = toggleBatchRowSelection(rowSelection, rows, rowKeyFields);
      const lastRow = rows[rows.length - 1];
      const lastSelectedRowId = lastRow
        ? getRowKey(lastRow, rows.length - 1, rowKeyFields)
        : undefined;
      onRowSelectionChange$?.(ids, lastSelectedRowId);
    });

    // 5. Render
    return (
      <>
        <div class={props.classNames?.container}>
          <table class={props.classNames?.table}>
            <thead class={props.classNames?.thead}>
              <tr class={props.classNames?.headerRow}>
                {visibleColumns.map((col: ColumnConfig<T, TMeta>) => {
                  const targetId = String(col.id);
                  const currentDirection: SortDirection =
                    sortState.columnId === targetId
                      ? sortState.direction
                      : null;
                  const HeaderComp = col.headerComponent;

                  return (
                    <th
                      key={targetId}
                      onClick$={
                        col.sortable ? $(() => handleSort(targetId)) : undefined
                      }
                      onKeyDown$={
                        col.sortable
                          ? $((event: KeyboardEvent) => {
                              if (event.key === "Enter" || event.key === " ") {
                                handleSort(targetId);
                              }
                            })
                          : undefined
                      }
                      tabIndex={col.sortable ? 0 : undefined}
                      aria-sort={toAriaSort(col.sortable, currentDirection)}
                      class={cx(props.classNames?.th, col.headerClass)}
                      data-sortable={col.sortable ? "true" : undefined}
                      data-sort={currentDirection ?? undefined}
                    >
                      {HeaderComp ? (
                        <HeaderComp
                          column={col}
                          sortDirection={currentDirection}
                          {...selectionFlags}
                          toggleVisibleRows$={toggleVisibleRows$}
                          toggleAllRows$={toggleAllRows$}
                          meta={tableMeta}
                        />
                      ) : (
                        col.label
                      )}
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody class={props.classNames?.tbody}>
              {pageRows.length === 0 ? (
                <tr class={props.classNames?.emptyRow}>
                  <td
                    colSpan={Math.max(1, visibleColumns.length)}
                    class={props.classNames?.emptyCell}
                  >
                    {EmptyComp ? <EmptyComp /> : "No records found."}
                  </td>
                </tr>
              ) : (
                pageRows.map((row: T, rowIndex: number) => {
                  const rowId = getRowKey(row, rowIndex, rowKeyFields);
                  const isSelected = Boolean(selectionMap?.[rowId]);

                  return (
                    <tr
                      key={rowId}
                      data-selected={isSelected ? "true" : undefined}
                      class={cx(
                        props.classNames?.tr,
                        isSelected ? props.classNames?.selectedTr : undefined,
                      )}
                    >
                      {visibleColumns.map((col: ColumnConfig<T, TMeta>) => {
                        const colKey = String(col.id);
                        const CellComp = col.cellComponent;
                        const cellValue = CellComp
                          ? undefined
                          : getColumnValue(row, col, accessorFns?.[colKey]);

                        return (
                          <td
                            key={colKey}
                            class={cx(props.classNames?.td, col.cellClass)}
                          >
                            {CellComp ? (
                              <CellComp
                                row={row}
                                column={col}
                                rowId={rowId}
                                isSelected={isSelected}
                                toggleRow$={handleToggleRow}
                                meta={tableMeta}
                              />
                            ) : (
                              (cellValue as TableCellValue)
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {paginationState.value.pagination && PaginationComp && (
          <PaginationComp
            {...paginationState.value.pagination}
            onPageChange$={handlePageChange}
            onPageSizeChange$={handlePageSizeChange}
            meta={tableMeta}
          />
        )}
      </>
    );
  },
);
