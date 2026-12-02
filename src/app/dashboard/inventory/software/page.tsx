import Link from "next/link";

import { EmptyState } from "@/app/components/empty-state";
import {
  CheckField,
  FilterFooter,
  RoomField,
  SearchField,
  SelectField,
} from "@/app/components/filter-fields";
import { FilterForm } from "@/app/components/filter-form";
import { PageHeader } from "@/app/components/page-header";
import { Pager } from "@/app/components/pager";

import {
  groupSoftware,
  isLicenseFilter,
  licenseFilterLabels,
  licenseFilters,
  licenseState,
  licenseStateLabel,
  sortSoftwareGroups,
  type LicenseState,
  type SoftwareGroup,
  type SoftwareSort,
} from "@/lib/computer-directory";
import { loadSoftware } from "@/lib/computer-queries";
import { isUuid } from "@/lib/ids";
import { canManageInventory, requireInventoryAccess } from "@/lib/inventory-auth";
import { pageOf } from "@/lib/pagination";
import { plural } from "@/lib/plural";
import { loadRooms } from "@/lib/record-options";
import { formatReportDay } from "@/lib/reports/format";
import {
  filledParams,
  firstParam,
  linkTo,
  pageParam,
  textParam,
  type RawParam,
} from "@/lib/search-params";

import { InventoryTabs } from "../inventory-tabs";
import { PcChips } from "../pc-chips";
import { PcPageActions } from "../pc-page-actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Software · CEIT Inventory" };

const pageSize = 20;
const sorts: { label: string; value: SoftwareSort }[] = [
  { value: "name", label: "Name" },
  { value: "installs", label: "Most installed" },
  { value: "expiry", label: "License expiry" },
];
const licenseOptions = licenseFilters.map((value) => ({
  label: licenseFilterLabels[value],
  value,
}));

type SearchParams = {
  license?: RawParam;
  location?: RawParam;
  page?: RawParam;
  q?: RawParam;
  retired?: RawParam;
  sort?: RawParam;
};

const stateClass: Record<LicenseState, string> = {
  expired: "status-pill status-pill-critical",
  expiring: "status-pill status-pill-pending",
  valid: "status-pill status-pill-positive",
  none: "status-pill",
};

function LicensePill({ group, now }: { group: SoftwareGroup; now: Date }) {
  if (group.state === "none") {
    return <span className="muted text-sm">No license date</span>;
  }
  return (
    <span className={stateClass[group.state]}>
      {group.state === "expired" || group.state === "expiring" ? (
        `${licenseStateLabel(group.state)} · ${formatReportDay(group.soonestExpiry)}`
      ) : (
        <>
          Valid until {formatReportDay(group.soonestExpiry)}
          <span className="sr-only">
            {" "}
            ({licenseStateLabel(licenseState(group.soonestExpiry, now))})
          </span>
        </>
      )}
    </span>
  );
}

