import { $, component$, useSignal, useStore, type QRL } from "@builder.io/qwik";
import { createDOM } from "@builder.io/qwik/testing";
import { beforeAll, describe, expect, it } from "vitest";
import { QwikTable } from "../../index";
import {
  CustomEmptyState,
  SelectionBatchHeader,
  TestPaginationBar,
} from "../testComponents";
import {
  extraRows,
  flushMacrotasks,
  sortableAndSelectableColumns,
} from "../testUtils";

const compositeRows = extraRows.slice(0, 2).map((row, index) => ({
  ...row,
  id: "shared-user",
  role: index === 0 ? "org-a" : "org-b",
}));

type RangeSelectionMeta = {
  page: number;
  pageSize: number;
  totalPages: number;
  totalRows: number;
  onShiftSelect$?: QRL<
    (rowId: string, toggleRow$: QRL<(rowId: string) => void>) => Promise<void>
  >;
};

const ShiftSelectionCell = component$<{
  row: (typeof extraRows)[number];
  rowId: string;
  isSelected: boolean;
  toggleRow$: QRL<(rowId: string) => void>;
  meta?: RangeSelectionMeta;
}>(({ rowId, isSelected, toggleRow$, meta }) => (
  <button
    type="button"
    data-testid={`select-row-${rowId}`}
    aria-pressed={isSelected}
    onClick$={async (event) => {
      if (event.shiftKey && meta?.onShiftSelect$) {
        await meta.onShiftSelect$(rowId, toggleRow$);
      } else {
        await toggleRow$(rowId);
      }
    }}
  >
    {isSelected ? "Selected" : "Select"} {rowId}
  </button>
));

const columnsWithRowSelection = sortableAndSelectableColumns.map(
  (column, index) => {
    if (index === 0) {
      return { ...column, headerComponent: SelectionBatchHeader };
    }
    return index === 2
      ? { ...column, cellComponent: ShiftSelectionCell }
      : column;
  },
);

