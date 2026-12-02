import { ItemCondition, ItemStatus, ItemType } from "@prisma/client";

import {
  CheckField,
  FilterChip,
  FilterFooter,
  MoreFilters,
  RoomField,
  SearchField,
  SelectField,
} from "@/app/components/filter-fields";
import { FilterForm } from "@/app/components/filter-form";

import { inspectionIntervalDays, pcReplacementYears } from "@/lib/inventory-attention";
import { inventoryStatusLabel } from "@/lib/inventory-status";
import { humanizeEnum, itemTypeLabel } from "@/lib/labels";
import { filledParams, linkTo } from "@/lib/search-params";

import { currentSort, inventoryFilterParams, type SearchParams } from "./inventory-query";

type Option = { id: string; name: string };

const quickFilters: { label: string; name: keyof SearchParams; value: string }[] = [
  { label: "Needs attention", name: "attention", value: "1" },
  { label: "Ready to lend", name: "available", value: "1" },
  { label: "Low stock", name: "stock", value: "low" },
  { label: "Out of stock", name: "stock", value: "out" },
  { label: "Warranty ending soon", name: "warranty", value: "ending" },
  { label: `Not checked in ${inspectionIntervalDays}+ days`, name: "checked", value: "overdue" },
];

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
  const active = Object.fromEntries(inventoryFilterParams(search)) as SearchParams;
  const { age, checked, status, ...shared } = active;
  const report = linkTo(
    "/dashboard/reports",
    filledParams({
      kind: "inventory",
      ...shared,
      inventoryStatus: status,
      missing: checked ? "inspection" : "",
      oldPcs: age ? "1" : "",
    }),
  );

  return (
    <FilterForm className="filter-bar card rounded-lg" label="Inventory filters">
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
      <SearchField value={active.q ?? ""} placeholder="Name, tag, serial or room" />
      <SelectField
        blank="Any status"
        label="Status"
        name="status"
        options={Object.values(ItemStatus).map((value) => ({
          label: inventoryStatusLabel(value),
          value,
        }))}
        value={status}
      />
      <RoomField rooms={locations} value={active.location} />
      <div className="filter-chips filter-wide" aria-label="Quick filters">
        {quickFilters.map((filter) => (
          <FilterChip
            key={filter.label}
            {...filter}
            checked={search[filter.name] === filter.value}
          />
        ))}
      </div>
      <FilterFooter report={report}>
        <MoreFilters
          open={Boolean(active.category || active.itemType || active.condition || active.age)}
        >
          <SelectField
            blank="All categories"
            label="Category"
            name="category"
            options={categories.map((category) => ({ label: category.name, value: category.id }))}
            value={active.category}
          />
          <SelectField
            blank="Equipment and stock"
            label="Type"
            name="itemType"
            options={Object.values(ItemType).map((value) => ({
              label: itemTypeLabel(value),
              value,
            }))}
            value={active.itemType}
          />
          <SelectField
            blank="Any condition"
            label="Condition"
            name="condition"
            options={Object.values(ItemCondition).map((value) => ({
              label: humanizeEnum(value),
              value,
            }))}
            value={active.condition}
          />
          <CheckField
            checked={active.age === "old"}
            label={`PCs ${pcReplacementYears}+ years old`}
            name="age"
            value="old"
          />
        </MoreFilters>
      </FilterFooter>
    </FilterForm>
  );
}
