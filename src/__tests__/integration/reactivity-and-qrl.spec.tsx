import { $, component$, useSignal, useStore } from "@builder.io/qwik";
import { createDOM } from "@builder.io/qwik/testing";
import { beforeAll, describe, expect, it } from "vitest";
import { QwikTable, type ColumnConfig } from "../../index";
import {
  SelectionBatchHeader,
  SelectionRowCell,
  TestPaginationBar,
} from "../testComponents";
import {
  TestRecorder,
  HarnessStoreState,
  UserRow,
  PaginatedMeta,
  sortableAndSelectableColumns,
  extraRows,
  flushMacrotasks,
} from "../testUtils";

describe("QwikTable integration: searchQuery reactivity, sorting, pagination, and selection", () => {
  let dom: Awaited<ReturnType<typeof createDOM>>;
  const recorder: TestRecorder = {
    selectedIds: [],
    sortEvents: [],
    pageEvents: [],
    selectionEvents: [],
  };

  beforeAll(async () => {
    dom = await createDOM();

    const Harness = component$(() => {
      const store = useStore<HarnessStoreState>({
        search: "",
        pageSize: 0,
        currentPage: 1,
        selectionMode: "multiple",
      });

      const searchQuery = useSignal(store.search);
      const pageSizeSig = useSignal(store.pageSize);
      const currentPageSig = useSignal(store.currentPage);
      const rowSelectionStore = useStore<Record<string, boolean>>({});

      const columnsWithSelection: ColumnConfig<UserRow, PaginatedMeta>[] = [
        {
          id: "select",
          label: "Select",
          headerComponent: SelectionBatchHeader,
          cellComponent: SelectionRowCell,
        },
        ...sortableAndSelectableColumns,
      ];

      return (
        <div>
          <button
            type="button"
            data-testid="set-search-ada"
            onClick$={$(() => {
              searchQuery.value = "Ada";
            })}
          >
            Search Ada
          </button>
          <button
            type="button"
            data-testid="clear-search"
            onClick$={$(() => {
              searchQuery.value = "";
            })}
          >
            Clear Search
          </button>
          <button
            type="button"
            data-testid="enable-paging"
            onClick$={$(() => {
              pageSizeSig.value = 2;
              currentPageSig.value = 1;
            })}
          >
            Page Size 2
          </button>
          <button
            type="button"
            data-testid="disable-paging"
            onClick$={$(() => {
              pageSizeSig.value = 0;
              currentPageSig.value = 1;
            })}
          >
            All Rows
          </button>
          <button
            type="button"
            data-testid="set-single-select"
            onClick$={$(() => {
              store.selectionMode = "single";
              for (const rowId of Object.keys(rowSelectionStore)) {
                delete rowSelectionStore[rowId];
              }
            })}
          >
            Single Select
          </button>
          <button
            type="button"
            data-testid="set-multi-select"
            onClick$={$(() => {
              store.selectionMode = "multiple";
              for (const rowId of Object.keys(rowSelectionStore)) {
                delete rowSelectionStore[rowId];
              }
            })}
          >
            Multi Select
          </button>
          <button
            type="button"
            data-testid="reset-state"
            onClick$={$(() => {
              searchQuery.value = "";
              pageSizeSig.value = 0;
              currentPageSig.value = 1;
              store.selectionMode = "multiple";
              for (const rowId of Object.keys(rowSelectionStore)) {
                delete rowSelectionStore[rowId];
              }
              recorder.selectedIds = [];
              recorder.sortEvents = [];
              recorder.pageEvents = [];
              recorder.selectionEvents = [];
            })}
          >
            Reset
          </button>

          <QwikTable
            rowData={extraRows}
            columnConfig={columnsWithSelection}
            rowKey={["id"]}
            searchQuery={searchQuery}
            pageSize={pageSizeSig}
            currentPage={currentPageSig}
            paginationComponent={TestPaginationBar}
            rowSelection={rowSelectionStore}
            selectionMode={store.selectionMode}
            onSort$={$(({ columnId, direction }) => {
              recorder.sortEvents = [
                ...recorder.sortEvents,
                { columnId, direction },
              ];
            })}
            onPageChange$={$((nextPage: number) => {
              currentPageSig.value = nextPage;
              recorder.pageEvents = [...recorder.pageEvents, nextPage];
            })}
            onRowSelectionChange$={$((ids: string[]) => {
              recorder.selectedIds = ids;
              recorder.selectionEvents = [...recorder.selectionEvents, ids];
            })}
          />
        </div>
      );
    });

    await dom.render(<Harness />);
    await flushMacrotasks();
  });

  it("filters rows reactively when searchQuery signal updates and restores rows when cleared", async () => {
    await dom.userEvent('[data-testid="reset-state"]', "click");
    await flushMacrotasks(0);

    expect(dom.screen.querySelectorAll("tbody tr").length).toBe(4);

    await dom.userEvent('[data-testid="set-search-ada"]', "click");
    await flushMacrotasks(0);

    const filteredRows = dom.screen.querySelectorAll("tbody tr");
    expect(filteredRows.length).toBe(1);
    expect(filteredRows[0]?.textContent).toContain("Ada Lovelace");

    await dom.userEvent('[data-testid="clear-search"]', "click");
    await flushMacrotasks(0);

    expect(dom.screen.querySelectorAll("tbody tr").length).toBe(4);
  });

  it("cycles sort direction (asc -> desc -> null), uses custom sortFn$, and emits onSort$", async () => {
    await dom.userEvent('[data-testid="reset-state"]', "click");
    await flushMacrotasks(0);

    const cityHeader = Array.from(dom.screen.querySelectorAll("thead th")).find(
      (th) => th.textContent?.includes("City"),
    );
    expect(cityHeader).not.toBeUndefined();

    await dom.userEvent(cityHeader!, "click");
    await flushMacrotasks(0);
    expect(cityHeader?.getAttribute("aria-sort")).toBe("ascending");
    expect(cityHeader?.getAttribute("data-sort")).toBe("asc");
    const ascTexts = Array.from(dom.screen.querySelectorAll("tbody tr")).map(
      (tr) => tr.textContent ?? "",
    );
    expect(ascTexts[0]).toContain("Arlington");
    expect(ascTexts[3]).toContain("London");

    await dom.userEvent(cityHeader!, "click");
    await flushMacrotasks(0);
    expect(cityHeader?.getAttribute("aria-sort")).toBe("descending");
    expect(cityHeader?.getAttribute("data-sort")).toBe("desc");
    const descTexts = Array.from(dom.screen.querySelectorAll("tbody tr")).map(
      (tr) => tr.textContent ?? "",
    );
    expect(descTexts[0]).toContain("London");
    expect(descTexts[3]).toContain("Arlington");

    await dom.userEvent(cityHeader!, "click");
    await flushMacrotasks(0);
    expect(cityHeader?.getAttribute("aria-sort")).toBe("none");
    expect(cityHeader?.getAttribute("data-sort")).toBeNull();
    expect(recorder.sortEvents.length).toBe(3);
  });

  it("paginates rows via pageSize/currentPage signals and delegates onPageChange$", async () => {
    await dom.userEvent('[data-testid="reset-state"]', "click");
    await flushMacrotasks(0);

    await dom.userEvent('[data-testid="enable-paging"]', "click");
    await flushMacrotasks(0);

    expect(dom.screen.querySelectorAll("tbody tr").length).toBe(2);
    expect(
      dom.screen.querySelector('[data-testid="pagination-info"]')?.textContent,
    ).toContain("Page 1 of 2");

    await dom.userEvent('[data-testid="page-next"]', "click");
    await flushMacrotasks(0);

    expect(
      dom.screen.querySelector('[data-testid="pagination-info"]')?.textContent,
    ).toContain("Page 2 of 2");
    expect(dom.screen.textContent).toContain("Margaret Hamilton");
    expect(recorder.pageEvents).toContain(2);
  });

  it("supports single and multiple row selection and emits selected row IDs via onRowSelectionChange$", async () => {
    await dom.userEvent('[data-testid="reset-state"]', "click");
    await flushMacrotasks(0);

    await dom.userEvent('[data-testid="select-row-1"]', "click");
    await flushMacrotasks(0);
    await dom.userEvent('[data-testid="select-row-2"]', "click");
    await flushMacrotasks(0);

    expect(recorder.selectedIds).toEqual(["1", "2"]);
    expect(
      dom.screen.querySelector('tbody tr[data-selected="true"]'),
    ).not.toBeNull();

    await dom.userEvent('[data-testid="set-single-select"]', "click");
    await flushMacrotasks(0);
    await dom.userEvent('[data-testid="select-row-3"]', "click");
    await flushMacrotasks(0);

    expect(recorder.selectedIds).toEqual(["3"]);
  });
});
