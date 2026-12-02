import type { BorrowStatus, Prisma } from "@prisma/client";

import { borrowPolicyFromEnvironment } from "@/lib/borrow-policy";
import { isHoldLapsed } from "@/lib/borrow-schedule";
import { borrowStatus, borrowStatuses } from "@/lib/borrow-status";
import { dueTodayWhere, outLoanStatuses } from "@/lib/loan-due";
import { borrowSearchWhere } from "@/lib/record-search";
import { lenientDateRange, reportDateFilter } from "@/lib/report-export-filters";
import { filledParams, firstParam, linkTo, textParam, type RawParam } from "@/lib/search-params";
import { searchTerms } from "@/lib/search-terms";

export const pageSize = 25;

export type SearchParams = {
  from?: RawParam;
  page?: RawParam;
  q?: RawParam;
  status?: RawParam;
  to?: RawParam;
  type?: RawParam;
};
export type BorrowingRecord = Prisma.BorrowRequestGetPayload<{
  include: {
    inventoryItem: {
      select: { assetTag: true; id: true; name: true; quantity: true; status: true };
    };
  };
}>;

export const statuses = borrowStatuses;

function isBorrowStatus(value?: string | string[]): value is BorrowStatus {
  const candidate = firstParam(value);
  return Boolean(candidate && statuses.includes(candidate as BorrowStatus));
}

// overdue isn't a status, it's borrowed + past the return time
export const overdueFilter = "OVERDUE";

function isOverdueFilter(value?: string | string[]) {
  return firstParam(value) === overdueFilter;
}

// due later today
export const dueTodayFilter = "DUE_TODAY";

function isDueTodayFilter(value?: string | string[]) {
  return firstParam(value) === dueTodayFilter;
}

// out right now, return requested or not
export const onLoanFilter = "ON_LOAN";

function isOnLoanFilter(value?: string | string[]) {
  return firstParam(value) === onLoanFilter;
}

// sort order: waiting on staff, then in progress, then history, newest first in each
export const borrowingListTiers: BorrowStatus[][] = [
  [borrowStatus.REQUESTED, borrowStatus.RETURN_REQUESTED],
  [borrowStatus.BORROWED, borrowStatus.RESERVED],
  [borrowStatus.RETURNED, borrowStatus.DECLINED, borrowStatus.CANCELLED],
];

// why a pending/reserved request stopped holding the item
export function lapsedLabel(request: BorrowingRecord, now = new Date()) {
  if (!isHoldLapsed(request, now, borrowPolicyFromEnvironment())) {
    return null;
  }
  return request.status === borrowStatus.RESERVED ? "Pickup missed" : "Not handled in time";
}

export function isOverdue(request: BorrowingRecord, now = new Date()) {
  return outLoanStatuses.includes(request.status) && request.expectedReturnDate < now;
}

export function borrowRequestWhere(search: SearchParams): Prisma.BorrowRequestWhereInput {
  const query = textParam(search.q);
  const where: Prisma.BorrowRequestWhereInput = {};
  if (isBorrowStatus(search.status)) {
    where.status = firstParam(search.status) as BorrowStatus;
  } else if (isOverdueFilter(search.status)) {
    where.status = { in: outLoanStatuses };
    where.expectedReturnDate = { lt: new Date() };
  } else if (isDueTodayFilter(search.status)) {
    Object.assign(where, dueTodayWhere());
  } else if (isOnLoanFilter(search.status)) {
    where.status = { in: outLoanStatuses };
  }
  const terms = searchTerms(query);
  if (terms.length) {
    where.AND = borrowSearchWhere(query);
  }
  const requested = reportDateFilter(
    lenientDateRange(textParam(search.from), textParam(search.to)),
  );
  if (requested) {
    where.requestedAt = requested;
  }
  const type = firstParam(search.type);
  if (type === "reservation" || type === "now") {
    where.isReservation = type === "reservation";
  }
  return where;
}

export function pageLink(search: SearchParams, page: number) {
  const status = firstParam(search.status);
  const type = firstParam(search.type);
  return linkTo(
    "/dashboard/borrowing",
    filledParams({
      q: textParam(search.q),
      status:
        isBorrowStatus(status) ||
        isOverdueFilter(status) ||
        isDueTodayFilter(status) ||
        isOnLoanFilter(status)
          ? status
          : "",
      from: textParam(search.from),
      to: textParam(search.to),
      type: type === "reservation" || type === "now" ? type : "",
      page: page > 1 ? String(page) : "",
    }),
  );
}

export function reportHref(search: SearchParams) {
  const status = firstParam(search.status);
  return linkTo(
    "/dashboard/reports",
    filledParams({
      kind: "borrowing",
      borrowingState: status
        ? (reportStates as Record<string, string | undefined>)[status]
        : undefined,
      q: textParam(search.q),
      from: textParam(search.from),
      to: textParam(search.to),
      generate: "1",
    }),
  );
}

const reportStates = {
  [overdueFilter]: "overdue",
  [dueTodayFilter]: "due-today",
  [onLoanFilter]: "currently-borrowed",
  REQUESTED: "requested",
  RESERVED: "reserved",
  BORROWED: "currently-borrowed",
  RETURN_REQUESTED: "currently-borrowed",
  RETURNED: "returned",
  DECLINED: "declined",
  CANCELLED: "cancelled",
} satisfies Record<BorrowStatus, string> & Record<string, string>;
