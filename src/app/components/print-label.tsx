"use client";

import { useState } from "react";

import { recordInventoryLabelPrinted } from "@/app/dashboard/inventory/labels/actions";

export function PrintLabel({ itemId }: { itemId: string }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function printLabel() {
    setPending(true);
    setError("");
    try {
      await recordInventoryLabelPrinted(itemId);
      window.print();
    } catch {
      setError("Couldn't print. Try again.");
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="no-print">
      <button
        type="button"
        disabled={pending}
        aria-busy={pending}
        onClick={printLabel}
        className="primary-button"
      >
        {pending ? "Preparing..." : "Print this QR code"}
      </button>
      {error ? (
        <p role="alert" className="mt-2 text-sm">
          {error}
        </p>
      ) : null}
    </div>
  );
}
