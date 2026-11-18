"use client";

import { Printer } from "lucide-react";

export function PrintButton({
  className = "secondary-button",
  label = "Print",
}: {
  className?: string;
  label?: string;
}) {
  return (
    <button type="button" className={className} onClick={() => window.print()}>
      <Printer size={16} aria-hidden="true" />
      {label}
    </button>
  );
}
