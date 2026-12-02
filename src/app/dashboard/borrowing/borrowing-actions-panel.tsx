import { FeedbackForm } from "@/app/components/feedback-form";
import { SubmitButton } from "@/app/components/submit-button";

import { borrowPolicyFromEnvironment } from "@/lib/borrow-policy";
import { isHoldLapsed, manilaDateTimeInput } from "@/lib/borrow-schedule";
import { borrowStatus } from "@/lib/borrow-status";
import { outLoanStatuses, reminderMessage } from "@/lib/loan-due";
import { formatManilaDate, hourMs, manilaCalendarDate } from "@/lib/manila-date";
import { formatReportDateTime } from "@/lib/reports/format";

import {
  approveReservation,
  cancelReservation,
  declineBorrowRequest,
  extendBorrowRequest,
  markBorrowed,
  returnBorrowRequest,
} from "./actions";
import { isOverdue, type BorrowingRecord } from "./borrowing-query";
import { ReminderControls } from "./reminder-controls";

function IdCheck({ id }: { id: string }) {
  return (
    <label className="id-check" htmlFor={id}>
      <input id={id} type="checkbox" name="idChecked" className="h-4 w-4" required />
      <span>School ID checked</span>
    </label>
  );
}

function NoteField({ label }: { label: string }) {
  return (
    <details className="note-field">
      <summary className="accent-link text-sm font-semibold">Add a note</summary>
      <input
        name="staffNotes"
        maxLength={2_000}
        aria-label={label}
        placeholder="Optional"
        className="field w-full py-2"
      />
    </details>
  );
}

function CloseRequest({
  action,
  label,
  noteLabel,
  pendingLabel,
  request,
  required,
  status,
  successMessage,
}: {
  action: typeof declineBorrowRequest;
  label: string;
  noteLabel: string;
  pendingLabel: string;
  request: BorrowingRecord;
  required?: boolean;
  status: "CANCELLED" | "DECLINED";
  successMessage?: string;
}) {
  return (
    <details className="section-disclosure">
      <summary className="accent-link text-sm font-semibold">{label}</summary>
      <FeedbackForm
        action={action}
        optimistic={{ entity: `borrow:${request.id}`, values: { status } }}
        successMessage={successMessage}
        className="request-action-form"
      >
        <input type="hidden" name="requestId" value={request.id} />
        <input
          required={required}
          name="staffNotes"
          maxLength={2_000}
          aria-label={noteLabel}
          placeholder={required ? "Reason" : "Reason (optional)"}
          className="field min-w-0 flex-1 py-2"
        />
        <SubmitButton pendingLabel={pendingLabel} className="danger-button px-3 py-2">
          {label}
        </SubmitButton>
      </FeedbackForm>
    </details>
  );
}

