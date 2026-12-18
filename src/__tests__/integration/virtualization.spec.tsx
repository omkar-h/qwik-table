import { $, component$, useSignal, useStore } from "@builder.io/qwik";
import { createDOM } from "@builder.io/qwik/testing";
import { describe, expect, it } from "vitest";
import { QwikTable } from "../../index";
import { flushMacrotasks } from "../testUtils";

const rows = Array.from({ length: 100 }, (_, index) => ({
  id: String(index),
  name: index % 2 === 0 ? `keep-${index}` : `drop-${index}`,
}));

const columns = [{ id: "name", label: "Name", searchable: true }];

describe("QwikTable integration: row virtualization", () => {
  it("renders a filtered window in its scroll container with matching spacers", async () => {
    const Harness = component$(() => (
      <QwikTable
        rowData={rows}
        columnConfig={columns}
        rowKey={["id"]}
        searchQuery="keep"
        virtualization={{
          enabled: true,
          rowHeight: 20,
          overscan: 1,
          containerHeight: 100,
        }}
        classNames={{ container: "virtual-scroll" }}
      />
    ));

    const dom = await createDOM();
    await dom.render(<Harness />);
    await flushMacrotasks(0);

    const scrollContainer = dom.screen.querySelector(
      ".virtual-scroll",
    ) as HTMLDivElement;
    expect(scrollContainer.style.height).toBe("100px");
    expect(scrollContainer.style.overflowY).toBe("auto");
    expect(
      dom.screen.querySelectorAll("tbody tr:not([data-virtual-spacer])"),
    ).toHaveLength(6);

    const header = dom.screen.querySelector("thead") as HTMLTableSectionElement;
    Object.defineProperty(header, "offsetHeight", { value: 40 });
    scrollContainer.scrollTop = 240;
    await dom.userEvent(scrollContainer, "scroll");
    await flushMacrotasks(0);

    const topSpacer = dom.screen.querySelector<HTMLTableRowElement>(
      'tbody tr[data-virtual-spacer="top"]',
    );
    const bottomSpacer = dom.screen.querySelector<HTMLTableRowElement>(
      'tbody tr[data-virtual-spacer="bottom"]',
    );
    const renderedRows = dom.screen.querySelectorAll<HTMLTableRowElement>(
      "tbody tr:not([data-virtual-spacer])",
    );

    expect(topSpacer?.style.height).toBe("180px");
    expect(bottomSpacer?.style.height).toBe("680px");
    expect(renderedRows).toHaveLength(7);
    expect(renderedRows[0]?.textContent).toBe("keep-18");
    expect(renderedRows[6]?.textContent).toBe("keep-30");
    expect(renderedRows[0]?.style.height).toBe("20px");
    expect(180 + renderedRows.length * 20 + 680).toBe(1000);
  });

  it("resets the scroll position when filtered results shrink or become empty", async () => {
    const Harness = component$(() => {
      const query = useSignal("keep");

      return (
        <>
          <button
            data-testid="filter-one"
            onClick$={$(() => {
              query.value = "keep-18";
            })}
          >
            Filter one row
          </button>
          <button
            data-testid="filter-empty"
            onClick$={$(() => {
              query.value = "no-match";
            })}
          >
            Filter no rows
          </button>
          <button
            data-testid="filter-all"
            onClick$={$(() => {
              query.value = "keep";
            })}
          >
            Restore rows
          </button>
          <QwikTable
            rowData={rows}
            columnConfig={columns}
            rowKey={["id"]}
            searchQuery={query}
            virtualization={{
              enabled: true,
              rowHeight: 20,
              overscan: 1,
              containerHeight: 100,
            }}
            classNames={{ container: "virtual-scroll" }}
          />
        </>
      );
    });

    const dom = await createDOM();
    await dom.render(<Harness />);
    await flushMacrotasks(0);

    const scrollContainer = dom.screen.querySelector(
      ".virtual-scroll",
    ) as HTMLDivElement;
    const header = dom.screen.querySelector("thead") as HTMLTableSectionElement;
    Object.defineProperty(header, "offsetHeight", { value: 40 });

    scrollContainer.scrollTop = 240;
    await dom.userEvent(scrollContainer, "scroll");
    await flushMacrotasks(0);
    expect(
      dom.screen.querySelector('tbody tr[data-virtual-spacer="top"]'),
    ).not.toBeNull();

    await dom.userEvent('[data-testid="filter-one"]', "click");
    await flushMacrotasks(0);
    expect(scrollContainer.scrollTop).toBe(0);
    expect(
      dom.screen.querySelectorAll("tbody tr:not([data-virtual-spacer])"),
    ).toHaveLength(1);
    expect(dom.screen.querySelector("tbody")?.textContent).toContain("keep-18");
    expect(
      dom.screen.querySelectorAll("tbody tr[data-virtual-spacer]"),
    ).toHaveLength(0);

    await dom.userEvent('[data-testid="filter-empty"]', "click");
    await flushMacrotasks(0);
    expect(scrollContainer.scrollTop).toBe(0);
    expect(dom.screen.querySelector("tbody")?.textContent).toContain(
      "No records found.",
    );
    expect(
      dom.screen.querySelectorAll("tbody tr[data-virtual-spacer]"),
    ).toHaveLength(0);

    await dom.userEvent('[data-testid="filter-all"]', "click");
    await flushMacrotasks(0);
    const renderedRows = dom.screen.querySelectorAll(
      "tbody tr:not([data-virtual-spacer])",
    );
    expect(scrollContainer.scrollTop).toBe(0);
    expect(renderedRows).toHaveLength(4);
    expect(renderedRows[0]?.textContent).toBe("keep-0");
    expect(
      dom.screen.querySelector('tbody tr[data-virtual-spacer="bottom"]'),
    ).not.toBeNull();
  });

  it("preserves signal selection and store-backed disabled state across windows", async () => {
    const Harness = component$(() => {
      const rowSelection = useSignal<Record<string, boolean>>({
        "18": true,
        "20": true,
      });
      const disabledRows = useStore<Record<string, boolean>>({ "18": true });

      return (
        <>
          <button
            data-testid="select-30"
            onClick$={$(() => {
              rowSelection.value = {
                ...rowSelection.value,
                "30": true,
              };
            })}
          >
            Select row 30
          </button>
          <button
            data-testid="disable-30"
            onClick$={$(() => {
              disabledRows["30"] = true;
            })}
          >
            Disable row 30
          </button>
          <QwikTable
            rowData={rows}
            columnConfig={columns}
            rowKey={["id"]}
            searchQuery="keep"
            rowSelection={rowSelection}
            disabledRows={disabledRows}
            virtualization={{
              enabled: true,
              rowHeight: 20,
              overscan: 1,
              containerHeight: 100,
            }}
            classNames={{ container: "virtual-scroll" }}
          />
        </>
      );
    });

    const dom = await createDOM();
    await dom.render(<Harness />);
    await flushMacrotasks(0);

    const scrollContainer = dom.screen.querySelector(
      ".virtual-scroll",
    ) as HTMLDivElement;
    const header = dom.screen.querySelector("thead") as HTMLTableSectionElement;
    Object.defineProperty(header, "offsetHeight", { value: 40 });

    const scrollTo = async (scrollTop: number) => {
      scrollContainer.scrollTop = scrollTop;
      await dom.userEvent(scrollContainer, "scroll");
      await flushMacrotasks(0);
    };
    const findRow = (text: string) =>
      Array.from(
        dom.screen.querySelectorAll<HTMLTableRowElement>(
          "tbody tr:not([data-virtual-spacer])",
        ),
      ).find((row) => row.textContent === text);

    await scrollTo(240);
    expect(findRow("keep-18")?.getAttribute("data-selected")).toBe("true");
    expect(findRow("keep-18")?.getAttribute("aria-disabled")).toBe("true");
    expect(findRow("keep-20")?.getAttribute("data-selected")).toBe("true");
    expect(findRow("keep-20")?.hasAttribute("aria-disabled")).toBe(false);

    await scrollTo(340);
    expect(findRow("keep-30")).not.toBeUndefined();
    await dom.userEvent('[data-testid="select-30"]', "click");
    await dom.userEvent('[data-testid="disable-30"]', "click");
    await flushMacrotasks(0);
    expect(findRow("keep-30")?.getAttribute("data-selected")).toBe("true");
    expect(findRow("keep-30")?.getAttribute("aria-disabled")).toBe("true");

    await scrollTo(440);
    expect(findRow("keep-30")).toBeUndefined();
    await scrollTo(340);
    expect(findRow("keep-30")?.getAttribute("data-selected")).toBe("true");
    expect(findRow("keep-30")?.getAttribute("aria-disabled")).toBe("true");
  });
});
