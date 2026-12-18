import { $, component$, useSignal, useStore } from "@builder.io/qwik";
import { createDOM } from "@builder.io/qwik/testing";
import { beforeEach, describe, expect, it } from "vitest";
import { QwikTable } from "../../index";
import { CustomEmptyState } from "../testComponents";
import { flushMacrotasks, sampleRows } from "../testUtils";

const CustomLoadingState = component$(() => (
  <span data-testid="custom-loading">Fetching records...</span>
));

describe("QwikTable integration: loading state", () => {
  let dom: Awaited<ReturnType<typeof createDOM>>;

  const Harness = component$(() => {
    const loading = useSignal(false);
    const useCustomLoading = useSignal(true);
    const rows = useStore(sampleRows);

    return (
      <>
        <button
          type="button"
          data-testid="start-loading"
          onClick$={$(() => {
            loading.value = true;
          })}
        >
          Start loading
        </button>
        <button
          type="button"
          data-testid="finish-loading"
          onClick$={$(() => {
            loading.value = false;
          })}
        >
          Finish loading
        </button>
        <button
          type="button"
          data-testid="load-empty"
          onClick$={$(() => {
            rows.splice(0, rows.length);
            loading.value = false;
          })}
        >
          Show empty
        </button>
        <button
          type="button"
          data-testid="load-empty-pending"
          onClick$={$(() => {
            rows.splice(0, rows.length);
            loading.value = true;
          })}
        >
          Show empty while loading
        </button>
        <button
          type="button"
          data-testid="default-loading"
          onClick$={$(() => {
            useCustomLoading.value = false;
            loading.value = true;
          })}
        >
          Use default loading text
        </button>

        <QwikTable
          rowData={rows}
          columnConfig={[{ id: "name", label: "Name" }]}
          rowKey={["id"]}
          loading={loading}
          loadingComponent={
            useCustomLoading.value ? CustomLoadingState : undefined
          }
          emptyComponent={CustomEmptyState}
          classNames={{
            loadingRow: "loading-row",
            loadingCell: "loading-cell",
          }}
        />
      </>
    );
  });

  beforeEach(async () => {
    dom = await createDOM();
    await dom.render(<Harness />);
    await flushMacrotasks(0);
  });

  it("reactively prioritizes the loading slot over stale rows and empty state", async () => {
    expect(dom.screen.querySelectorAll("tbody tr").length).toBe(2);
    expect(dom.screen.textContent).toContain("Ada Lovelace");

    await dom.userEvent('[data-testid="start-loading"]', "click");
    await flushMacrotasks(0);

    const loadingRow = dom.screen.querySelector("tbody tr");
    expect(dom.screen.querySelectorAll("tbody tr").length).toBe(1);
    expect(loadingRow?.className).toBe("loading-row");
    expect(loadingRow?.querySelector("td")?.className).toBe("loading-cell");
    expect(
      dom.screen.querySelector('[data-testid="custom-loading"]'),
    ).not.toBeNull();
    expect(
      dom.screen.querySelector('[data-testid="custom-empty"]'),
    ).toBeUndefined();
    expect(dom.screen.textContent).not.toContain("Ada Lovelace");

    await dom.userEvent('[data-testid="finish-loading"]', "click");
    await flushMacrotasks(0);
    expect(dom.screen.querySelectorAll("tbody tr").length).toBe(2);
    expect(dom.screen.textContent).toContain("Ada Lovelace");

    await dom.userEvent('[data-testid="load-empty-pending"]', "click");
    await flushMacrotasks(0);
    expect(
      dom.screen.querySelector('[data-testid="custom-loading"]'),
    ).not.toBeNull();
    expect(
      dom.screen.querySelector('[data-testid="custom-empty"]'),
    ).toBeUndefined();

    await dom.userEvent('[data-testid="load-empty"]', "click");
    await flushMacrotasks(0);
    expect(
      dom.screen.querySelector('[data-testid="custom-loading"]'),
    ).toBeUndefined();
    expect(
      dom.screen.querySelector('[data-testid="custom-empty"]'),
    ).not.toBeNull();
  });

  it("renders default loading text for a boolean loading prop", async () => {
    const BooleanLoadingHarness = component$(() => (
      <QwikTable
        rowData={[]}
        columnConfig={[{ id: "name", label: "Name" }]}
        rowKey={["id"]}
        loading={true}
      />
    ));

    const booleanDom = await createDOM();
    await booleanDom.render(<BooleanLoadingHarness />);
    await flushMacrotasks(0);

    expect(booleanDom.screen.querySelector("tbody")?.textContent).toContain(
      "Loading...",
    );
    expect(booleanDom.screen.querySelector("tbody")?.textContent).not.toContain(
      "No records found.",
    );
  });

  it("allows omitting the custom loading component to use its default", async () => {
    await dom.userEvent('[data-testid="default-loading"]', "click");
    await flushMacrotasks(0);

    expect(
      dom.screen.querySelector('[data-testid="custom-loading"]'),
    ).toBeUndefined();
    expect(dom.screen.querySelector("tbody")?.textContent).toContain(
      "Loading...",
    );
  });
});
