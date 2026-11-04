"use client";

import type { MouseEvent } from "react";

// opens the edit panel in place, the link still works without js
export function EditRecordLink({ className, href }: { className: string; href: string }) {
  function open(event: MouseEvent<HTMLAnchorElement>) {
    const panel = document.getElementById("edit-record");
    if (!(panel instanceof HTMLDetailsElement) || event.metaKey || event.ctrlKey) {
      return;
    }
    event.preventDefault();
    panel.open = true;
    panel.scrollIntoView({ block: "start" });
    panel.querySelector<HTMLInputElement>('input[name="name"]')?.focus({ preventScroll: true });
  }

  return (
    <a href={href} onClick={open} className={className}>
      Edit record
    </a>
  );
}
