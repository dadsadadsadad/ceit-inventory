import Link from "next/link";

import { ItemSymbol } from "@/app/components/item-symbol";
import { OptimisticStatus, OptimisticText } from "@/app/components/optimistic-state";
import { Pager } from "@/app/components/pager";
import { StockBadge } from "@/app/components/stock-badge";
import { formatManilaDate } from "@/lib/manila-date";

import { BulkSelectionToggle } from "./bulk-selection-toggle";
import {
  currentSort,
  pageLink,
  sortLink,
  type InventoryListItem,
  type SearchParams,
  type SortField,
} from "./inventory-query";
import { InventorySort } from "./inventory-sort";
import type { InventoryView } from "./inventory-view";
import { InventoryViewSwitch } from "./inventory-view-switch";

const sortChoices: { direction?: "asc" | "desc"; label: string; sort?: SortField }[] = [
  { label: "Recently updated" },
  { label: "Name, A to Z", sort: "item", direction: "asc" },
  { label: "Name, Z to A", sort: "item", direction: "desc" },
  { label: "Asset tag, A to Z", sort: "assetTag", direction: "asc" },
  { label: "Asset tag, Z to A", sort: "assetTag", direction: "desc" },
  { label: "Room, A to Z", sort: "location", direction: "asc" },
  { label: "Room, Z to A", sort: "location", direction: "desc" },
  { label: "Status", sort: "status", direction: "asc" },
  { label: "Status, reversed", sort: "status", direction: "desc" },
  { label: "Stock, lowest first", sort: "stock", direction: "asc" },
  { label: "Stock, highest first", sort: "stock", direction: "desc" },
  { label: "Last checked, oldest first", sort: "checked", direction: "asc" },
  { label: "Last checked, newest first", sort: "checked", direction: "desc" },
];

function currentSortValue(search: SearchParams) {
  const sort = currentSort(search);
  return sort ? `${sort.field}-${sort.direction}` : "";
}

function sortOptions(search: SearchParams) {
  return sortChoices.map((choice) => ({
    label: choice.label,
    value: choice.sort ? `${choice.sort}-${choice.direction}` : "",
    href: pageLink({ ...search, sort: choice.sort, direction: choice.direction }, 1),
  }));
}

function lastCheckedLabel(value: Date | null) {
  return value
    ? formatManilaDate(value, { day: "numeric", month: "short", year: "numeric" })
    : "Not checked";
}

function SortableHeader({
  field,
  label,
  search,
}: {
  field: SortField;
  label: string;
  search: SearchParams;
}) {
  const activeSort = currentSort(search);
  const isActive = activeSort?.field === field;
  const direction = activeSort?.direction === "desc" ? "descending" : "ascending";
  const marker = isActive ? (activeSort?.direction === "desc" ? "↓" : "↑") : "↕";

  return (
    <th
      scope="col"
      aria-sort={isActive ? direction : "none"}
      className="px-5 py-4 text-left text-xs font-bold uppercase tracking-[0.16em]"
    >
      <Link
        href={sortLink(search, field)}
        className="inline-flex items-center gap-1.5 hover:text-[var(--accent)]"
        aria-label={`Sort by ${label}${isActive ? `, currently ${direction}` : ""}`}
      >
        {label}
        <span className={isActive ? "text-[var(--accent)]" : "opacity-45"} aria-hidden="true">
          {marker}
        </span>
      </Link>
    </th>
  );
}

