import Link from "next/link";
import type { CSSProperties } from "react";

import { EmptyState } from "@/app/components/empty-state";
import {
  CheckField,
  FilterChip,
  FilterFooter,
  RoomField,
  SearchField,
} from "@/app/components/filter-fields";
import { FilterForm } from "@/app/components/filter-form";
import { PageHeader } from "@/app/components/page-header";
import { Pager } from "@/app/components/pager";

import {
  componentValue,
  groupHardware,
  hardwareComponents,
  isHardwareComponent,
  isIncompleteProfile,
} from "@/lib/computer-directory";
import { loadBulkPcs, loadComputers, loadHardwareSuggestions } from "@/lib/computer-queries";
import { isUuid } from "@/lib/ids";
import { canManageInventory, requireInventoryAccess } from "@/lib/inventory-auth";
import { inventoryStatusClass, inventoryStatusLabel } from "@/lib/inventory-status";
import { pageOf } from "@/lib/pagination";
import { plural } from "@/lib/plural";
import { loadRooms } from "@/lib/record-options";
import {
  filledParams,
  firstParam,
  linkTo,
  pageParam,
  textParam,
  type RawParam,
} from "@/lib/search-params";

import { InventoryRowNavigation } from "../inventory-row-navigation";
import { InventoryTabs } from "../inventory-tabs";
import { PcBulkForm } from "../pc-bulk-form";
import { PcChips } from "../pc-chips";
import { PcPageActions } from "../pc-page-actions";

export const dynamic = "force-dynamic";

const pageSize = 25;

