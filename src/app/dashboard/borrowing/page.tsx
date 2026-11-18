import Link from "next/link";

import { EmptyState } from "@/app/components/empty-state";
import { ClearFiltersButton, FilterForm } from "@/app/components/filter-form";
import { OptimisticStatus } from "@/app/components/optimistic-state";
import { PageHeader } from "@/app/components/page-header";
import { Pager } from "@/app/components/pager";

import { borrowStatusLabel } from "@/lib/borrow-status";
import { requireInventoryManagementPageAccess } from "@/lib/inventory-auth";
import { personName } from "@/lib/person";
import { plural } from "@/lib/plural";
import { formatReportDateTime } from "@/lib/reports/format";
import { firstParam, pageParam, textParam } from "@/lib/search-params";
import { prisma } from "@/prisma";

import { BorrowingActions } from "./borrowing-actions-panel";
import { BorrowSchedule, BorrowerDetails, inventoryAvailabilityLabel } from "./borrowing-details";
import {
  borrowRequestWhere,
  borrowingListTiers,
  dueTodayFilter,
  isBorrowStatus,
  isDueTodayFilter,
  isOverdue,
  isOnLoanFilter,
  isOverdueFilter,
  lapsedLabel,
  onLoanFilter,
  overdueFilter,
  pageLink,
  pageSize,
  reportHref,
  statuses,
  type BorrowingRecord,
  type SearchParams,
} from "./borrowing-query";

export const dynamic = "force-dynamic";
export const metadata = { title: "Borrowing · CEIT Inventory" };