export default async function SoftwarePage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const canManage = canManageInventory((await requireInventoryAccess()).role);
  const raw = await searchParams;
  const now = new Date();
  const q = textParam(raw.q);
  const locationParam = firstParam(raw.location);
  const location = locationParam && isUuid(locationParam) ? locationParam : "";
  const licenseParam = firstParam(raw.license);
  const license = isLicenseFilter(licenseParam) ? licenseParam : undefined;
  const includeRetired = firstParam(raw.retired) === "1";
  const sortParam = firstParam(raw.sort);
  const sort = sorts.some((entry) => entry.value === sortParam)
    ? (sortParam as SoftwareSort)
    : "name";
  const requestedPage = pageParam(raw.page);

  const [rooms, loaded] = await Promise.all([
    loadRooms(),
    loadSoftware({ q, location, license, includeRetired }, now),
  ]);
  const groups = sortSoftwareGroups(groupSoftware(loaded.entries, now), sort);
  const totalPages = Math.max(1, Math.ceil(groups.length / pageSize));
  const currentPage = Math.min(requestedPage, totalPages);
  const pageGroups = groups.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  const expiring = groups.filter((group) => group.state === "expiring").length;
  const expired = groups.filter((group) => group.state === "expired").length;

  const filters = { q, location, license, retired: includeRetired ? "1" : "" };

  function href(overrides: { license?: string; page?: number } = {}) {
    return linkTo(
      "/dashboard/inventory/software",
      filledParams({
        ...filters,
        license: overrides.license ?? filters.license,
        sort: sort === "name" ? "" : sort,
        page: overrides.page && overrides.page > 1 ? String(overrides.page) : "",
      }),
    );
  }

  const reportLink = linkTo("/dashboard/reports", filledParams({ kind: "software", ...filters }));

  return (
    <div className="page directory-page">
      <div className="page-inner space-y-6">
        <PageHeader
          title="Software"
          description="Software across all PCs."
          actions={<PcPageActions canManage={canManage} location={location} />}
        />

        <InventoryTabs current="software" />

        <section className="directory-stats" aria-label="Software summary">
          <div>
            <span className="muted text-sm">Titles in this view</span>
            <strong>{groups.length.toLocaleString()}</strong>
          </div>
          <div>
            <span className="muted text-sm">Installations</span>
            <strong>{loaded.entries.length.toLocaleString()}</strong>
          </div>
          <div>
            <span className="muted text-sm">Licenses ending soon</span>
            <strong>
              {expiring ? (
                <Link href={href({ license: "expiring" })} className="accent-link">
                  {expiring.toLocaleString()}
                </Link>
              ) : (
                0
              )}
            </strong>
          </div>
          <div>
            <span className="muted text-sm">Licenses expired</span>
            <strong>
              {expired ? (
                <Link href={href({ license: "expired" })} className="accent-link">
                  {expired.toLocaleString()}
                </Link>
              ) : (
                0
              )}
            </strong>
          </div>
        </section>

        <FilterForm label="Software filters" className="filter-bar card rounded-lg">
          <SearchField value={q} placeholder="Software, PC or room" />
          <RoomField rooms={rooms} value={location} />
          <SelectField
            blank="Any license"
            label="License"
            name="license"
            options={licenseOptions}
            value={license}
          />
          <SelectField label="Sort by" name="sort" options={sorts} value={sort} />
          <FilterFooter report={reportLink}>
            <CheckField
              name="retired"
              label="Include retired and lost PCs"
              checked={includeRetired}
            />
          </FilterFooter>
        </FilterForm>

        {loaded.truncated ? (
          <p className="notice rounded-lg px-4 py-3 text-sm" role="status">
            Only the first {loaded.entries.length.toLocaleString()} installs shown. Narrow the
            search to see more.
          </p>
        ) : null}

        {groups.length === 0 ? (
          <EmptyState
            title={
              q || location || license ? "No software matches these filters." : "No software yet."
            }
          >
            {q || location || license ? null : "Add software on a PC's page to see it here."}
          </EmptyState>
        ) : (
          <section className="card overflow-hidden rounded-lg" aria-label="Installed software">
            <div className="divider border-b px-5 py-3">
              <p className="muted text-sm">
                {plural(groups.length, "title")}
                {pageOf(currentPage, totalPages)}
              </p>
            </div>
            <ul className="directory-list">
              {pageGroups.map((group) => (
                <li key={group.name.toLowerCase()} className="directory-row">
                  <div className="directory-main">
                    <h2 className="directory-value">{group.name}</h2>
                    <p className="muted text-sm">
                      {plural(group.installs.length, "PC")} ·{" "}
                      {group.versions.length === 1
                        ? `Version ${group.versions[0].version}`
                        : `${group.versions.length} versions`}{" "}
                      · {plural(group.rooms.length, "room")}
                    </p>
                    <div className="mt-2">
                      <LicensePill group={group} now={now} />
                    </div>
                  </div>
                  <div className="directory-pcs">
                    <PcChips pcs={group.installs.map((install) => install.pc)} />
                    <details className="directory-details mt-3">
                      <summary className="accent-link cursor-pointer text-sm font-semibold">
                        Versions and licenses
                      </summary>
                      <ul className="install-list mt-3">
                        {group.installs.map((install) => (
                          <li key={install.pc.id}>
                            <p className="text-sm">
                              <Link
                                href={`/dashboard/inventory/${install.pc.id}`}
                                className="accent-link font-semibold"
                              >
                                {install.pc.name}
                              </Link>
                              <span className="muted"> · {install.pc.room}</span>
                            </p>
                            <p className="muted mt-1 text-sm">
                              {install.version ? `Version ${install.version}` : "No version"}
                              {install.installedAt
                                ? ` · Installed ${formatReportDay(install.installedAt)}`
                                : ""}
                              {" · "}
                              {install.isLicensed === true
                                ? "Licensed"
                                : install.isLicensed === false
                                  ? "Free or not licensed"
                                  : "License not set"}
                            </p>
                            {install.licenseExpiresAt ? (
                              <div className="mt-1.5 flex flex-wrap gap-2">
                                <span
                                  className={
                                    stateClass[licenseState(install.licenseExpiresAt, now)]
                                  }
                                >
                                  License ends {formatReportDay(install.licenseExpiresAt)}
                                </span>
                                {install.isLicensed === false ? (
                                  <span className="status-pill status-pill-pending">
                                    Marked not licensed but has an end date
                                  </span>
                                ) : null}
                              </div>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    </details>
                  </div>
                </li>
              ))}
            </ul>
            <Pager
              label="Software"
              currentPage={currentPage}
              totalPages={totalPages}
              hrefForPage={(page) => href({ page })}
            />
          </section>
        )}
      </div>
    </div>
  );
}
