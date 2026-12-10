import { $, component$, useSignal } from "@builder.io/qwik";
import { createDOM } from "@builder.io/qwik/testing";
import { beforeAll, describe, expect, it } from "vitest";
import { QwikTable } from "../../index";
import {
  CustomEmptyState,
  SelectionRowCell,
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

const columnsWithRowSelection = sortableAndSelectableColumns.map(
  (column, index) =>
    index === 2 ? { ...column, cellComponent: SelectionRowCell } : column,
);

describe("QwikTable integration: manual modes and composite row keys", () => {
  let dom: Awaited<ReturnType<typeof createDOM>>;
  const sortEvents: Array<{
    columnId: string | null;
    direction: "asc" | "desc" | null;
  }> = [];
  const pageEvents: number[] = [];
  const selectionEvents: string[][] = [];

  beforeAll(async () => {
    dom = await createDOM();

    const Harness = component$(() => {
      const mode = useSignal<"sort" | "pagination" | "selection" | "filter">(
        "sort",
      );
      const pageSize = useSignal(2);
      const currentPage = useSignal(1);
      const rowSelection = useSignal<Record<string, boolean>>({});
      const searchQuery = useSignal("");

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
              rowSelection.value = {};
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
            onSort$={$((sortState) => {
              sortEvents.push(sortState);
            })}
            onPageChange$={$((page) => {
              pageEvents.push(page);
            })}
            onRowSelectionChange$={$((rowIds) => {
              selectionEvents.push(rowIds);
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
    expect(orgARow?.getAttribute("data-selected")).toBe("true");
    expect(orgBRow?.getAttribute("data-selected")).toBeNull();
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
