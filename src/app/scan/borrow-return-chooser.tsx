"use client";

import { ArrowLeft, CalendarDays, Undo2, Wrench } from "lucide-react";
import { useEffect, useRef, useState } from "react";

import { BorrowRequestForm } from "./borrow-request-form";
import { IssueReportForm } from "./issue-report-form";
import { ReturnRequestForm } from "./return-request-form";

export type RequestMode = "borrow" | "return" | "issue";

export type ItemAvailability = {
  // datetime-local value, only when in use
  freeFrom: string | null;
  state: "now" | "later" | "closed";
};

type BorrowReturnChooserProps = {
  availability: ItemAvailability;
  // form tokens for each form
  formTokens: { borrow: string; issue: string; return: string };
  initialMode?: RequestMode | null;
  policy: { maxAdvanceDays: number; maxLoanDays: number };
  itemName: string;
  maxQuantity: number;
  qrCode: string;
  canReport?: boolean;
  // only while it is checked out
  canReturn?: boolean;
  isAsset?: boolean;
};

export function BorrowReturnChooser({
  availability,
  formTokens,
  initialMode = null,
  policy,
  itemName,
  maxQuantity,
  qrCode,
  canReport = true,
  canReturn = true,
  isAsset = true,
}: BorrowReturnChooserProps) {
  const [mode, setMode] = useState<RequestMode | null>(
    initialMode === "return" && !canReturn ? null : initialMode,
  );
  // keep the original tokens, fresh ones from a live refresh would look "too quick"
  const [tokens] = useState(formTokens);
  const contentRef = useRef<HTMLDivElement>(null);
  const optionsRef = useRef<HTMLElement>(null);
  const previousModeRef = useRef<RequestMode | null>(null);
  const borrowOpen = availability.state !== "closed";

  useEffect(() => {
    if (mode) {
      const heading = contentRef.current?.querySelector("h2");
      heading?.setAttribute("tabindex", "-1");
      heading?.focus();
    } else {
      optionsRef.current
        ?.querySelector<HTMLButtonElement>(`[data-request-mode="${previousModeRef.current}"]`)
        ?.focus();
    }
  }, [mode]);

  if (mode) {
    return (
      <div ref={contentRef} className="space-y-4">
        <button
          type="button"
          onClick={() => setMode(null)}
          className="accent-link inline-flex items-center gap-2 text-sm font-semibold"
        >
          <ArrowLeft size={16} aria-hidden="true" />
          Back to item options
        </button>
        {mode === "borrow" ? (
          <BorrowRequestForm
            qrCode={qrCode}
            itemName={itemName}
            maxQuantity={maxQuantity}
            policy={policy}
            availability={availability}
            formToken={tokens.borrow}
          />
        ) : mode === "return" ? (
          <ReturnRequestForm qrCode={qrCode} itemName={itemName} formToken={tokens.return} />
        ) : (
          <IssueReportForm qrCode={qrCode} itemName={itemName} formToken={tokens.issue} />
        )}
      </div>
    );
  }

  return (
    <section
      ref={optionsRef}
      className="card rounded-lg p-5 sm:p-7"
      aria-labelledby="equipment-request-heading"
    >
      <h2 id="equipment-request-heading" className="text-xl font-semibold">
        What do you need?
      </h2>
      <p className="muted mt-2 text-sm leading-6">
        {isAsset || canReport
          ? "CEIT staff confirm every request before anything changes hands."
          : "This item can't be requested. Ask CEIT staff."}
      </p>
      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        {isAsset ? (
          <>
            <button
              type="button"
              data-request-mode="borrow"
              onClick={() => {
                previousModeRef.current = "borrow";
                setMode("borrow");
              }}
              disabled={!borrowOpen}
              className={`${borrowOpen ? "primary-button" : "secondary-button"} ${canReturn ? "" : "sm:col-span-2"} request-choice min-h-24 flex-col items-start justify-center px-5 py-4 text-left disabled:cursor-not-allowed`}
            >
              <CalendarDays className="mb-2" size={20} aria-hidden="true" />
              <span className="block text-base font-semibold">
                {availability.state === "later" ? "Reserve for later" : "Borrow equipment"}
              </span>
              <span className="mt-1 block text-sm font-normal opacity-90">
                {availability.state === "closed"
                  ? "Not available to borrow."
                  : availability.state === "later"
                    ? "Book a time after it comes back."
                    : "Take it now or book a later time."}
              </span>
            </button>
            {canReturn ? (
              <button
                type="button"
                data-request-mode="return"
                onClick={() => {
                  previousModeRef.current = "return";
                  setMode("return");
                }}
                className="secondary-button request-choice min-h-24 flex-col items-start justify-center px-5 py-4 text-left"
              >
                <Undo2 className="mb-2" size={20} aria-hidden="true" />
                <span className="block text-base font-semibold">Return equipment</span>
                <span className="mt-1 block text-sm font-normal opacity-90">
                  Let staff know you&apos;re bringing it back.
                </span>
              </button>
            ) : null}
          </>
        ) : null}
        {canReport ? (
          <button
            type="button"
            data-request-mode="issue"
            onClick={() => {
              previousModeRef.current = "issue";
              setMode("issue");
            }}
            className="secondary-button request-choice request-choice-row gap-3 px-5 py-4 text-left sm:col-span-2"
          >
            <Wrench size={20} aria-hidden="true" />
            <span className="flex-1">
              <span className="block text-base font-semibold">Report a problem</span>
              <span className="muted mt-1 block text-sm font-normal">Broken or not working?</span>
            </span>
          </button>
        ) : null}
      </div>
    </section>
  );
}
