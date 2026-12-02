import type { Prisma } from "@prisma/client";

import { isUuid } from "@/lib/ids";
import { isItemCondition, isItemStatus, isItemType } from "@/lib/record-search";
import { filledParams, firstParam, linkTo } from "@/lib/search-params";
import { isWarrantyFilter } from "@/lib/warranty";

import { inventoryViewOf } from "./inventory-view";

export {
  inventoryViewCookie,
  inventoryViewOf,
  inventoryViews,
  type InventoryView,
} from "./inventory-view";

export { inventoryWhere, isItemCondition, isItemStatus, isItemType } from "@/lib/record-search";

export const pageSize = 25;
export const maxBulkSelection = 10_000;

export type SearchParams = {
  age?: string;
  attention?: string;
  available?: string;
  bulk?: string;
  category?: string;
  checked?: string;
  condition?: string;
  direction?: string;
  itemType?: string;
  location?: string;
  page?: string;
  q?: string;
  sort?: string;
  status?: string;
  stock?: string;
  view?: string;
  warranty?: string;
};

export type RawSearchParams = { [Key in keyof SearchParams]?: string | string[] };
export type InventoryListItem = Prisma.InventoryItemGetPayload<{
  select: typeof inventoryListSelect;
}>;
type SortDirection = "asc" | "desc";
export type SortField = "assetTag" | "item" | "location" | "stock" | "status" | "checked";

const sortableFields: SortField[] = ["assetTag", "item", "location", "stock", "status", "checked"];
export const inventoryListSelect = {
  id: true,
  name: true,
  assetTag: true,
  itemType: true,
  lowStockThreshold: true,
  quantity: true,
  status: true,
  lastCheckedAt: true,
  category: { select: { name: true } },
  computer: { select: { id: true } },
  location: { select: { name: true } },
  photos: { select: { id: true }, orderBy: { createdAt: "desc" }, take: 1 },
} satisfies Prisma.InventoryItemSelect;

export function currentSort(
  search: SearchParams,
): { direction: SortDirection; field: SortField } | null {
  const field = sortableFields.find((candidate) => candidate === search.sort);
  if (!field) {
    return null;
  }
  return { field, direction: search.direction === "desc" ? "desc" : "asc" };
}

// tie-break by id so paging is stable
export function inventoryOrderBy(
  sort: ReturnType<typeof currentSort>,
): Prisma.InventoryItemOrderByWithRelationInput[] {
  if (!sort) {
    return [{ updatedAt: "desc" }, { id: "asc" }];
  }

  switch (sort.field) {
    case "assetTag":
      return [{ assetTag: sort.direction }, { id: "asc" }];
    case "item":
      return [{ name: sort.direction }, { id: "asc" }];
    case "location":
      return [{ location: { name: sort.direction } }, { id: "asc" }];
    case "stock":
      return [{ quantity: sort.direction }, { id: "asc" }];
    case "status":
      return [{ status: sort.direction }, { id: "asc" }];
    // never checked counts as oldest
    case "checked":
      return [
        {
          lastCheckedAt: {
            sort: sort.direction,
            nulls: sort.direction === "asc" ? "first" : "last",
          },
        },
        { id: "asc" },
      ];
  }
}

export function inventoryFilterParams(search: SearchParams) {
  return filledParams({
    q: search.q?.trim().slice(0, 120),
    status: isItemStatus(search.status) ? search.status : "",
    location: search.location && isUuid(search.location) ? search.location : "",
    category: search.category && isUuid(search.category) ? search.category : "",
    itemType: isItemType(search.itemType) ? search.itemType : "",
    condition: isItemCondition(search.condition) ? search.condition : "",
    attention: search.attention === "1" ? "1" : "",
    available: search.available === "1" ? "1" : "",
    checked: search.checked === "overdue" ? "overdue" : "",
    age: search.age === "old" ? "old" : "",
    stock: search.stock === "low" || search.stock === "out" ? search.stock : "",
    warranty: isWarrantyFilter(search.warranty) ? search.warranty : "",
  });
}

// selection is stored per filter set
export function selectionKey(search: SearchParams) {
  return inventoryFilterParams(search).toString() || "all";
}

export function pageLink(search: SearchParams, page: number) {
  const sort = currentSort(search);
  const view = inventoryViewOf(search.view);
  return linkTo(
    "/dashboard/inventory",
    filledParams({
      ...Object.fromEntries(inventoryFilterParams(search)),
      bulk: search.bulk === "1" ? "1" : "",
      view: view === "list" ? "" : view,
      sort: sort?.field,
      direction: sort?.direction,
      page: page > 1 ? page : "",
    }),
  );
}

export function sortLink(search: SearchParams, field: SortField) {
  const activeSort = currentSort(search);
  const direction: SortDirection =
    activeSort?.field === field && activeSort.direction === "asc" ? "desc" : "asc";
  return pageLink({ ...search, direction, sort: field }, 1);
}

// repeated keys -> first value
export function normalizeSearch(raw: RawSearchParams): SearchParams {
  return Object.fromEntries(
    Object.entries(raw).map(([key, value]) => [key, firstParam(value)]),
  ) as SearchParams;
}