export async function generateMetadata({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const view = firstParam((await searchParams).view);
  return { title: `${view === "pcs" ? "PCs" : "Hardware"} · CEIT Inventory` };
}

type SearchParams = {
  update?: RawParam;
  component?: RawParam;
  incomplete?: RawParam;
  location?: RawParam;
  page?: RawParam;
  q?: RawParam;
  retired?: RawParam;
  view?: RawParam;
};

const componentLabels = {
  processor: "Processor",
  memory: "Memory",
  storage: "Storage",
  graphics: "Graphics",
  os: "System",
} as const;

export default async function HardwarePage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const canManage = canManageInventory((await requireInventoryAccess()).role);
  const raw = await searchParams;
  const q = textParam(raw.q);
  const locationParam = firstParam(raw.location);
  const location = locationParam && isUuid(locationParam) ? locationParam : "";
  const includeRetired = firstParam(raw.retired) === "1";
  const onlyIncomplete = firstParam(raw.incomplete) === "1";
  const mode = firstParam(raw.view) === "pcs" ? "pcs" : "components";
  const componentParam = firstParam(raw.component);
  const component = isHardwareComponent(componentParam) ? componentParam : "processor";
  const requestedPage = pageParam(raw.page);

  const [rooms, loaded] = await Promise.all([
    loadRooms(),
    loadComputers({ q, location, includeRetired }),
  ]);
  const bulk =
    canManage && mode === "pcs" && firstParam(raw.update) === "1"
      ? { ...(await loadBulkPcs()), suggestions: await loadHardwareSuggestions() }
      : null;
  const allComputers = loaded.computers;
  const computers = onlyIncomplete ? allComputers.filter(isIncompleteProfile) : allComputers;
  const incompleteCount = allComputers.filter(isIncompleteProfile).length;
  const roomCount = new Set(computers.map((entry) => entry.pc.room)).size;
  const groups = mode === "components" ? groupHardware(computers, component) : [];

  const totalPages = Math.max(1, Math.ceil(computers.length / pageSize));
  const currentPage = Math.min(requestedPage, totalPages);
  const pagePcs = computers.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const filters = {
    q,
    location,
    retired: includeRetired ? "1" : "",
    incomplete: onlyIncomplete ? "1" : "",
  };

  function hrefForPage(page: number) {
    return linkTo(
      "/dashboard/inventory/hardware",
      filledParams({
        ...filters,
        view: mode === "pcs" ? "pcs" : "",
        page: page > 1 ? String(page) : "",
      }),
    );
  }

  const reportLink = linkTo(
    "/dashboard/reports",
    filledParams({
      kind: "hardware",
      ...filters,
      component: mode === "components" ? component : "",
    }),
  );

  return (
    <div className="page directory-page">
      {mode === "pcs" ? <InventoryRowNavigation /> : null}
      <div className="page-inner space-y-6">
        <PageHeader
          title={mode === "pcs" ? "PCs" : "Hardware"}
          description={mode === "pcs" ? "Every PC and its hardware." : "Hardware across all PCs."}
          actions={<PcPageActions canManage={canManage} location={location} />}
        />

        <InventoryTabs current={mode === "pcs" ? "pcs" : "hardware"} />

        {bulk ? (
          <section id="update-pcs" className="card scroll-mt-6 rounded-lg p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">Update many PCs</h2>
              <Link
                href="/dashboard/inventory/hardware?view=pcs"
                className="accent-link text-sm font-semibold"
              >
                Close form
              </Link>
            </div>
            <p className="muted mt-1 text-sm">
              Add, update or remove software, or change hardware, on a room or picked PCs.
            </p>
            <div className="mt-5">
              {bulk.rooms.length ? (
                <PcBulkForm
                  rooms={bulk.rooms}
                  softwareNames={bulk.softwareNames}
                  suggestions={bulk.suggestions}
                />
              ) : (
                <p className="muted text-sm">
                  No PCs have PC details yet. Open a PC in the inventory and add its details first.
                </p>
              )}
            </div>
          </section>
        ) : null}

        <section className="directory-stats" aria-label="Hardware summary">
          <div>
            <span className="muted text-sm">PCs in this view</span>
            <strong>{computers.length.toLocaleString()}</strong>
          </div>
          <div>
            <span className="muted text-sm">Rooms</span>
            <strong>{roomCount.toLocaleString()}</strong>
          </div>
          <div>
            <span className="muted text-sm">Profiles missing details</span>
            <strong>{incompleteCount.toLocaleString()}</strong>
          </div>
        </section>

        <FilterForm label="Hardware filters" className="filter-bar card rounded-lg">
          <SearchField value={q} placeholder="Hardware, PC or room" />
          <RoomField rooms={rooms} value={location} />
          {mode === "pcs" ? (
            <input type="hidden" name="view" value="pcs" />
          ) : (
            <fieldset className="filter-chips filter-wide" aria-label="Hardware part">
              <legend className="sr-only">Hardware part</legend>
              {hardwareComponents.map((entry) => (
                <FilterChip
                  key={entry.value}
                  type="radio"
                  name="component"
                  value={entry.value}
                  label={entry.label}
                  checked={component === entry.value}
                />
              ))}
            </fieldset>
          )}
          <FilterFooter report={reportLink}>
            <CheckField
              name="incomplete"
              label="Only PCs missing details"
              checked={onlyIncomplete}
            />
            <CheckField
              name="retired"
              label="Include retired and lost PCs"
              checked={includeRetired}
            />
          </FilterFooter>
        </FilterForm>

        {loaded.truncated ? (
          <p className="notice rounded-lg px-4 py-3 text-sm" role="status">
            Only the first {allComputers.length.toLocaleString()} PCs shown. Narrow the search to
            see more.
          </p>
        ) : null}

        {computers.length === 0 ? (
          <EmptyState
            title={q || location || onlyIncomplete ? "No PCs match these filters." : "No PCs yet."}
          >
            {q || location || onlyIncomplete
              ? null
              : "Mark items as a PC when you add them, then add their hardware."}
          </EmptyState>
        ) : mode === "components" ? (
          <section
            className="card overflow-hidden rounded-lg"
            aria-label={`PCs grouped by ${component}`}
          >
            <div className="divider flex flex-wrap items-center justify-between gap-3 border-b px-5 py-3">
              <p className="muted text-sm">
                {groups.filter((group) => group.recorded).length.toLocaleString()} different{" "}
                {hardwareComponents.find((entry) => entry.value === component)?.label.toLowerCase()}{" "}
                values across {computers.length.toLocaleString()} PCs
              </p>
            </div>
            <ul className="directory-list">
              {groups.map((group) => (
                <li
                  key={group.value}
                  className={`directory-row ${group.recorded ? "" : "is-unrecorded"}`}
                >
                  <div className="directory-main">
                    <h2 className="directory-value">{group.value}</h2>
                    <p className="muted text-sm">
                      {plural(group.count, "PC")}
                      {group.recorded ? "" : " · add them on the PC's page"}
                    </p>
                    <span
                      className="directory-share"
                      aria-hidden="true"
                      style={{ "--share": group.count / computers.length } as CSSProperties}
                    />
                  </div>
                  <PcChips pcs={group.pcs} />
                </li>
              ))}
            </ul>
          </section>
        ) : (
          <section className="card overflow-hidden rounded-lg" aria-label="PCs and their hardware">
            <div className="divider border-b px-5 py-3">
              <p className="muted text-sm">
                {plural(computers.length, "PC")}
                {pageOf(currentPage, totalPages)}
              </p>
            </div>
            <div className="record-table overflow-x-auto">
              <table className="pc-table w-full">
                <thead>
                  <tr className="table-heading divider border-b">
                    {["PC", "Status", "Processor", "Memory", "Storage", "Graphics", "System"].map(
                      (heading) => (
                        <th key={heading} scope="col">
                          {heading}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody>
                  {pagePcs.map((entry) => (
                    <tr
                      key={entry.pc.id}
                      data-inventory-row-url={`/dashboard/inventory/${entry.pc.id}`}
                      data-status={entry.status}
                      tabIndex={0}
                      aria-label={`Open ${entry.pc.name}`}
                      className="table-row cursor-pointer border-b align-top last:border-0 focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--accent)]"
                    >
                      <td className="px-5 py-4 text-sm">
                        <Link
                          href={`/dashboard/inventory/${entry.pc.id}`}
                          className="accent-link font-semibold"
                        >
                          {entry.pc.name}
                        </Link>
                        <div className="muted asset-code mt-1 whitespace-nowrap text-xs">
                          {entry.pc.assetTag ?? "No asset tag"}
                        </div>
                        <div className="muted mt-1 text-xs">{entry.pc.room}</div>
                      </td>
                      <td className="px-5 py-4" data-label="Status">
                        <span className={inventoryStatusClass(entry.status)}>
                          {inventoryStatusLabel(entry.status)}
                        </span>
                      </td>
                      {(["processor", "memory", "storage", "graphics", "os"] as const).map(
                        (key) => {
                          const value = componentValue(entry, key);
                          return (
                            <td
                              key={key}
                              data-label={componentLabels[key]}
                              className={`px-5 py-4 text-sm ${key === "memory" || key === "storage" ? "whitespace-nowrap" : ""}`}
                            >
                              {value ?? <span className="muted">Not recorded</span>}
                            </td>
                          );
                        },
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pager
              label="Hardware"
              currentPage={currentPage}
              totalPages={totalPages}
              hrefForPage={hrefForPage}
            />
          </section>
        )}
      </div>
    </div>
  );
}