export default async function BorrowingPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requireInventoryManagementPageAccess();
  const search = await searchParams;
  const where = borrowRequestWhere(search);
  const filtered = (["q", "status", "type", "from", "to"] as const).some((key) =>
    firstParam(search[key])?.trim(),
  );
  const requestedPage = pageParam(search.page);
  let databaseError = false;
  let requests: BorrowingRecord[] = [];
  let totalRecords = 0;
  let currentPage = requestedPage;
  const tierWhere = borrowingListTiers.map((tier) => ({
    AND: [where, { status: { in: tier } }],
  }));
  // page across the groups in order
  const loadPage = async (page: number, tierCounts: number[]) => {
    let skip = (page - 1) * pageSize;
    const rows: BorrowingRecord[] = [];
    for (const [index, count] of tierCounts.entries()) {
      if (rows.length === pageSize) {
        break;
      }
      if (skip >= count) {
        skip -= count;
        continue;
      }
      rows.push(
        ...(await prisma.borrowRequest.findMany({
          where: tierWhere[index],
          include: {
            inventoryItem: {
              select: { assetTag: true, id: true, name: true, quantity: true, status: true },
            },
          },
          orderBy: [{ requestedAt: "desc" }, { id: "desc" }],
          skip,
          take: pageSize - rows.length,
        })),
      );
      skip = 0;
    }
    return rows;
  };

  try {
    const tierCounts = await Promise.all(
      tierWhere.map((tier) => prisma.borrowRequest.count({ where: tier })),
    );
    totalRecords = tierCounts.reduce((total, count) => total + count, 0);
    const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));
    currentPage = Math.min(requestedPage, totalPages);
    requests = await loadPage(currentPage, tierCounts);
  } catch (error) {
    console.error("Unable to load borrowing requests", error);
    databaseError = true;
  }

  const totalPages = Math.max(1, Math.ceil(totalRecords / pageSize));

  return (
    <div className="page borrowing-page">
      <div className="page-inner space-y-6">
        <PageHeader
          title="Borrowing"
          description="Requests, reservations, checkouts and returns."
        />

        <FilterForm className="filter-spread card rounded-lg p-4" label="Borrowing request filters">
          <label>
            <span className="field-label">Search</span>
            <input
              type="search"
              enterKeyHint="search"
              aria-keyshortcuts="/"
              name="q"
              defaultValue={textParam(search.q)}
              maxLength={120}
              className="field mt-2 w-full"
              placeholder="Name, student no., item or tag"
            />
          </label>
          <label>
            <span className="field-label">Request status</span>
            <select
              name="status"
              defaultValue={
                isBorrowStatus(search.status) ||
                isOverdueFilter(search.status) ||
                isDueTodayFilter(search.status) ||
                isOnLoanFilter(search.status)
                  ? firstParam(search.status)
                  : ""
              }
              className="field mt-2 w-full"
            >
              <option value="">Any status</option>
              <option value={onLoanFilter}>On loan (out now)</option>
              <option value={overdueFilter}>Overdue (past return time)</option>
              <option value={dueTodayFilter}>Due back today</option>
              {statuses.map((status) => (
                <option key={status} value={status}>
                  {borrowStatusLabel(status)}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className="field-label">Kind</span>
            <select
              name="type"
              defaultValue={
                firstParam(search.type) === "reservation" || firstParam(search.type) === "now"
                  ? firstParam(search.type)
                  : ""
              }
              className="field mt-2 w-full"
            >
              <option value="">Any kind</option>
              <option value="reservation">Reservations</option>
              <option value="now">Borrow now</option>
            </select>
          </label>
          <label>
            <span className="field-label">Requested from</span>
            <input
              type="date"
              name="from"
              defaultValue={textParam(search.from)}
              className="field mt-2 w-full"
            />
          </label>
          <label>
            <span className="field-label">Requested to</span>
            <input
              type="date"
              name="to"
              defaultValue={textParam(search.to)}
              className="field mt-2 w-full"
            />
          </label>
          <div className="flex flex-wrap items-center gap-4 sm:col-span-2 xl:col-span-5">
            <ClearFiltersButton className="secondary-button">Clear all filters</ClearFiltersButton>
            <Link href={reportHref(search)} className="secondary-button">
              Open as report
            </Link>
          </div>
        </FilterForm>

        {databaseError ? (
          <div className="notice rounded-lg px-5 py-4 text-sm" role="alert">
            Couldn&apos;t load borrowing requests.
          </div>
        ) : requests.length === 0 ? (
          filtered ? (
            <EmptyState
              title="No requests match these filters."
              action={
                <Link href="/dashboard/borrowing" className="accent-link font-semibold">
                  Clear all filters
                </Link>
              }
            />
          ) : (
            <EmptyState title="No borrowing requests yet.">
              Students send them by scanning the QR label on an item.
            </EmptyState>
          )
        ) : (
          <section className="card overflow-hidden rounded-lg" aria-label="Borrowing requests">
            <div className="divider border-b px-5 py-3">
              <p className="muted text-sm">
                {plural(totalRecords, "request")} · Page {currentPage} of {totalPages}
              </p>
            </div>

            <div className="request-list">
              {requests.map((request) => {
                const overdue = isOverdue(request);
                const lapsed = lapsedLabel(request);
                return (
                  <article
                    key={request.id}
                    className="request-card"
                    data-status={request.status}
                    data-overdue={overdue ? "" : undefined}
                  >
                    <header className="request-card-head">
                      <div className="min-w-0">
                        <Link
                          href={`/dashboard/inventory/${request.inventoryItem.id}`}
                          className="accent-link text-base font-semibold"
                        >
                          {request.inventoryItem.name}
                        </Link>
                        <p className="muted mt-1 text-sm">
                          <span className="asset-code">
                            {request.inventoryItem.assetTag ?? "No asset tag"}
                          </span>{" "}
                          · {inventoryAvailabilityLabel(request.inventoryItem)}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center justify-end gap-2">
                        {overdue ? (
                          <span className="status-pill status-pill-critical rounded-md px-2.5 py-1 text-xs font-semibold">
                            Overdue
                          </span>
                        ) : null}
                        {lapsed ? (
                          <span className="status-pill status-pill-pending rounded-md px-2.5 py-1 text-xs font-semibold">
                            {lapsed}
                          </span>
                        ) : null}
                        <OptimisticStatus
                          entity={`borrow:${request.id}`}
                          value={request.status}
                          kind="borrowing"
                        />
                      </div>
                    </header>

                    <div className="request-card-grid">
                      <section aria-label="Borrower">
                        <p className="request-label">Borrower</p>
                        <BorrowerDetails request={request} />
                      </section>
                      <section aria-label="Request">
                        <p className="request-label">Request</p>
                        {request.requestedQuantity > 1 ? (
                          <p className="text-sm">{request.requestedQuantity} units requested</p>
                        ) : null}
                        <BorrowSchedule request={request} />
                        <p className="muted mt-2 whitespace-pre-wrap text-sm leading-6">
                          {request.purpose}
                        </p>
                        {request.staffNotes ? (
                          <p className="muted mt-2 whitespace-pre-wrap text-sm leading-6">
                            Staff: {request.staffNotes}
                          </p>
                        ) : null}
                        {request.returnRequestNotes ? (
                          <p className="muted mt-2 whitespace-pre-wrap text-sm leading-6">
                            Borrower return note: {request.returnRequestNotes}
                          </p>
                        ) : null}
                      </section>
                      <section aria-label="History">
                        <p className="request-label">History</p>
                        <ul className="request-history">
                          <li>Requested {formatReportDateTime(request.requestedAt)}</li>
                          {request.returnRequestedAt ? (
                            <li>
                              Return requested {formatReportDateTime(request.returnRequestedAt)}
                            </li>
                          ) : null}
                          {request.processedByName ? (
                            <li>
                              Processed by {personName(request.processedByName)}
                              {request.processedAt
                                ? ` · ${formatReportDateTime(request.processedAt)}`
                                : ""}
                            </li>
                          ) : null}
                          {request.returnedByName ? (
                            <li>
                              Returned by {personName(request.returnedByName)}
                              {request.returnedAt
                                ? ` · ${formatReportDateTime(request.returnedAt)}`
                                : ""}
                            </li>
                          ) : null}
                          {request.remindedAt ? (
                            <li>Reminded {formatReportDateTime(request.remindedAt)}</li>
                          ) : null}
                        </ul>
                      </section>
                    </div>

                    <footer className="request-card-actions">
                      <BorrowingActions request={request} />
                    </footer>
                  </article>
                );
              })}
            </div>

            <Pager
              label="Borrowing request"
              currentPage={currentPage}
              totalPages={totalPages}
              hrefForPage={(page) => pageLink(search, page)}
            />
          </section>
        )}
      </div>
    </div>
  );
}
