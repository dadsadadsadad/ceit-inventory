"use client";

import { useEffect, useState } from "react";

export const itemSelector = 'input[data-bulk-selection-item="true"]';
const selectionChangeEvent = "inventory-bulk-selection-change";
const selectionStoragePrefix = "ceit-inventory-selection:";
const memorySelection = new Map<string, string[]>();

export function clearInventorySelections() {
  memorySelection.clear();
  try {
    for (let index = window.sessionStorage.length - 1; index >= 0; index -= 1) {
      const key = window.sessionStorage.key(index);
      if (key?.startsWith(selectionStoragePrefix)) {
        window.sessionStorage.removeItem(key);
      }
    }
  } catch {}
}

function uniqueItemIds(itemIds: Iterable<string>) {
  return [...new Set([...itemIds].filter(Boolean))];
}

function inventoryItemInputs() {
  return [...document.querySelectorAll<HTMLInputElement>(itemSelector)];
}

export function selectedItemIds(selectionKey: string) {
  if (typeof window === "undefined") {
    return [];
  }
  try {
    const saved = JSON.parse(
      window.sessionStorage.getItem(`${selectionStoragePrefix}${selectionKey}`) ?? "[]",
    );
    return Array.isArray(saved)
      ? uniqueItemIds(saved.filter((value): value is string => typeof value === "string"))
      : [];
  } catch {
    return memorySelection.get(selectionKey) ?? [];
  }
}

function saveSelectedItemIds(selectionKey: string, itemIds: Iterable<string>) {
  if (typeof window === "undefined") {
    return;
  }
  const saved = uniqueItemIds(itemIds);
  memorySelection.set(selectionKey, saved);
  const storageKey = `${selectionStoragePrefix}${selectionKey}`;
  try {
    if (saved.length) {
      window.sessionStorage.setItem(storageKey, JSON.stringify(saved));
    } else {
      window.sessionStorage.removeItem(storageKey);
    }
  } catch {
    // storage can be blocked, still works for this page
  }
}

function syncVisibleItemSelection(itemIds: Iterable<string>) {
  const selected = new Set(itemIds);
  inventoryItemInputs().forEach((input) => {
    input.checked = selected.has(input.value);
  });
}

export function updateSelectedItem(selectionKey: string, itemId: string, checked: boolean) {
  const selected = new Set(selectedItemIds(selectionKey));
  if (checked) {
    selected.add(itemId);
  } else {
    selected.delete(itemId);
  }
  setSelection(selectionKey, selected);
}

function notifySelectionChange(selectionKey: string) {
  document.dispatchEvent(new CustomEvent(selectionChangeEvent, { detail: { selectionKey } }));
}

function isSelectionChangeForKey(event: Event, selectionKey: string) {
  return event instanceof CustomEvent && event.detail?.selectionKey === selectionKey;
}

function addSelectionChangeListener(listener: (event: Event) => void) {
  document.addEventListener(selectionChangeEvent, listener);
  return () => document.removeEventListener(selectionChangeEvent, listener);
}

// the picked items that still match the filters, in step with every checkbox
export function useSelectedItems(allItemIds: string[], selectionKey: string) {
  const [selectedIds, setSelectedIds] = useState<string[]>([]);

  useEffect(() => {
    const sync = () => {
      const saved = selectedItemIds(selectionKey);
      const eligible = new Set(allItemIds);
      const itemIds = saved.filter((itemId) => eligible.has(itemId));
      if (itemIds.length !== saved.length) {
        saveSelectedItemIds(selectionKey, itemIds);
      }
      syncVisibleItemSelection(itemIds);
      setSelectedIds(itemIds);
    };

    sync();
    return addSelectionChangeListener((event) => {
      if (isSelectionChangeForKey(event, selectionKey)) {
        sync();
      }
    });
  }, [allItemIds, selectionKey]);

  return selectedIds;
}

export function setSelection(selectionKey: string, itemIds: Iterable<string>) {
  saveSelectedItemIds(selectionKey, itemIds);
  syncVisibleItemSelection(itemIds);
  notifySelectionChange(selectionKey);
}
