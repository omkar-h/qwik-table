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
import {
  buildColumnFunctions,
  buildSerializableColumns,
  cx,
  toAriaSort,
} from "./helper";
import { computePaginationState, computeProcessedRows } from "./pipeline";
import {
  applyBatchRowSelection,
  computeSelectionFlags,
  toggleSingleRowSelection,
} from "./selection";
import { TableBody } from "./TableBody";
import type {
  ColumnConfig,
  PipelineColumnMeta,
  QwikTableProps,
  ResolvedAccessorFns,
  ResolvedComparator,
  SortDirection,
  SortState,
} from "./types";
import { calculateVirtualWindow } from "./virtualization";

export type {
  ResolvedAccessorFns,
  ResolvedComparator,
  TableCellValue,
} from "./types";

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
    const PaginationComp = props.paginationComponent;
    const tableMeta = props.meta;

    const manualSort = Boolean(props.manualSort);
    const rawPageSize = props.pageSize;
    const rawCurrentPage = props.currentPage;
    const rawTotalRows = props.totalRows;
    const virtualizationOptions = props.virtualization;
    const manualPagination = Boolean(props.manualPagination);
    const scrollTop = useSignal(0);
    const configuredContainerHeight =
      virtualizationOptions?.containerHeight ?? 0;
    const virtualViewportHeight = useSignal(configuredContainerHeight);
    const scrollContainerRef = useSignal<HTMLDivElement>();
    const previousVisibleRowCount = useSignal<number | undefined>(undefined);

    const rowSelection = props.rowSelection;
    const disabledRows = props.disabledRows;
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

      // Clear any comparator left by the previous sort.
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
      const query = isSignal(rawSearchQuery)
        ? rawSearchQuery.value
        : (rawSearchQuery ?? "");

      return computeProcessedRows<T>({
        rows: rawRowData,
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

    const pageRows = paginationState.value.visibleRows;
    const virtualizationEnabled = virtualizationOptions?.enabled === true;
    useTask$(({ track }) => {
      const visibleRowCount = track(
        () => paginationState.value.visibleRows.length,
      );
      const virtualizationEnabled = track(() => virtualizationOptions?.enabled);
      const previousRowCount = previousVisibleRowCount.value;
      const hasVisibleRowsDecreased =
        previousRowCount !== undefined && visibleRowCount < previousRowCount;

      const resetVirtualScroll =
        Boolean(virtualizationEnabled) && hasVisibleRowsDecreased;

      if (resetVirtualScroll) {
        scrollTop.value = 0;
        const scrollContainer = scrollContainerRef.value;
        let calculatedVirtualViewportHeight = configuredContainerHeight;

        if (scrollContainer) {
          scrollContainer.scrollTop = 0;
          const headerHeight =
            scrollContainer.querySelector("thead")?.offsetHeight ?? 0;
          calculatedVirtualViewportHeight = Math.max(
            0,
            configuredContainerHeight - headerHeight,
          );
        }

        virtualViewportHeight.value = calculatedVirtualViewportHeight;
      }

      previousVisibleRowCount.value = visibleRowCount;
    });

    const virtualWindow = useComputed$(() => {
      const rows = paginationState.value.visibleRows;
      if (!virtualizationOptions?.enabled) {
        return {
          startIndex: 0,
          endIndex: rows.length,
          topSpacerHeight: 0,
          bottomSpacerHeight: 0,
        };
      }

      return calculateVirtualWindow({
        totalRows: rows.length,
        scrollTop: scrollTop.value,
        containerHeight: virtualViewportHeight.value,
        rowHeight: virtualizationOptions.rowHeight,
        overscan: virtualizationOptions.overscan,
      });
    });

    const renderedRows = virtualizationEnabled
      ? pageRows.slice(
          virtualWindow.value.startIndex,
          virtualWindow.value.endIndex,
        )
      : pageRows;
    const visibleColumnIds = new Set<string>(
      paginationState.value.visibleColumns.map(
        (col: PipelineColumnMeta): string => col.id,
      ),
    );
    const visibleColumns: ColumnConfig<T, TMeta>[] = columns.filter(
      (col: ColumnConfig<T, TMeta>): boolean =>
        visibleColumnIds.has(String(col.id)),
    );

    const selectionFlags = useComputed$(() => {
      return computeSelectionFlags(
        rowSelection?.value,
        paginationState.value.visibleRows,
        processedRows.value,
        rowKeyFields,
        disabledRows,
      );
    });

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

    const handleVirtualScroll = $((_event: Event, element: HTMLDivElement) => {
      const currentScrollTop = element.scrollTop;
      const headerHeight = element.querySelector("thead")?.offsetHeight ?? 0;
      scrollTop.value = Math.max(0, currentScrollTop - headerHeight);
      virtualViewportHeight.value = Math.max(
        0,
        configuredContainerHeight -
          Math.max(0, headerHeight - currentScrollTop),
      );
    });

    const handleToggleRow = $((targetRowId: string) => {
      if (!rowSelection) return;
      if (disabledRows?.[targetRowId]) return;
      const nextSelection = { ...rowSelection.value };
      const ids = toggleSingleRowSelection(
        nextSelection,
        targetRowId,
        selectionMode,
        disabledRows,
      );
      rowSelection.value = nextSelection;
      onRowSelectionChange$?.(ids, targetRowId);
    });

    const toggleVisibleRows$ = $(() => {
      if (!rowSelection) return;
      const nextSelection = { ...rowSelection.value };
      const result = applyBatchRowSelection(
        nextSelection,
        paginationState.value.visibleRows,
        rowKeyFields,
        selectionMode,
        disabledRows,
      );
      if (!result) return;
      rowSelection.value = nextSelection;
      onRowSelectionChange$?.(result.ids, result.lastSelectedRowId);
    });

    const toggleAllRows$ = $(() => {
      if (!rowSelection) return;
      const nextSelection = { ...rowSelection.value };
      const result = applyBatchRowSelection(
        nextSelection,
        processedRows.value,
        rowKeyFields,
        selectionMode,
        disabledRows,
      );
      if (!result) return;
      rowSelection.value = nextSelection;
      onRowSelectionChange$?.(result.ids, result.lastSelectedRowId);
    });

    // 5. Render
    return (
      <>
        <div
          ref={scrollContainerRef}
          class={props.classNames?.container}
          style={
            virtualizationOptions?.enabled
              ? {
                  height: `${virtualizationOptions.containerHeight}px`,
                  overflowY: "auto",
                }
              : undefined
          }
          onScroll$={virtualizationEnabled ? handleVirtualScroll : undefined}
        >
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
                          selectionFlags={selectionFlags}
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
              <TableBody
                rows={renderedRows}
                rowKey={rowKeyFields}
                rowIndexOffset={
                  virtualizationEnabled ? virtualWindow.value.startIndex : 0
                }
                rowHeight={
                  virtualizationEnabled
                    ? virtualizationOptions.rowHeight
                    : undefined
                }
                topSpacerHeight={
                  virtualizationEnabled
                    ? virtualWindow.value.topSpacerHeight
                    : 0
                }
                bottomSpacerHeight={
                  virtualizationEnabled
                    ? virtualWindow.value.bottomSpacerHeight
                    : 0
                }
                visibleColumns={visibleColumns}
                loading={props.loading}
                loadingComponent={props.loadingComponent}
                emptyComponent={props.emptyComponent}
                classNames={props.classNames}
                rowSelection={rowSelection}
                disabledRows={disabledRows}
                resolvedAccessorFns={resolvedAccessorFns}
                toggleRow$={handleToggleRow}
                meta={tableMeta}
              />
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
