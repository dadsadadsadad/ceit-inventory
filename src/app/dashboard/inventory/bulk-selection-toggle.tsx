"use client";

import { useEffect } from "react";

import {
  clearInventorySelections,
  itemSelector,
  selectedItemIds,
  setSelection,
  updateSelectedItem,
  useSelectedItems,
} from "./inventory-selection";

export function ClearInventorySelection() {
  useEffect(() => {
    clearInventorySelections();
  }, []);
  return null;
}

export function BulkSelectionToggle({
  allItemIds,
  selectionKey,
  totalRecords,
}: {
  allItemIds: string[];
  selectionKey: string;
  totalRecords: number;
}) {
  const selectedCount = useSelectedItems(allItemIds, selectionKey).length;

  useEffect(() => {
    const handleChange = (event: Event) => {
      if (event.target instanceof HTMLInputElement && event.target.matches(itemSelector)) {
        updateSelectedItem(selectionKey, event.target.value, event.target.checked);
      }
    };
    document.addEventListener("change", handleChange);
    return () => document.removeEventListener("change", handleChange);
  }, [selectionKey]);

  // just the rows on this page, added to what is already picked
  function selectPage() {
    const pageIds = [...document.querySelectorAll<HTMLInputElement>(itemSelector)].map(
      (input) => input.value,
    );
    setSelection(selectionKey, [...selectedItemIds(selectionKey), ...pageIds]);
  }

  const allSelected = allItemIds.length > 0 && selectedCount === allItemIds.length;
  const hasSelectionLimit = totalRecords > allItemIds.length;
  const selectionLabel = `${selectedCount.toLocaleString()} of ${totalRecords.toLocaleString()} selected`;

  return (
    <div
      className="flex flex-wrap items-center justify-end gap-2 text-sm font-semibold"
      role="group"
      aria-label="Inventory selection controls"
    >
      <span className="muted whitespace-nowrap text-sm font-medium">{selectionLabel}</span>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={selectPage}
          disabled={allSelected}
          className="secondary-button px-3 py-2"
        >
          Select this page
        </button>
        <button
          type="button"
          onClick={() => setSelection(selectionKey, allItemIds)}
          disabled={!allItemIds.length || allSelected}
          className="secondary-button px-3 py-2"
          aria-label={`Select all ${allItemIds.length} matching inventory records`}
        >
          {allSelected
            ? `All ${allItemIds.length.toLocaleString()} selected`
            : `Select all ${allItemIds.length.toLocaleString()} matching`}
        </button>
        <button
          type="button"
          onClick={() => setSelection(selectionKey, [])}
          disabled={!selectedCount}
          className="secondary-button px-3 py-2"
          aria-label={`Clear all ${selectedCount} selected inventory records`}
        >
          Clear selection
        </button>
      </div>
      {hasSelectionLimit ? (
        <p className="muted w-full text-right font-medium">
          You can only select {allItemIds.length.toLocaleString()} items at a time. Narrow the
          filters.
        </p>
      ) : null}
      <p
        className="sr-only"
        aria-live="polite"
      >{`${selectedCount} of ${allItemIds.length} matching inventory records selected.`}</p>
    </div>
  );
}
