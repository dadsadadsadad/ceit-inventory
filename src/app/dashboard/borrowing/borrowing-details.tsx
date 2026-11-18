import { canBorrowInventoryStatus } from "@/lib/borrow-availability";
import { borrowStatus } from "@/lib/borrow-status";
import { inventoryStatusLabel } from "@/lib/inventory-status";
import { personName } from "@/lib/person";
import { formatReportDateTime } from "@/lib/reports/format";

import type { BorrowingRecord } from "./borrowing-query";

export function inventoryAvailabilityLabel(item: BorrowingRecord["inventoryItem"]) {
  if (item.status === "DEPLOYED") {
    return "Checked out";
  }
  if (!canBorrowInventoryStatus(item.status)) {
    return inventoryStatusLabel(item.status);
  }
  return `${item.quantity} available`;
}

export function BorrowerDetails({ request }: { request: BorrowingRecord }) {
  return (
    <div className="space-y-1 text-sm">
      <p className="font-semibold">{request.borrowerName}</p>
      <p className="muted">{request.studentNumber}</p>
      <p className="muted">{request.contact}</p>
    </div>
  );
}

export function BorrowSchedule({ request }: { request: BorrowingRecord }) {
  const overdue =
    [borrowStatus.BORROWED, borrowStatus.RETURN_REQUESTED].some(
      (status) => status === request.status,
    ) && request.expectedReturnDate < new Date();
  return (
    <div className="mt-2 space-y-1 text-xs leading-5">
      <p className="font-semibold">{request.isReservation ? "Reservation" : "Borrow now"}</p>
      <p className="muted">Pickup: {formatReportDateTime(request.startsAt)}</p>
      <p className={overdue ? "text-[var(--status-critical)] font-semibold" : "muted"}>
        Return: {formatReportDateTime(request.expectedReturnDate)}
        {overdue ? " · Overdue" : ""}
      </p>
      {request.approvedAt ? (
        <p className="muted">
          Approved
          {personName(request.approvedByName)
            ? ` by ${personName(request.approvedByName)}`
            : ""} · {formatReportDateTime(request.approvedAt)}
        </p>
      ) : null}
      {request.cancelledAt ? (
        <p className="muted">Cancelled {formatReportDateTime(request.cancelledAt)}</p>
      ) : null}
    </div>
  );
}
