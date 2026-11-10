import { ItemStatus, ItemType } from "@prisma/client";

export const defaultLowStockThreshold = 5;

export type StockLevel = "ok" | "low" | "out";

type StockItem = {
  itemType: ItemType;
  lowStockThreshold: number | null;
  quantity: number;
  status?: ItemStatus;
};

export function lowStockLevelFor(item: Pick<StockItem, "lowStockThreshold">) {
  return item.lowStockThreshold ?? defaultLowStockThreshold;
}

// assets don't have stock levels, retired/lost never alert
export function stockLevel(item: StockItem): StockLevel | null {
  if (item.itemType !== ItemType.SUPPLY) {
    return null;
  }
  if (item.status === ItemStatus.RETIRED || item.status === ItemStatus.LOST) {
    return "ok";
  }
  if (item.quantity <= 0) {
    return "out";
  }
  return item.quantity <= lowStockLevelFor(item) ? "low" : "ok";
}

const levelRank: Record<StockLevel, number> = { ok: 0, low: 1, out: 2 };

// ok to low, ok to out or low to out
export function stockGotWorse(before: StockItem, after: StockItem) {
  const next = stockLevel(after);
  return next !== null && levelRank[next] > levelRank[stockLevel(before) ?? "ok"];
}

export function needsRestock(item: StockItem) {
  const level = stockLevel(item);
  return level === "low" || level === "out";
}

export function stockLevelLabel(level: StockLevel) {
  return { ok: "In stock", low: "Running low", out: "Out of stock" }[level];
}

export function stockAlertSummary(item: Pick<StockItem, "lowStockThreshold">) {
  const alertAt = lowStockLevelFor(item);
  if (alertAt === 0) {
    return "Only alerts when none are left.";
  }
  return item.lowStockThreshold === null
    ? `Alerts at ${alertAt} or fewer, the default.`
    : `Alerts at ${alertAt} or fewer, set for this item.`;
}
