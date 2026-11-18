import { EmptyState } from "@/app/components/empty-state";
import { PageHeader } from "@/app/components/page-header";
import { Pager } from "@/app/components/pager";

import {
  auditTrailSearchParams,
  auditTrailWhere,
  parseAuditTrailFilters,
  type AuditTrailFilters,
} from "@/lib/audit-trail";
import { requireInventoryManagementPageAccess } from "@/lib/inventory-auth";
import { plural } from "@/lib/plural";
import { firstParam, pageParam, type RawParam } from "@/lib/search-params";
import { prisma } from "@/prisma";

import { AuditEventList, type ActivityEvent } from "./audit-event-list";
import { AuditFilters } from "./audit-filters";

export const dynamic = "force-dynamic";
export const metadata = { title: "Audit trail · CEIT Inventory" };

type SearchParams = Record<string, RawParam>;

const pageSize = 40;

function searchParameters(search: SearchParams) {
  const parameters = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    const selected = firstParam(value);
    if (selected) {
      parameters.set(key, selected);
    }
  }
  return parameters;
}

function pageLink(filters: AuditTrailFilters, page: number) {
  const query = auditTrailSearchParams(filters, page).toString();
  return query ? `/dashboard/activity?${query}` : "/dashboard/activity";
}

export default async function AuditTrailPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requireInventoryManagementPageAccess();
  const search = await searchParams;
  const requestedPage = pageParam(search.page);
  let filters: AuditTrailFilters;
  let filterError: string | null = null;

  try {
    filters = parseAuditTrailFilters(searchParameters(search));
  } catch (error) {
    filterError = error instanceof Error ? error.message : "Invalid filters.";
    filters = parseAuditTrailFilters(new URLSearchParams());
  }

  const where = auditTrailWhere(filters);
  let databaseError = false;
  let totalRecords = 0;
  let currentPage = requestedPage;
  let activity: ActivityEvent[] = [];
  const loadPage = (page: number) =>
    prisma.inventoryAudit.findMany({
      where,
      include: { item: { select: { assetTag: true, id: true, name: true } } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

  try {
    const [requestedRows, count] = await Promise.all([
      loadPage(requestedPage),
      prisma.inventoryAudit.count({ where }),
    ]);
    totalRecords = count;
    const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
    currentPage = Math.min(requestedPage, totalPages);
    activity = currentPage === requestedPage ? requestedRows : await loadPage(currentPage);
  } catch (error) {
    console.error("Unable to load audit trail", error);
    databaseError = true;
  }

  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
  const exportParams = auditTrailSearchParams(filters);
  exportParams.set("kind", "activity");
  const exportHref = `/dashboard/reports/export?${exportParams.toString()}`;
  const pdfExportHref = `/dashboard/reports/export/pdf?${exportParams.toString()}`;
  const printHref = `/dashboard/reports?${exportParams.toString()}&generate=1`;

  return (
    <div className="page activity-page">
      <div className="page-inner space-y-6">
        <PageHeader
          title="Audit trail"
          description="Who changed what and when. Scans, prints and sign-ins are under Routine."
          actions={
            <details className="secondary-actions">
              <summary className="secondary-button">Export this view</summary>
              <div className="secondary-actions-menu">
                <a href={printHref}>Open to print</a>
                <a href={pdfExportHref}>Export PDF</a>
                <a href={exportHref}>Export CSV</a>
              </div>
            </details>
          }
        />

        <AuditFilters filters={filters} />

        {filterError ? (
          <div className="notice rounded-lg px-5 py-4 text-sm" role="alert">
            {filterError} Showing the default view.
          </div>
        ) : null}

        {databaseError ? (
          <div className="notice rounded-lg px-5 py-4 text-sm" role="alert">
            Couldn&apos;t load the audit trail.
          </div>
        ) : activity.length === 0 ? (
          <EmptyState title="Nothing recorded for this view.">
            Try another kind of activity or a wider date range.
          </EmptyState>
        ) : (
          <section className="card overflow-hidden rounded-lg" aria-label="Audit events">
            <div className="divider flex flex-wrap items-center justify-between gap-2 border-b px-5 py-3">
              <p className="muted text-sm">
                {plural(totalRecords, "event")}
                {totalPages > 1 ? ` · Page ${currentPage} of ${totalPages}` : ""}
              </p>
            </div>
            <AuditEventList events={activity} />
            <Pager
              label="Audit trail"
              currentPage={currentPage}
              totalPages={totalPages}
              hrefForPage={(page) => pageLink(filters, page)}
            />
          </section>
        )}
      </div>
    </div>
  );
}