describe("QwikTable integration: manual modes and composite row keys", () => {
  let dom: Awaited<ReturnType<typeof createDOM>>;
  const sortEvents: Array<{
    columnId: string | null;
    direction: "asc" | "desc" | null;
  }> = [];
  const pageEvents: number[] = [];
  const selectionEvents: string[][] = [];
  const selectionAnchors: Array<string | undefined> = [];

  beforeAll(async () => {
    dom = await createDOM();

    const Harness = component$(() => {
      const mode = useSignal<"sort" | "pagination" | "selection" | "filter">(
        "sort",
      );
      const pageSize = useSignal(2);
      const currentPage = useSignal(1);
      const rowSelection = useStore<Record<string, boolean>>({});
      const searchQuery = useSignal("");
      const lastSelectedRowIdSignal = useSignal<string>();
      const onShiftSelect$ = $(
        async (rowId: string, toggleRow$: QRL<(rowId: string) => void>) => {
          const targetIndex = compositeRows.findIndex(
            (row) => `${row.role}-${row.id}` === rowId,
          );
          const anchorIndex = compositeRows.findIndex(
            (row) => `${row.role}-${row.id}` === lastSelectedRowIdSignal.value,
          );

          if (targetIndex < 0 || anchorIndex < 0) {
            await toggleRow$(rowId);
            return;
          }

          const start = Math.min(anchorIndex, targetIndex);
          const end = Math.max(anchorIndex, targetIndex);
          for (let index = start; index <= end; index++) {
            const row = compositeRows[index];
            const rangeRowId = `${row.role}-${row.id}`;
            if (!rowSelection[rangeRowId]) {
              await toggleRow$(rangeRowId);
            }
          }
        },
      );
      const tableMeta = {
        page: currentPage.value,
        pageSize: pageSize.value,
        totalPages: 1,
        totalRows: compositeRows.length,
        onShiftSelect$,
      };

      return (
        <div>
          <button
            type="button"
            data-testid="mode-sort"
            onClick$={() => {
              mode.value = "sort";
              pageSize.value = 0;
              currentPage.value = 1;
            }}
          >
            Manual sort
          </button>
          <button
            type="button"
            data-testid="mode-pagination"
            onClick$={() => {
              mode.value = "pagination";
              pageSize.value = 2;
              currentPage.value = 1;
            }}
          >
            Manual pagination
          </button>
          <button
            type="button"
            data-testid="set-page-three"
            onClick$={() => {
              currentPage.value = 3;
            }}
          >
            Set page 3
          </button>
          <button
            type="button"
            data-testid="mode-selection"
            onClick$={() => {
              mode.value = "selection";
              pageSize.value = 0;
              for (const rowId of Object.keys(rowSelection)) {
                delete rowSelection[rowId];
              }
              lastSelectedRowIdSignal.value = undefined;
            }}
          >
            Composite selection
          </button>
          <button
            type="button"
            data-testid="mode-filter"
            onClick$={() => {
              mode.value = "filter";
              pageSize.value = 0;
              searchQuery.value = "";
            }}
          >
            Empty filter
          </button>
          <button
            type="button"
            data-testid="set-non-matching-query"
            onClick$={() => {
              searchQuery.value = "no matching result";
            }}
          >
            Filter
          </button>
          <button
            type="button"
            data-testid="clear-query"
            onClick$={() => {
              searchQuery.value = "";
            }}
          >
            Clear
          </button>
          <QwikTable
            rowData={mode.value === "selection" ? compositeRows : extraRows}
            columnConfig={columnsWithRowSelection}
            rowKey={["role", "id"]}
            pageSize={pageSize}
            currentPage={currentPage}
            manualSort
            manualPagination
            totalRows={8}
            paginationComponent={TestPaginationBar}
            searchQuery={searchQuery}
            rowSelection={rowSelection}
            emptyComponent={CustomEmptyState}
            meta={tableMeta}
            onSort$={$((sortState) => {
              sortEvents.push(sortState);
            })}
            onPageChange$={$((page) => {
              pageEvents.push(page);
            })}
            onRowSelectionChange$={$((rowIds, lastSelectedRowId) => {
              selectionEvents.push(rowIds);
              selectionAnchors.push(lastSelectedRowId);
              lastSelectedRowIdSignal.value = lastSelectedRowId;
            })}
          />
        </div>
      );
    });

    await dom.render(<Harness />);
    await flushMacrotasks(0);
  });

  it("emits manual sort state without reordering rendered rows", async () => {
    sortEvents.length = 0;
    await dom.userEvent('[data-testid="mode-sort"]', "click");
    await flushMacrotasks(0);

    const nameHeader = dom.screen.querySelector(
      'thead th[data-sortable="true"]',
    );
    expect(nameHeader).not.toBeNull();
    await dom.userEvent(nameHeader!, "click");
    await flushMacrotasks(0);

    expect(sortEvents).toEqual([{ columnId: "name", direction: "asc" }]);
    expect(
      Array.from(dom.screen.querySelectorAll("tbody tr")).map(
        (row) => row.querySelector("td")?.textContent,
      ),
    ).toEqual(extraRows.map((row) => row.name));
  });

  it("emits page requests without slicing rows in manual pagination mode", async () => {
    pageEvents.length = 0;
    await dom.userEvent('[data-testid="mode-pagination"]', "click");
    await flushMacrotasks(0);

    expect(dom.screen.querySelectorAll("tbody tr").length).toBe(4);
    expect(
      dom.screen.querySelector('[data-testid="pagination-info"]')?.textContent,
    ).toContain("Page 1 of 4");

    await dom.userEvent('[data-testid="set-page-three"]', "click");
    await flushMacrotasks(0);
    expect(
      dom.screen.querySelector('[data-testid="pagination-info"]')?.textContent,
    ).toContain("Page 3 of 4");
    expect(dom.screen.querySelectorAll("tbody tr").length).toBe(4);

    await dom.userEvent('[data-testid="page-next"]', "click");
    await flushMacrotasks(0);
    expect(pageEvents).toEqual([4]);
    expect(
      dom.screen.querySelector('[data-testid="pagination-info"]')?.textContent,
    ).toContain("Page 4 of 4");
    expect(dom.screen.querySelectorAll("tbody tr").length).toBe(4);
  });

  it("selects only the row with the matching composite row key", async () => {
    selectionEvents.length = 0;
    selectionAnchors.length = 0;
    await dom.userEvent('[data-testid="mode-selection"]', "click");
    await flushMacrotasks(0);

    await dom.userEvent(
      '[data-testid="select-row-org-a-shared-user"]',
      "click",
    );
    await flushMacrotasks(0);

    const orgARow = dom.screen
      .querySelector('[data-testid="select-row-org-a-shared-user"]')
      ?.closest("tr");
    const orgBRow = dom.screen
      .querySelector('[data-testid="select-row-org-b-shared-user"]')
      ?.closest("tr");

    expect(selectionEvents).toEqual([["org-a-shared-user"]]);
    expect(selectionAnchors).toEqual(["org-a-shared-user"]);
    expect(orgARow?.getAttribute("data-selected")).toBe("true");
    expect(orgBRow?.getAttribute("data-selected")).toBeNull();

    await dom.userEvent('[data-testid="toggle-all-selection"]', "click");
    await flushMacrotasks(0);
    expect(selectionEvents[1]).toEqual([
      "org-a-shared-user",
      "org-b-shared-user",
    ]);
    expect(selectionAnchors[1]).toBe("org-b-shared-user");
  });

  it("shift-clicks to select the rows between the anchor and clicked row", async () => {
    selectionEvents.length = 0;
    selectionAnchors.length = 0;
    await dom.userEvent('[data-testid="mode-selection"]', "click");
    await flushMacrotasks(0);

    await dom.userEvent(
      '[data-testid="select-row-org-a-shared-user"]',
      "click",
    );
    await flushMacrotasks(0);
    await dom.userEvent(
      '[data-testid="select-row-org-b-shared-user"]',
      "click",
      { shiftKey: true },
    );
    await flushMacrotasks(0);

    expect(selectionEvents).toEqual([
      ["org-a-shared-user"],
      ["org-a-shared-user", "org-b-shared-user"],
    ]);
    expect(selectionAnchors).toEqual([
      "org-a-shared-user",
      "org-b-shared-user",
    ]);
    expect(
      dom.screen
        .querySelector('[data-testid="select-row-org-a-shared-user"]')
        ?.closest("tr")
        ?.getAttribute("data-selected"),
    ).toBe("true");
    expect(
      dom.screen
        .querySelector('[data-testid="select-row-org-b-shared-user"]')
        ?.closest("tr")
        ?.getAttribute("data-selected"),
    ).toBe("true");
  });

  it("renders the empty state for a non-matching filter and restores rows", async () => {
    await dom.userEvent('[data-testid="mode-filter"]', "click");
    await flushMacrotasks(0);
    expect(dom.screen.querySelectorAll("tbody tr").length).toBe(4);

    await dom.userEvent('[data-testid="set-non-matching-query"]', "click");
    await flushMacrotasks(0);
    expect(dom.screen.querySelectorAll("tbody tr").length).toBe(1);
    expect(
      dom.screen.querySelector('[data-testid="custom-empty"]')?.textContent,
    ).toContain("No matching records found.");

    await dom.userEvent('[data-testid="clear-query"]', "click");
    await flushMacrotasks(0);
    expect(dom.screen.querySelectorAll("tbody tr").length).toBe(4);
    expect(
      dom.screen.querySelector('[data-testid="custom-empty"]'),
    ).toBeUndefined();
  });
});
