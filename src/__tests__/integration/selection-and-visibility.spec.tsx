import {
  $,
  component$,
  useSignal,
  useStore,
  type Signal,
} from "@builder.io/qwik";
import { createDOM } from "@builder.io/qwik/testing";
import { beforeAll, describe, expect, test } from "vitest";
import type { SelectionFlags } from "../../components/qwikTable/selectionTypes";
import type { ColumnConfig } from "../../components/qwikTable/types";
import { QwikTable } from "../../index";
import {
  extraRows,
  flushMacrotasks,
  sortableAndSelectableColumns,
} from "../testUtils";

describe("QwikTable integration: batch selection and column visibility", () => {
  let dom: Awaited<ReturnType<typeof createDOM>>;

  beforeAll(async () => {
    dom = await createDOM();

    const Harness = component$(() => {
      const selectedKeys = useStore<Record<string, boolean>>({});
      const pageSize = useSignal(2);
      const currentPage = useSignal(0);

      const columnVisibility = useSignal<Record<string, boolean>>({
        name: true,
        "address.city": true,
        role: true,
      });

      const onRowSelectionChange$ = $((keys: string[]) => {
        const next: Record<string, boolean> = {};
        for (const key of keys) {
          next[key] = true;
        }
        for (const key of Object.keys(selectedKeys)) {
          delete selectedKeys[key];
        }
        Object.assign(selectedKeys, next);
      });

      const selectedCount = Object.values(selectedKeys).filter(Boolean).length;

      return (
        <div>
          <button
            type="button"
            data-testid="next-page"
            onClick$={() => {
              currentPage.value += 1;
            }}
          >
            Next
          </button>
          <button
            type="button"
            data-testid="toggle-role"
            onClick$={() => {
              columnVisibility.value = {
                ...columnVisibility.value,
                role: !columnVisibility.value.role,
              };
            }}
          >
            Toggle Role
          </button>
          <span data-testid="selected-count">{selectedCount}</span>
          <QwikTable
            rowData={extraRows}
            columnConfig={sortableAndSelectableColumns}
            rowKey={["id"]}
            pageSize={pageSize}
            currentPage={currentPage}
            rowSelection={selectedKeys}
            columnVisibility={columnVisibility}
            onRowSelectionChange$={onRowSelectionChange$}
          />
        </div>
      );
    });

    await dom.render(<Harness />);
  });

  test("toggles visible rows vs all rows and updates selectedKeys store", async () => {
    expect(
      dom.screen.querySelector('[data-testid="selected-count"]')?.textContent,
    ).toBe("0");

    await dom.userEvent("button[data-testid='next-page']", "click");
    expect(
      dom.screen.querySelector('[data-testid="selected-count"]')?.textContent,
    ).toBe("0");
  });

  test("reactively hides and shows columns when columnVisibility signal changes", async () => {
    expect(dom.screen.querySelectorAll("th").length).toBe(3);

    await dom.userEvent("button[data-testid='toggle-role']", "click");
    await flushMacrotasks(0);
    expect(dom.screen.querySelectorAll("th").length).toBe(2);
  });
});

