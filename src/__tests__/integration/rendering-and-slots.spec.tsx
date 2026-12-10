import { $, component$, useSignal, useStore } from "@builder.io/qwik";
import { createDOM } from "@builder.io/qwik/testing";
import { beforeAll, describe, expect, it } from "vitest";
import { QwikTable, type TableClassNames } from "../../index";
import {
  columnsWithSlots,
  flushMacrotasks,
  sampleRows,
  ScenarioMode,
} from "../testUtils";
import { CustomEmptyState } from "../testComponents";

describe("QwikTable integration: ColumnConfig rendering, slots, and classNames", () => {
  let dom: Awaited<ReturnType<typeof createDOM>>;
  const inspectedIds: string[] = [];

  beforeAll(async () => {
    dom = await createDOM();

    const Harness = component$(() => {
      const state = useStore<{ mode: ScenarioMode }>({ mode: "default" });
      const columnVisibility = useSignal<Record<string, boolean>>({
        actions: false,
      });
      const rows = state.mode === "empty" ? [] : sampleRows;

      const classNames: TableClassNames | undefined =
        state.mode === "classNames"
          ? {
              container: "qt-container",
              table: "qt-table",
              thead: "qt-thead",
              headerRow: "qt-header-row",
              tbody: "qt-tbody",
              tr: "qt-tr",
              th: "qt-th",
              td: "qt-td",
            }
          : undefined;

      return (
        <div>
          <button
            type="button"
            data-testid="mode-default"
            onClick$={$(() => {
              state.mode = "default";
              columnVisibility.value = { actions: false };
            })}
          >
            Default
          </button>
          <button
            type="button"
            data-testid="mode-classNames"
            onClick$={$(() => {
              state.mode = "classNames";
              columnVisibility.value = { actions: false };
            })}
          >
            ClassNames
          </button>
          <button
            type="button"
            data-testid="mode-empty"
            onClick$={$(() => {
              state.mode = "empty";
              columnVisibility.value = { actions: false };
            })}
          >
            Empty
          </button>
          <button
            type="button"
            data-testid="mode-slots"
            onClick$={$(() => {
              state.mode = "slots";
              columnVisibility.value = { actions: true };
            })}
          >
            Slots
          </button>

          <QwikTable
            rowData={rows}
            columnConfig={columnsWithSlots}
            columnVisibility={columnVisibility}
            rowKey={["id"]}
            classNames={classNames}
            emptyComponent={
              state.mode === "empty" ? CustomEmptyState : undefined
            }
            meta={{
              onInspect$: $((id: string) => {
                inspectedIds.push(id);
              }),
            }}
          />
        </div>
      );
    });

    await dom.render(<Harness />);
    await flushMacrotasks(0);
  });

  it("renders headers, accessorKey values, and client-resolved accessorFn$ values", async () => {
    await dom.userEvent('[data-testid="mode-default"]', "click");
    await flushMacrotasks(0);

    const headers = dom.screen.querySelectorAll("thead th");
    expect(headers.length).toBe(2);
    expect(headers[0]?.textContent).toContain("Name");
    expect(headers[1]?.textContent).toContain("City");

    const rows = dom.screen.querySelectorAll("tbody tr");
    expect(rows.length).toBe(2);
    expect(dom.screen.textContent).toContain("Ada Lovelace");
    expect(dom.screen.textContent).toContain("Grace Hopper");
    expect(dom.screen.textContent).toContain("London");
    expect(dom.screen.textContent).toContain("Arlington");
  });

  it("applies classNames overrides together with per-column headerClass and cellClass", async () => {
    await dom.userEvent('[data-testid="mode-classNames"]', "click");
    await flushMacrotasks(0);

    expect(dom.screen.querySelector(".qt-container")).not.toBeNull();
    expect(dom.screen.querySelector("table")?.className).toContain("qt-table");
    expect(dom.screen.querySelector("thead")?.className).toContain("qt-thead");
    expect(dom.screen.querySelector("thead tr")?.className).toContain(
      "qt-header-row",
    );
    expect(dom.screen.querySelector("tbody")?.className).toContain("qt-tbody");
    expect(dom.screen.querySelector("tbody tr")?.className).toContain("qt-tr");

    const ths = dom.screen.querySelectorAll("thead th");
    expect(ths[0]?.className).toContain("qt-th");
    expect(ths[0]?.className).toContain("col-name-th");
    expect(ths[1]?.className).toContain("qt-th");
    expect(ths[1]?.className).toContain("col-city-th");

    const firstRowTds = dom.screen
      .querySelectorAll("tbody tr")[0]
      ?.querySelectorAll("td");
    expect(firstRowTds?.[0]?.className).toContain("qt-td");
    expect(firstRowTds?.[0]?.className).toContain("col-name-td");
    expect(firstRowTds?.[1]?.className).toContain("qt-td");
    expect(firstRowTds?.[1]?.className).toContain("col-city-td");
  });

  it("renders emptyComponent when rowData is empty", async () => {
    await dom.userEvent('[data-testid="mode-empty"]', "click");
    await flushMacrotasks(0);

    const emptyEl = dom.screen.querySelector('[data-testid="custom-empty"]');
    expect(emptyEl).not.toBeNull();
    expect(emptyEl?.textContent).toContain("No matching records found.");
  });

  it("renders headerComponent, cellComponent, and delegates meta callbacks on click", async () => {
    inspectedIds.length = 0;
    await dom.userEvent('[data-testid="mode-slots"]', "click");
    await flushMacrotasks(0);

    const headerEl = dom.screen.querySelector(
      '[data-testid="custom-role-header"]',
    );
    expect(headerEl).not.toBeNull();
    expect(
      headerEl?.textContent ?? dom.screen.querySelector("thead")?.textContent,
    ).toContain("Header: Actions");

    const inspectBtn = dom.screen.querySelector('[data-testid="inspect-1"]');
    expect(inspectBtn).not.toBeNull();
    await dom.userEvent(inspectBtn!, "click");

    expect(inspectedIds).toEqual(["1"]);
  });
});
