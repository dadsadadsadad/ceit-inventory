import { canBorrowInventoryStatus } from "@/lib/borrow-availability";
import { inventoryStatusLabel } from "@/lib/inventory-status";
import { personName } from "@/lib/person";
import { formatReportDateTime } from "@/lib/reports/format";

import { isOverdue, type BorrowingRecord } from "./borrowing-query";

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
      <p className="muted">
        {request.studentNumber} · {request.contact}
      </p>
    </div>
  );
}

export function BorrowSchedule({ request }: { request: BorrowingRecord }) {
  const overdue = isOverdue(request);
  return (
    <div className="space-y-1 text-sm">
      <p className="font-semibold">{request.isReservation ? "Reservation" : "Borrow now"}</p>
      <p className="muted">Pickup: {formatReportDateTime(request.startsAt)}</p>
      <p className={overdue ? "text-[var(--status-critical)] font-semibold" : "muted"}>
        Return: {formatReportDateTime(request.expectedReturnDate)}
        {overdue ? " · Overdue" : ""}
      </p>
    </div>
  );
}

// one step of the request, left out until it happens
export function HistoryLine({
  at,
  by,
  label,
}: {
  at: Date | null;
  by?: string | null;
  label: string;
}) {
  const person = personName(by);
  if (!at && !person) {
    return null;
  }
  return (
    <li>
      {label}
      {person ? ` by ${person}` : ""}
      {at ? ` ${person ? "· " : ""}${formatReportDateTime(at)}` : ""}
    </li>
  );
}
