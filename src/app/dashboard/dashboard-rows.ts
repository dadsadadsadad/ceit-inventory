import type { MaintenancePriority } from "@prisma/client";

import { inspectionIntervalDays, pcReplacementYears } from "@/lib/inventory-attention";
import { humanizeEnum } from "@/lib/labels";

import type { DashboardData } from "./dashboard-query";

export type Tone = "critical" | "pending" | "positive" | "deployed" | "retired";
export type GlanceRow = { label: string; count: number; href: string; tone: Tone };

function row(label: string, count: number, href: string, tone: Tone): GlanceRow {
  return { label, count, href: `/dashboard/${href}`, tone };
}

function repairRow(data: DashboardData, priority: MaintenancePriority, label: string) {
  return row(
    label,
    data.openByPriority.find((entry) => entry.priority === priority)?.count ?? 0,
    `maintenance?status=OPEN&priority=${priority}`,
    priority === "URGENT" || priority === "HIGH" ? "critical" : "pending",
  );
}

export function repairRows(data: DashboardData) {
  return data.openByPriority.map(({ priority }) =>
    repairRow(data, priority, `${humanizeEnum(priority)} priority`),
  );
}

function itemRows(data: DashboardData) {
  return {
    defective: row("Defective", data.defectiveCount, "inventory?status=DEFECTIVE", "critical"),
    notTested: row("Not tested", data.notTestedCount, "inventory?status=NOT_TESTED", "pending"),
    poor: row(
      "In poor condition",
      data.poorCount,
      "inventory?attention=1&condition=POOR",
      "pending",
    ),
    forRepair: row(
      "For repair",
      data.forRepairCount,
      "inventory?attention=1&condition=FOR_REPAIR",
      "pending",
    ),
    oldPcs: row(
      `PCs ${pcReplacementYears}+ years old`,
      data.replacementCount,
      "inventory?age=old",
      "retired",
    ),
    unchecked: row(
      `Not checked in ${inspectionIntervalDays}+ days`,
      data.uncheckedCount,
      "inventory?checked=overdue",
      "retired",
    ),
    warranty: row(
      "Warranty ending soon",
      data.warrantyEndingCount,
      "inventory?warranty=ending",
      "pending",
    ),
    lowStock: row("Low stock", data.lowStockCount, "inventory?stock=low", "pending"),
    outOfStock: row("Out of stock", data.outOfStockCount, "inventory?stock=out", "critical"),
  };
}

function loanRows(data: DashboardData) {
  return {
    requests: row(
      "Requests to review",
      data.pendingBorrowCount,
      "borrowing?status=REQUESTED",
      "pending",
    ),
    overdue: row("Overdue loans", data.overdueCount, "borrowing?status=OVERDUE", "critical"),
    dueToday: row("Due back today", data.dueTodayCount, "borrowing?status=DUE_TODAY", "pending"),
    returns: row(
      "Returns to confirm",
      data.returnCount,
      "borrowing?status=RETURN_REQUESTED",
      "pending",
    ),
    reservations: row(
      "Reservations",
      data.reservationCount,
      "borrowing?status=RESERVED",
      "positive",
    ),
  };
}

export function attentionRows(data: DashboardData) {
  const items = itemRows(data);
  return [
    items.defective,
    items.notTested,
    items.poor,
    items.forRepair,
    items.oldPcs,
    items.unchecked,
    items.warranty,
    items.lowStock,
    items.outOfStock,
  ];
}

export function borrowingRows(data: DashboardData) {
  const loans = loanRows(data);
  return [loans.requests, loans.overdue, loans.dueToday, loans.returns, loans.reservations];
}

// most urgent first, only what needs someone
export function todoRows(data: DashboardData, canManage: boolean) {
  const items = itemRows(data);
  const loans = loanRows(data);
  const plans = "maintenance?view=preventive";
  const forManagers = (rows: GlanceRow[]) => (canManage ? rows : []);
  return [
    ...forManagers([
      loans.overdue,
      loans.requests,
      loans.returns,
      row("Maintenance overdue", data.duePlans.overdue, plans, "critical"),
      repairRow(data, "URGENT", "Urgent repairs"),
      repairRow(data, "HIGH", "High priority repairs"),
    ]),
    { ...items.defective, label: "Defective items" },
    items.outOfStock,
    ...forManagers([
      loans.dueToday,
      row(
        "Maintenance due this week",
        data.duePlans.dueToday + data.duePlans.soon,
        plans,
        "pending",
      ),
      repairRow(data, "NORMAL", "Normal priority repairs"),
      repairRow(data, "LOW", "Low priority repairs"),
    ]),
    items.lowStock,
    items.notTested,
    items.poor,
    items.forRepair,
    items.warranty,
    items.oldPcs,
    items.unchecked,
  ].filter((entry) => entry.count > 0);
}
