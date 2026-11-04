import Link from "next/link";
import { ItemCondition, ItemStatus, ItemType } from "@prisma/client";

import { ClearFiltersButton, FilterForm } from "@/app/components/filter-form";
import { inspectionIntervalDays, pcReplacementYears } from "@/lib/inventory-attention";
import { inventoryStatusLabel } from "@/lib/inventory-status";
import { humanizeEnum, itemTypeLabel } from "@/lib/labels";

import {
  currentSort,
  isItemCondition,
  isItemStatus,
  isItemType,
  type SearchParams,
} from "./inventory-query";
import { isUuid } from "@/lib/ids";
import { isWarrantyFilter } from "@/lib/warranty";

type Option = { id: string; name: string };

export function InventoryFilters({
  bulkMode,
  categories,
  locations,
  search,
}: {
  bulkMode: boolean;
  categories: Option[];
  locations: Option[];
  search: SearchParams;
}) {
  const sort = currentSort(search);
  const reportQuery = new URLSearchParams({ kind: "inventory" });
  for (const [key, value] of [
    ["q", search.q?.trim().slice(0, 120) ?? ""],
    ["inventoryStatus", isItemStatus(search.status) ? search.status : ""],
    ["location", search.location && isUuid(search.location) ? search.location : ""],
    ["category", search.category && isUuid(search.category) ? search.category : ""],
    ["itemType", isItemType(search.itemType) ? search.itemType : ""],
    ["condition", isItemCondition(search.condition) ? search.condition : ""],
    ["attention", search.attention === "1" ? "1" : ""],
    ["available", search.available === "1" ? "1" : ""],
    ["stock", search.stock === "low" || search.stock === "out" ? search.stock : ""],
    ["warranty", isWarrantyFilter(search.warranty) ? search.warranty : ""],
    ["missing", search.checked === "overdue" ? "inspection" : ""],
    ["oldPcs", search.age === "old" ? "1" : ""],
  ]) {
    if (value) {
      reportQuery.set(key, value);
    }
  }

  return (
    <>
      <FilterForm
        className="card grid gap-3 rounded-lg p-4 min-[360px]:grid-cols-2 xl:grid-cols-4 xl:items-end"
        label="Inventory filters"
      >
        {bulkMode ? <input type="hidden" name="bulk" value="1" /> : null}
        {search.view && search.view !== "list" ? (
          <input type="hidden" name="view" value={search.view} />
        ) : null}
        {sort ? (
          <>
            <input type="hidden" name="sort" value={sort.field} />
            <input type="hidden" name="direction" value={sort.direction} />
          </>
        ) : null}
        <label className="min-[360px]:col-span-2">
          <span className="muted text-xs font-bold uppercase tracking-wide">Search</span>
          <input
            type="search"
            enterKeyHint="search"
            aria-keyshortcuts="/"
            name="q"
            defaultValue={search.q?.slice(0, 120) ?? ""}
            maxLength={120}
            className="field mt-2 w-full rounded-lg px-3 py-2.5 text-sm"
            placeholder="Name, tag, serial or room"
          />
        </label>
        <label>
          <span className="muted text-xs font-bold uppercase tracking-wide">Status</span>
          <select
            name="status"
            defaultValue={isItemStatus(search.status) ? search.status : ""}
            className="field mt-2 w-full rounded-lg px-3 py-2.5 text-sm"
          >
            <option value="">All statuses</option>
            {Object.values(ItemStatus).map((status) => (
              <option key={status} value={status}>
                {inventoryStatusLabel(status)}
              </option>
            ))}
          </select>
        </label>
        <label>
          <span className="muted text-xs font-bold uppercase tracking-wide">Room</span>
          <select
            name="location"
            defaultValue={search.location && isUuid(search.location) ? search.location : ""}
            className="field mt-2 w-full rounded-lg px-3 py-2.5 text-sm"
          >
            <option value="">All rooms</option>
            {locations.map((location) => (
              <option key={location.id} value={location.id}>
                {location.name}
              </option>
            ))}
          </select>
        </label>
        <div
          className="filter-chips min-[360px]:col-span-2 xl:col-span-4"
          aria-label="Quick filters"
        >
          <label className="filter-chip">
            <input
              type="checkbox"
              name="attention"
              value="1"
              defaultChecked={search.attention === "1"}
            />
            <span>Needs attention</span>
          </label>
          <label className="filter-chip">
            <input
              type="checkbox"
              name="available"
              value="1"
              defaultChecked={search.available === "1"}
            />
            <span>Ready to lend</span>
          </label>
          <label className="filter-chip">
            <input
              type="checkbox"
              name="stock"
              value="low"
              defaultChecked={search.stock === "low"}
            />
            <span>Low stock</span>
          </label>
          <label className="filter-chip">
            <input
              type="checkbox"
              name="stock"
              value="out"
              defaultChecked={search.stock === "out"}
            />
            <span>Out of stock</span>
          </label>
          <label className="filter-chip">
            <input
              type="checkbox"
              name="warranty"
              value="ending"
              defaultChecked={search.warranty === "ending"}
            />
            <span>Warranty ending soon</span>
          </label>
          <label className="filter-chip">
            <input
              type="checkbox"
              name="checked"
              value="overdue"
              defaultChecked={search.checked === "overdue"}
            />
            <span>{`Not checked in ${inspectionIntervalDays}+ days`}</span>
          </label>
          <label className="filter-chip">
            <input type="checkbox" name="age" value="old" defaultChecked={search.age === "old"} />
            <span>{`PCs ${pcReplacementYears}+ years old`}</span>
          </label>
        </div>
        <div className="filter-footer">
          <details
            className="filter-disclosure"
            open={Boolean(search.category || search.itemType || search.condition)}
          >
            <summary className="cursor-pointer text-sm font-semibold">More filters</summary>
            <div className="mt-3 grid gap-3 min-[360px]:grid-cols-2 xl:grid-cols-3">
              <label>
                <span className="muted text-xs font-bold uppercase tracking-wide">Category</span>
                <select
                  name="category"
                  defaultValue={search.category && isUuid(search.category) ? search.category : ""}
                  className="field mt-2 w-full rounded-lg px-3 py-2.5 text-sm"
                >
                  <option value="">All categories</option>
                  {categories.map((category) => (
                    <option key={category.id} value={category.id}>
                      {category.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="muted text-xs font-bold uppercase tracking-wide">Item type</span>
                <select
                  name="itemType"
                  defaultValue={isItemType(search.itemType) ? search.itemType : ""}
                  className="field mt-2 w-full rounded-lg px-3 py-2.5 text-sm"
                >
                  <option value="">All item types</option>
                  {Object.values(ItemType).map((itemType) => (
                    <option key={itemType} value={itemType}>
                      {itemTypeLabel(itemType)}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="muted text-xs font-bold uppercase tracking-wide">Condition</span>
                <select
                  name="condition"
                  defaultValue={isItemCondition(search.condition) ? search.condition : ""}
                  className="field mt-2 w-full rounded-lg px-3 py-2.5 text-sm"
                >
                  <option value="">All conditions</option>
                  {Object.values(ItemCondition).map((condition) => (
                    <option key={condition} value={condition}>
                      {humanizeEnum(condition)}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </details>
          <div className="filter-actions">
            <ClearFiltersButton className="secondary-button rounded-lg px-4 py-2.5 text-sm font-semibold">
              Clear all filters
            </ClearFiltersButton>
            <Link
              href={`/dashboard/reports?${reportQuery.toString()}`}
              className="secondary-button rounded-lg px-4 py-2.5 text-center text-sm font-semibold"
            >
              Open as report
            </Link>
          </div>
        </div>
      </FilterForm>
    </>
  );
}
