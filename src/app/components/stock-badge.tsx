import type { ItemStatus, ItemType } from "@prisma/client";

import { stockLevel, stockLevelLabel } from "@/lib/stock-level";
import { warrantyState, warrantyStateLabel } from "@/lib/warranty";

export function StockBadge({
  item,
  showCount = false,
}: {
  item: {
    itemType: ItemType;
    lowStockThreshold: number | null;
    quantity: number;
    status?: ItemStatus;
  };
  showCount?: boolean;
}) {
  const level = stockLevel(item);
  if (level === null || level === "ok") {
    return null;
  }
  return (
    <span
      className={`status-pill ${level === "out" ? "status-pill-critical" : "status-pill-pending"}`}
    >
      {stockLevelLabel(level)}
      {showCount && level === "low" ? ` · ${item.quantity} left` : ""}
    </span>
  );
}

export function WarrantyBadge({ endsAt }: { endsAt: Date | null }) {
  const state = warrantyState(endsAt);
  if (state !== "expired" && state !== "ending") {
    return null;
  }
  return (
    <span
      className={`status-pill ${state === "expired" ? "status-pill-retired" : "status-pill-pending"}`}
    >
      {warrantyStateLabel(state)}
    </span>
  );
}