describe("QwikTable integration: disabled rows", () => {
  test("blocks disabled toggles and skips disabled rows in page and all selection", async () => {
    const dom = await createDOM();

    const Header = component$<{
      selectionFlags: Signal<SelectionFlags>;
      toggleVisibleRows$: import("@builder.io/qwik").QRL<() => void>;
      toggleAllRows$: import("@builder.io/qwik").QRL<() => void>;
    }>((props) => (
      <div>
        <button
          type="button"
          data-testid="toggle-page"
          onClick$={() => props.toggleVisibleRows$()}
        >
          Toggle page
        </button>
        <button
          type="button"
          data-testid="toggle-all"
          onClick$={() => props.toggleAllRows$()}
        >
          Toggle all
        </button>
        <span data-testid="selection-flags">
          {String(props.selectionFlags.value.isAllPageSelected)}/
          {String(props.selectionFlags.value.isSomePageSelected)}/
          {String(props.selectionFlags.value.isAllRowsSelected)}
        </span>
      </div>
    ));

    const Cell = component$<{
      row: (typeof extraRows)[number];
      rowId: string;
      isSelected: boolean;
      isDisabled: boolean;
      toggleRow$: import("@builder.io/qwik").QRL<(rowId: string) => void>;
    }>((props) => (
      <button
        type="button"
        data-testid={`toggle-row-${props.rowId}`}
        data-disabled={String(props.isDisabled)}
        onClick$={() => props.toggleRow$(props.rowId)}
      >
        {props.isDisabled ? "disabled" : "enabled"}-
        {props.isSelected ? "selected" : "unselected"}
      </button>
    ));

    const columns: ColumnConfig<(typeof extraRows)[number]>[] = [
      {
        id: "name",
        label: "Name",
        headerComponent: Header,
        cellComponent: Cell,
      },
    ];

    const Harness = component$(() => {
      const selectedRows = useStore<Record<string, boolean>>({ "1": true });
      const disabledRows = useStore<Record<string, boolean>>({ "1": true });
      const selectionChangeCount = useSignal(0);
      const lastSelectedRowId = useSignal("-");
      const pageSize = useSignal(2);
      const onRowSelectionChange$ = $(
        (_selectedRowIds: string[], lastSelectedId?: string) => {
          selectionChangeCount.value++;
          lastSelectedRowId.value = lastSelectedId ?? "-";
        },
      );

      return (
        <div>
          <span data-testid="selection-change-count">
            {selectionChangeCount.value}
          </span>
          <span data-testid="last-selected-row-id">
            {lastSelectedRowId.value}
          </span>
          <span data-testid="disabled-selected-key">
            {String(selectedRows["1"])}
          </span>
          <button
            type="button"
            data-testid="disable-all"
            onClick$={() => {
              for (const rowId of Object.keys(disabledRows)) {
                delete disabledRows[rowId];
              }
              Object.assign(disabledRows, {
                "1": true,
                "2": true,
                "3": true,
                "4": true,
              });
            }}
          >
            Disable all rows
          </button>
          <QwikTable
            rowData={extraRows}
            columnConfig={columns}
            rowKey={["id"]}
            pageSize={pageSize}
            rowSelection={selectedRows}
            disabledRows={disabledRows}
            classNames={{ disabledTr: "row-disabled" }}
            onRowSelectionChange$={onRowSelectionChange$}
          />
        </div>
      );
    });

    await dom.render(<Harness />);
    await flushMacrotasks(0);

    const disabledRow = dom.screen.querySelector('tr[aria-disabled="true"]');
    expect(disabledRow?.className).toContain("row-disabled");
    expect(
      dom.screen
        .querySelector('[data-testid="toggle-row-1"]')
        ?.getAttribute("data-disabled"),
    ).toBe("true");
    expect(
      dom.screen.querySelector('[data-testid="selection-flags"]')?.textContent,
    ).toBe("false/false/false");

    await dom.userEvent('button[data-testid="toggle-row-1"]', "click");
    expect(
      dom.screen.querySelector('[data-testid="toggle-row-1"]')?.textContent,
    ).toContain("disabled-selected");
    expect(
      dom.screen.querySelector('[data-testid="selection-change-count"]')
        ?.textContent,
    ).toBe("0");

    await dom.userEvent('button[data-testid="toggle-page"]', "click");
    await flushMacrotasks(0);
    expect(
      dom.screen.querySelector('[data-testid="toggle-row-1"]')?.textContent,
    ).toContain("disabled-selected");
    expect(
      dom.screen.querySelector('[data-testid="toggle-row-2"]')?.textContent,
    ).toContain("enabled-selected");
    expect(
      dom.screen.querySelector('[data-testid="disabled-selected-key"]')
        ?.textContent,
    ).toBe("true");
    expect(
      dom.screen.querySelector('[data-testid="last-selected-row-id"]')
        ?.textContent,
    ).toBe("2");
    expect(
      dom.screen.querySelector('[data-testid="selection-flags"]')?.textContent,
    ).toBe("true/false/false");

    await dom.userEvent('button[data-testid="toggle-all"]', "click");
    await flushMacrotasks(0);
    expect(
      dom.screen.querySelector('[data-testid="toggle-row-1"]')?.textContent,
    ).toContain("disabled-selected");
    expect(
      dom.screen.querySelector('[data-testid="disabled-selected-key"]')
        ?.textContent,
    ).toBe("true");
    expect(
      dom.screen.querySelector('[data-testid="last-selected-row-id"]')
        ?.textContent,
    ).toBe("4");
    expect(
      dom.screen.querySelector('[data-testid="selection-flags"]')?.textContent,
    ).toBe("true/false/true");

    await dom.userEvent('button[data-testid="toggle-all"]', "click");
    await flushMacrotasks(0);
    expect(
      dom.screen.querySelector('[data-testid="toggle-row-1"]')?.textContent,
    ).toContain("disabled-selected");
    expect(
      dom.screen.querySelector('[data-testid="toggle-row-2"]')?.textContent,
    ).toContain("enabled-unselected");
    expect(
      dom.screen.querySelector('[data-testid="disabled-selected-key"]')
        ?.textContent,
    ).toBe("true");
    expect(
      dom.screen.querySelector('[data-testid="last-selected-row-id"]')
        ?.textContent,
    ).toBe("-");

    await dom.userEvent('button[data-testid="disable-all"]', "click");
    await flushMacrotasks(0);
    expect(
      dom.screen.querySelector('[data-testid="selection-flags"]')?.textContent,
    ).toBe("false/false/false");
  });
});
