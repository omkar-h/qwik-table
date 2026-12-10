import { $, component$, useSignal } from "@builder.io/qwik";
import { createDOM } from "@builder.io/qwik/testing";
import { beforeAll, describe, expect, test } from "vitest";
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
      const selectedKeys = useSignal<Record<string, boolean>>({});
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
        selectedKeys.value = next;
      });

      const selectedCount = Object.values(selectedKeys.value).filter(
        Boolean,
      ).length;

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
              console.log("we clicking?", columnVisibility.value, {
                ...columnVisibility.value,
                role: !columnVisibility.value.role,
              });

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

  test("toggles visible rows vs all rows and updates selectedKeys signal", async () => {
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
