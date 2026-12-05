import { $, component$, type Signal } from "@builder.io/qwik";
import {
  ColumnConfig,
  ColumnVisibilityMap,
} from "../components/qwikTable/types";

interface ColumnVisibilityToggleProps<
  T extends object = Record<string, unknown>,
  TMeta = Record<string, unknown>,
> {
  columns: ColumnConfig<T, TMeta>[];
  columnVisibility: Signal<ColumnVisibilityMap>;
}

export const ColumnVisibilityToggle = component$(
  <
    T extends object = Record<string, unknown>,
    TMeta = Record<string, unknown>,
  >({
    columns,
    columnVisibility,
  }: ColumnVisibilityToggleProps<T, TMeta>) => {
    const columnIds = columns.map((col) => String(col.id));

    const toggleColumn$ = $((colId: string, defaultHidden?: boolean) => {
      const current = columnVisibility.value;
      const isVisible =
        Object.prototype.hasOwnProperty.call(current, colId) &&
        current[colId] !== undefined
          ? current[colId] !== false
          : defaultHidden !== true;

      columnVisibility.value = {
        ...current,
        [colId]: !isVisible,
      };
    });

    const showAll$ = $(() => {
      const next: ColumnVisibilityMap = {};
      for (const id of columnIds) {
        next[id] = true;
      }
      columnVisibility.value = next;
    });

    return (
      <div style={{ display: "flex", flexWrap: "wrap", gap: "0.5rem" }}>
        {columns.map((col) => {
          const colId = String(col.id);
          const map = columnVisibility.value;
          const isVisible =
            Object.prototype.hasOwnProperty.call(map, colId) &&
            map[colId] !== undefined
              ? map[colId] !== false
              : col.hidden !== true;
          const colHidden = col.hidden === true;

          return (
            <label
              key={colId}
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.25rem",
                cursor: "pointer",
              }}
            >
              <input
                type="checkbox"
                checked={isVisible}
                onChange$={() => toggleColumn$(colId, colHidden)}
              />
              <span>{col.label}</span>
            </label>
          );
        })}
        <button type="button" onClick$={showAll$}>
          Show All
        </button>
      </div>
    );
  },
);
