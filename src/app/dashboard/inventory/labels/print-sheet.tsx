"use client";

import { Printer } from "lucide-react";
import { useState } from "react";

import { recordLabelSheetPrinted } from "./actions";

export function PrintSheet({ ids }: { ids: string[] }) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  async function print() {
    setPending(true);
    setError("");
    try {
      await recordLabelSheetPrinted(ids);
      window.print();
    } catch {
      setError("Couldn't print. Try again.");
    } finally {
      setPending(false);
    }
  }
  return (
    <div>
      <button
        type="button"
        disabled={pending}
        aria-busy={pending}
        onClick={print}
        className="primary-button"
      >
        <Printer size={16} aria-hidden="true" />
        {pending ? "Preparing..." : "Print labels"}
      </button>
      {error ? (
        <p role="alert" className="mt-2 text-sm">
          {error}
        </p>
      ) : null}
    </div>
  );
}