export function InventoryRecords({
  allMatchingItemIds,
  bulkMode,
  canManage,
  currentPage,
  items,
  persistentSelectionKey,
  search,
  totalPages,
  totalRecords,
  view,
}: {
  allMatchingItemIds: string[];
  bulkMode: boolean;
  canManage: boolean;
  currentPage: number;
  items: InventoryListItem[];
  persistentSelectionKey: string;
  search: SearchParams;
  totalPages: number;
  totalRecords: number;
  view: InventoryView;
}) {
  const inventoryItems = items;

  return (
    <>
      <section className="card overflow-hidden rounded-lg" aria-label="Inventory records">
        <div className="divider flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
          <p className="muted text-sm">
            {totalRecords.toLocaleString()} record{totalRecords === 1 ? "" : "s"} · Page{" "}
            {currentPage} of {totalPages}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            <InventorySort
              className={view === "list" ? "inventory-narrow" : undefined}
              current={currentSortValue(search)}
              options={sortOptions(search)}
            />
            <InventoryViewSwitch
              current={view}
              hrefFor={{
                list: pageLink({ ...search, view: "list" }, currentPage),
                cards: pageLink({ ...search, view: "cards" }, currentPage),
                compact: pageLink({ ...search, view: "compact" }, currentPage),
              }}
            />
            {bulkMode ? (
              <BulkSelectionToggle
                allItemIds={allMatchingItemIds}
                selectionKey={persistentSelectionKey}
                totalRecords={totalRecords}
              />
            ) : null}
            {canManage ? (
              <Link
                href={pageLink({ ...search, bulk: bulkMode ? undefined : "1" }, currentPage)}
                className="secondary-button rounded-lg px-3 py-2 text-sm font-semibold"
              >
                {bulkMode ? "Done selecting" : "Select items"}
              </Link>
            ) : null}
          </div>
        </div>

        {view === "cards" ? (
          <ul className="record-grid" aria-label="Inventory cards">
            {inventoryItems.map((item) => (
              <li
                key={item.id}
                data-inventory-row-url={`/dashboard/inventory/${item.id}`}
                data-status={item.status}
                tabIndex={0}
                aria-label={`Open ${item.name}`}
                className="record-tile"
              >
                <div className="record-tile-head">
                  <ItemSymbol
                    itemId={item.id}
                    photoId={item.photos[0]?.id}
                    isComputer={Boolean(item.computer)}
                  />
                  <OptimisticStatus entity={`item:${item.id}`} value={item.status} />
                  {bulkMode ? (
                    <input
                      value={item.id}
                      type="checkbox"
                      data-bulk-selection-item="true"
                      className="record-tile-select h-4 w-4"
                      aria-label={`Select ${item.name}`}
                    />
                  ) : null}
                </div>
                <Link
                  href={`/dashboard/inventory/${item.id}`}
                  className="accent-link record-name record-tile-name"
                >
                  <OptimisticText entity={`item:${item.id}`} field="name">
                    {item.name}
                  </OptimisticText>
                </Link>
                <p className="muted text-sm">
                  {item.category.name}
                  {item.computer ? " · PC" : ""}
                </p>
                <dl className="record-tile-facts">
                  <div>
                    <dt>Asset tag</dt>
                    <dd className="asset-code">{item.assetTag ?? "-"}</dd>
                  </div>
                  <div>
                    <dt>Room</dt>
                    <dd>
                      <OptimisticText entity={`item:${item.id}`} field="location">
                        {item.location.name}
                      </OptimisticText>
                    </dd>
                  </div>
                  <div>
                    <dt>Stock</dt>
                    <dd className="stock-cell">
                      {item.quantity.toLocaleString()}
                      <StockBadge item={item} />
                    </dd>
                  </div>
                  <div>
                    <dt>Last checked</dt>
                    <dd>{lastCheckedLabel(item.lastCheckedAt)}</dd>
                  </div>
                </dl>
              </li>
            ))}
          </ul>
        ) : view === "compact" ? (
          <ul className="record-compact" aria-label="Inventory compact list">
            {inventoryItems.map((item) => (
              <li
                key={item.id}
                data-inventory-row-url={`/dashboard/inventory/${item.id}`}
                data-status={item.status}
                tabIndex={0}
                aria-label={`Open ${item.name}`}
                className="record-compact-row"
              >
                {bulkMode ? (
                  <input
                    value={item.id}
                    type="checkbox"
                    data-bulk-selection-item="true"
                    className="h-4 w-4"
                    aria-label={`Select ${item.name}`}
                  />
                ) : null}
                <Link
                  href={`/dashboard/inventory/${item.id}`}
                  className="accent-link record-name record-compact-name"
                >
                  <OptimisticText entity={`item:${item.id}`} field="name">
                    {item.name}
                  </OptimisticText>
                </Link>
                <span className="muted asset-code record-compact-tag">{item.assetTag ?? "-"}</span>
                <span className="muted record-compact-room">
                  <OptimisticText entity={`item:${item.id}`} field="location">
                    {item.location.name}
                  </OptimisticText>
                </span>
                <span className="stock-cell record-compact-stock">
                  <span className="muted">{item.quantity.toLocaleString()}</span>
                  <StockBadge item={item} />
                </span>
                <span className="record-compact-status">
                  <OptimisticStatus entity={`item:${item.id}`} value={item.status} />
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <>
            <div className="record-cards inventory-narrow divide-y">
              {inventoryItems.map((item) => {
                return (
                  <article
                    key={item.id}
                    data-inventory-row-url={`/dashboard/inventory/${item.id}`}
                    data-status={item.status}
                    tabIndex={0}
                    aria-label={`Open ${item.name}`}
                    className="cursor-pointer space-y-3 p-4 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent)]"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <Link
                          href={`/dashboard/inventory/${item.id}`}
                          className="accent-link record-name font-semibold"
                        >
                          <OptimisticText entity={`item:${item.id}`} field="name">
                            {item.name}
                          </OptimisticText>
                        </Link>
                        <p className="muted mt-1 text-xs">
                          {item.category.name}
                          {item.computer ? " · PC" : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <OptimisticStatus entity={`item:${item.id}`} value={item.status} />
                        {bulkMode ? (
                          <input
                            value={item.id}
                            type="checkbox"
                            data-bulk-selection-item="true"
                            className="h-4 w-4"
                            aria-label={`Select ${item.name}`}
                          />
                        ) : null}
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-sm">
                      <p className="muted asset-code">{item.assetTag ?? "No asset tag"}</p>
                      <p className="text-right">
                        <OptimisticText entity={`item:${item.id}`} field="location">
                          {item.location.name}
                        </OptimisticText>
                      </p>
                      <p className="muted">
                        {item.itemType === "SUPPLY" ? `${item.quantity} in stock` : "1 unit"} ·{" "}
                        {lastCheckedLabel(item.lastCheckedAt)}
                      </p>
                      <p className="text-right">
                        <StockBadge item={item} />
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="record-table inventory-wide overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="table-heading divider border-b">
                    {bulkMode ? (
                      <th scope="col" className="w-12 px-3 py-4">
                        <span className="sr-only">Select</span>
                      </th>
                    ) : null}
                    <SortableHeader field="assetTag" label="Asset tag" search={search} />
                    <SortableHeader field="item" label="Item" search={search} />
                    <SortableHeader field="location" label="Room" search={search} />
                    <SortableHeader field="stock" label="Stock" search={search} />
                    <SortableHeader field="status" label="Status" search={search} />
                    <SortableHeader field="checked" label="Last checked" search={search} />
                  </tr>
                </thead>
                <tbody>
                  {inventoryItems.map((item) => {
                    return (
                      <tr
                        key={item.id}
                        data-inventory-row-url={`/dashboard/inventory/${item.id}`}
                        data-status={item.status}
                        tabIndex={0}
                        aria-label={`Open ${item.name}`}
                        className="table-row cursor-pointer border-b last:border-0 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent)]"
                      >
                        {bulkMode ? (
                          <td className="px-3 py-4">
                            <input
                              value={item.id}
                              type="checkbox"
                              data-bulk-selection-item="true"
                              className="h-4 w-4"
                              aria-label={`Select ${item.name}`}
                            />
                          </td>
                        ) : null}
                        <td className="record-tag muted asset-code px-5 py-4 text-sm">
                          {item.assetTag ?? "-"}
                        </td>
                        <td className="record-item px-5 py-4 text-sm">
                          <div className="record-identity">
                            <ItemSymbol
                              itemId={item.id}
                              photoId={item.photos[0]?.id}
                              isComputer={Boolean(item.computer)}
                            />
                            <div>
                              <Link
                                href={`/dashboard/inventory/${item.id}`}
                                className="accent-link record-name font-semibold"
                              >
                                <OptimisticText entity={`item:${item.id}`} field="name">
                                  {item.name}
                                </OptimisticText>
                              </Link>
                              <div className="muted mt-1 text-xs">
                                {item.category.name}
                                {item.computer ? " · PC" : ""}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="record-location muted px-5 py-4 text-sm">
                          <OptimisticText entity={`item:${item.id}`} field="location">
                            {item.location.name}
                          </OptimisticText>
                        </td>
                        <td className="px-5 py-4 text-sm">
                          <span className="stock-cell">
                            <span className="muted">{item.quantity.toLocaleString()}</span>
                            <StockBadge item={item} />
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <OptimisticStatus entity={`item:${item.id}`} value={item.status} />
                        </td>
                        <td className="record-checked muted px-5 py-4 text-sm">
                          {lastCheckedLabel(item.lastCheckedAt)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        <Pager
          label="Inventory"
          currentPage={currentPage}
          totalPages={totalPages}
          hrefForPage={(page) => pageLink(search, page)}
        />
      </section>
    </>
  );
}
