import Link from "next/link";

import { EmptyState } from "@/app/components/empty-state";
import {
  DateField,
  FilterFooter,
  MoreFilters,
  SearchField,
  SelectField,
} from "@/app/components/filter-fields";
import { FilterForm } from "@/app/components/filter-form";
import { OptimisticStatus } from "@/app/components/optimistic-state";
import { PageHeader } from "@/app/components/page-header";
import { Pager } from "@/app/components/pager";

import { borrowStatusLabel } from "@/lib/borrow-status";
import { requireInventoryManagementPageAccess } from "@/lib/inventory-auth";
import { pageOf } from "@/lib/pagination";
import { plural } from "@/lib/plural";
import { firstParam, pageParam, textParam } from "@/lib/search-params";
import { prisma } from "@/prisma";

import { BorrowingActions } from "./borrowing-actions-panel";
import {
  BorrowerDetails,
  BorrowSchedule,
  HistoryLine,
  inventoryAvailabilityLabel,
} from "./borrowing-details";
import {
  borrowRequestWhere,
  borrowingListTiers,
  dueTodayFilter,
  isOverdue,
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

        <FilterForm className="filter-bar card rounded-lg" label="Borrowing request filters">
          <SearchField value={textParam(search.q)} placeholder="Name, student no., item or tag" />
          <SelectField
            blank="Any status"
            label="Request status"
            name="status"
            options={[
              { label: "On loan (out now)", value: onLoanFilter },
              { label: "Overdue (past return time)", value: overdueFilter },
              { label: "Due back today", value: dueTodayFilter },
              ...statuses.map((status) => ({ label: borrowStatusLabel(status), value: status })),
            ]}
            value={firstParam(search.status)}
          />
          <SelectField
            blank="Any kind"
            label="Kind"
            name="type"
            options={[
              { label: "Reservations", value: "reservation" },
              { label: "Borrow now", value: "now" },
            ]}
            value={firstParam(search.type)}
          />
          <FilterFooter report={reportHref(search)}>
            <MoreFilters open={Boolean(textParam(search.from) || textParam(search.to))}>
              <DateField label="Requested from" name="from" value={textParam(search.from)} />
              <DateField label="Requested to" name="to" value={textParam(search.to)} />
            </MoreFilters>
          </FilterFooter>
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
                {plural(totalRecords, "request")}
                {pageOf(currentPage, totalPages)}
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
                      <div className="flex flex-wrap items-center gap-2">
                        {overdue ? (
                          <span className="status-pill status-pill-critical">Overdue</span>
                        ) : null}
                        {lapsed ? (
                          <span className="status-pill status-pill-pending">{lapsed}</span>
                        ) : null}
                        <OptimisticStatus
                          entity={`borrow:${request.id}`}
                          value={request.status}
                          kind="borrowing"
                        />
                      </div>
                    </header>

                    <div className="request-card-grid">
                      <div>
                        <p className="request-label">Borrower</p>
                        <BorrowerDetails request={request} />
                      </div>
                      <div>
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
                      </div>
                      <div>
                        <p className="request-label">History</p>
                        <ul className="request-history">
                          <HistoryLine label="Requested" at={request.requestedAt} />
                          <HistoryLine
                            label="Approved"
                            at={request.approvedAt}
                            by={request.approvedByName}
                          />
                          <HistoryLine
                            label="Processed"
                            at={request.processedAt}
                            by={request.processedByName}
                          />
                          <HistoryLine label="Return requested" at={request.returnRequestedAt} />
                          <HistoryLine
                            label="Returned"
                            at={request.returnedAt}
                            by={request.returnedByName}
                          />
                          <HistoryLine label="Cancelled" at={request.cancelledAt} />
                          <HistoryLine label="Reminded" at={request.remindedAt} />
                        </ul>
                      </div>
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
