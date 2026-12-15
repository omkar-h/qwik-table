import { component$ } from "@builder.io/qwik";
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
});