export function BorrowingActions({ request }: { request: BorrowingRecord }) {
  const now = new Date();
  const expired = request.expectedReturnDate <= now;
  const lapsed = isHoldLapsed(request, now, borrowPolicyFromEnvironment());
  if (request.status === borrowStatus.RESERVED) {
    return (
      <div className="request-actions">
        {expired ? (
          <p className="muted text-sm">Pickup time passed. Cancel this reservation to close it.</p>
        ) : request.startsAt > now &&
          manilaCalendarDate(request.startsAt) !== manilaCalendarDate(now) ? (
          <p className="muted text-sm">
            Check-out opens on the pickup day,{" "}
            {formatManilaDate(request.startsAt, { month: "short", day: "numeric" })}.
          </p>
        ) : (
          <>
            {lapsed ? (
              <p className="muted text-sm">
                Pickup was missed. Check it out if they showed up late, or cancel it.
              </p>
            ) : null}
            <FeedbackForm
              action={markBorrowed}
              optimistic={{ entity: `borrow:${request.id}`, values: { status: "BORROWED" } }}
              successMessage="Equipment checked out."
              className="request-action-form"
            >
              <input type="hidden" name="requestId" value={request.id} />
              <IdCheck id={`id-check-${request.id}`} />
              <SubmitButton pendingLabel="Checking out..." className="primary-button px-3 py-2">
                Check out equipment
              </SubmitButton>
            </FeedbackForm>
          </>
        )}
        <CloseRequest
          action={cancelReservation}
          label="Cancel reservation"
          noteLabel="Cancellation reason"
          pendingLabel="Cancelling..."
          request={request}
          required
          status="CANCELLED"
          successMessage="Reservation cancelled."
        />
      </div>
    );
  }
  if (request.status === borrowStatus.REQUESTED) {
    return (
      <div className="request-actions">
        <FeedbackForm
          action={request.isReservation ? approveReservation : markBorrowed}
          optimistic={{
            entity: `borrow:${request.id}`,
            values: { status: request.isReservation ? "RESERVED" : "BORROWED" },
          }}
          successMessage={
            request.isReservation ? "Reservation approved." : "Equipment checked out."
          }
          className="request-action-form"
        >
          <input type="hidden" name="requestId" value={request.id} />
          {request.isReservation ? null : <IdCheck id={`id-check-${request.id}`} />}
          <SubmitButton
            disabled={expired || lapsed}
            pendingLabel={request.isReservation ? "Approving..." : "Checking out..."}
            className="primary-button px-3 py-2"
          >
            {expired
              ? "Request expired"
              : lapsed
                ? "Not handled in time"
                : request.isReservation
                  ? "Approve reservation"
                  : "Check out equipment"}
          </SubmitButton>
          <NoteField label="Approval note" />
        </FeedbackForm>
        <CloseRequest
          action={declineBorrowRequest}
          label="Decline request"
          noteLabel="Decline note"
          pendingLabel="Declining..."
          request={request}
          status="DECLINED"
        />
      </div>
    );
  }

  if (outLoanStatuses.includes(request.status)) {
    const suggestedReturn = new Date(
      Math.max(request.expectedReturnDate.getTime(), now.getTime()) + 24 * hourMs,
    );
    // show the reminder from a day before it's due
    const dueSoon = request.expectedReturnDate.getTime() - now.getTime() < 24 * hourMs;
    return (
      <div className="request-actions">
        <FeedbackForm
          action={returnBorrowRequest}
          optimistic={{ entity: `borrow:${request.id}`, values: { status: "RETURNED" } }}
          className="request-action-form"
        >
          <input type="hidden" name="requestId" value={request.id} />
          <SubmitButton pendingLabel="Recording..." className="secondary-button px-3 py-2">
            {request.status === borrowStatus.RETURN_REQUESTED
              ? "Confirm returned"
              : "Mark returned"}
          </SubmitButton>
          <NoteField label="Return note" />
        </FeedbackForm>
        {dueSoon && request.status === borrowStatus.BORROWED ? (
          <ReminderControls
            requestId={request.id}
            contact={request.contact}
            remindedLabel={
              request.remindedAt ? `reminded ${formatReportDateTime(request.remindedAt)}` : null
            }
            message={reminderMessage({
              borrowerName: request.borrowerName,
              dueAt: request.expectedReturnDate,
              itemName: request.inventoryItem.name,
              late: isOverdue(request, now),
            })}
          />
        ) : null}
        <details className="section-disclosure">
          <summary className="accent-link cursor-pointer text-sm font-semibold">
            {request.status === borrowStatus.RETURN_REQUESTED
              ? "Not returned? Keep on loan"
              : isOverdue(request, now)
                ? "Set a new return time"
                : "Change return time"}
          </summary>
          <FeedbackForm
            action={extendBorrowRequest}
            successMessage="Return time updated."
            resetOnSuccess={false}
            className="mt-3 space-y-3"
          >
            <input type="hidden" name="requestId" value={request.id} />
            <label className="block text-sm font-semibold">
              <span className="block">New return date and time</span>
              <input
                required
                type="datetime-local"
                name="expectedReturnDate"
                min={manilaDateTimeInput(now)}
                defaultValue={manilaDateTimeInput(suggestedReturn)}
                className="field mt-1 w-full py-2"
              />
            </label>
            <label className="block text-sm font-semibold">
              <span className="block">Reason (optional)</span>
              <input
                name="staffNotes"
                maxLength={2_000}
                className="field mt-1 w-full py-2"
                placeholder="e.g. Approved by the instructor"
              />
            </label>
            <SubmitButton pendingLabel="Saving..." className="secondary-button px-3 py-2">
              Save return time
            </SubmitButton>
          </FeedbackForm>
        </details>
      </div>
    );
  }

  return null;
}
