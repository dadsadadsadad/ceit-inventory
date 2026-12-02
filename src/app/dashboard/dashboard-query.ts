import "server-only";

import {
  BorrowStatus,
  ItemCondition,
  ItemStatus,
  MaintenancePriority,
  MaintenanceStatus,
} from "@prisma/client";

import { auditViewWhere } from "@/lib/audit-trail";
import { readyToLendWhere } from "@/lib/borrow-availability";
import type { WidgetId } from "@/lib/dashboard-layout";
import {
  inServiceWhere,
  inventoryAttentionWhere,
  overdueInspectionWhere,
  pcReplacementYears,
  replacementDueWhere,
} from "@/lib/inventory-attention";
import { dueTodayWhere, outLoanStatuses } from "@/lib/loan-due";
import { countDuePlans, loadUpcomingPlans } from "@/lib/maintenance-plan-queries";
import { dayMs } from "@/lib/manila-date";
import { personName } from "@/lib/person";
import { namedItemCounts } from "@/lib/reports/builders/shared";
import { recentMonths } from "@/lib/reports/charts";
import { lowStockWhere, outOfStockWhere } from "@/lib/stock-queries";
import { warrantyEndingSoonWhere } from "@/lib/warranty";
import { prisma } from "@/prisma";

export type Breakdown = { id: string; name: string; count: number }[];
export type DashboardData = Awaited<ReturnType<typeof getDashboardData>>;

const statusOrder: ItemStatus[] = [
  "OK",
  "WORKING",
  "DEPLOYED",
  "NOT_TESTED",
  "DEFECTIVE",
  "LOST",
  "RETIRED",
];

function breakdown(
  names: { id: string; name: string }[],
  groups: { count: number; id: string | null }[],
): Breakdown {
  return groups
    .filter((group): group is { count: number; id: string } => Boolean(group.id && group.count))
    .map((group) => ({
      id: group.id,
      name: names.find((entry) => entry.id === group.id)?.name ?? "Other",
      count: group.count,
    }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}

export async function getDashboardData(extras: Set<WidgetId>, today: string) {
  const now = new Date();
  const months = recentMonths(now, 6);
  const [
    inventory,
    locations,
    categories,
    byLocation,
    byCategory,
    value,
    readyToLend,
    dashboardNote,
    openByPriority,
    borrowing,
    overdueCount,
    attentionCount,
    poorCount,
    forRepairCount,
    uncheckedCount,
    replacementCount,
    lowStockCount,
    outOfStockCount,
    warrantyEndingCount,
    dueTodayCount,
    requestDates,
    recentActivity,
    topBorrowed,
    pcDates,
    fixedTickets,
    duePlans,
    upcomingPlans,
  ] = await Promise.all([
    prisma.inventoryItem.groupBy({ by: ["status"], _count: { _all: true } }),
    prisma.location.findMany({ select: { id: true, name: true } }),
    prisma.category.findMany({ select: { id: true, name: true } }),
    prisma.inventoryItem.groupBy({ by: ["locationId"], _count: { _all: true } }),
    prisma.inventoryItem.groupBy({ by: ["categoryId"], _count: { _all: true } }),
    prisma.inventoryItem.aggregate({ _sum: { purchasePrice: true } }),
    prisma.inventoryItem.count({ where: readyToLendWhere }),
    prisma.dashboardNote.findUnique({ where: { scope: "shared-dashboard" } }),
    prisma.maintenanceTicket.groupBy({
      by: ["priority"],
      where: { status: MaintenanceStatus.OPEN },
      _count: { _all: true },
    }),
    prisma.borrowRequest.groupBy({
      by: ["status"],
      _count: { _all: true },
      where: {
        OR: [
          {
            status: {
              in: [BorrowStatus.REQUESTED, BorrowStatus.BORROWED, BorrowStatus.RETURN_REQUESTED],
            },
          },
          { status: BorrowStatus.RESERVED, expectedReturnDate: { gt: now } },
        ],
      },
    }),
    prisma.borrowRequest.count({
      where: { status: { in: outLoanStatuses }, expectedReturnDate: { lt: now } },
    }),
    prisma.inventoryItem.count({ where: inventoryAttentionWhere }),
    prisma.inventoryItem.count({ where: { ...inServiceWhere, condition: ItemCondition.POOR } }),
    prisma.inventoryItem.count({
      where: { ...inServiceWhere, condition: ItemCondition.FOR_REPAIR },
    }),
    prisma.inventoryItem.count({ where: overdueInspectionWhere(now) }),
    prisma.inventoryItem.count({ where: replacementDueWhere(now) }),
    prisma.inventoryItem.count({ where: lowStockWhere() }),
    prisma.inventoryItem.count({ where: outOfStockWhere() }),
    prisma.inventoryItem.count({ where: warrantyEndingSoonWhere(now) }),
    prisma.borrowRequest.count({ where: dueTodayWhere(now) }),
    prisma.borrowRequest.findMany({
      where: { requestedAt: { gte: months[0].start } },
      select: { requestedAt: true },
    }),
    extras.has("activity")
      ? prisma.inventoryAudit.findMany({
          where: auditViewWhere("important"),
          select: {
            id: true,
            summary: true,
            entityLabel: true,
            entityType: true,
            createdAt: true,
            item: { select: { id: true, name: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 6,
        })
      : Promise.resolve([]),
    extras.has("mostBorrowed")
      ? prisma.borrowRequest
          .groupBy({
            by: ["inventoryItemId"],
            where: {
              status: {
                in: [BorrowStatus.BORROWED, BorrowStatus.RETURN_REQUESTED, BorrowStatus.RETURNED],
              },
              requestedAt: { gte: new Date(now.getTime() - 90 * dayMs) },
            },
            _count: { _all: true },
            orderBy: { _count: { inventoryItemId: "desc" } },
            take: 5,
          })
          .then(namedItemCounts)
      : Promise.resolve([]),
    extras.has("pcAge")
      ? prisma.inventoryItem.findMany({
          where: { isComputer: true, ...inServiceWhere },
          select: { purchaseDate: true },
        })
      : Promise.resolve([]),
    extras.has("repairs")
      ? prisma.maintenanceTicket.findMany({
          where: { resolvedAt: { gte: new Date(now.getTime() - 90 * dayMs) } },
          select: { openedAt: true, resolvedAt: true },
        })
      : Promise.resolve([]),
    countDuePlans(today),
    extras.has("preventive") ? loadUpcomingPlans(today) : Promise.resolve([]),
  ]);
  // old notes saved the email, show the username
  const noteAuthor = dashboardNote?.updatedByName ?? null;
  const noteAuthorName = noteAuthor?.includes("@")
    ? ((await prisma.user.findFirst({ where: { email: noteAuthor }, select: { username: true } }))
        ?.username ?? noteAuthor)
    : personName(noteAuthor);
  const count = (status: BorrowStatus) =>
    borrowing.find((entry) => entry.status === status)?._count._all ?? 0;
  const ticketCount = (priority: MaintenancePriority) =>
    openByPriority.find((entry) => entry.priority === priority)?._count._all ?? 0;
  const statusCount = (status: ItemStatus) =>
    inventory.find((entry) => entry.status === status)?._count._all ?? 0;

  return {
    statusCounts: statusOrder.map((status) => ({ status, count: statusCount(status) })),
    itemCount: inventory.reduce((total, entry) => total + entry._count._all, 0),
    totalValue: Number(value._sum.purchasePrice ?? 0),
    readyToLend,
    byLocation: breakdown(
      locations,
      byLocation.map((entry) => ({ id: entry.locationId, count: entry._count._all })),
    ),
    byCategory: breakdown(
      categories,
      byCategory.map((entry) => ({ id: entry.categoryId, count: entry._count._all })),
    ),
    defectiveCount: statusCount(ItemStatus.DEFECTIVE),
    notTestedCount: statusCount(ItemStatus.NOT_TESTED),
    poorCount,
    forRepairCount,
    uncheckedCount,
    replacementCount,
    attentionCount,
    dueTodayCount,
    lowStockCount,
    outOfStockCount,
    warrantyEndingCount,
    dashboardNote,
    noteAuthorName,
    openTicketCount: openByPriority.reduce((sum, entry) => sum + entry._count._all, 0),
    urgentTicketCount:
      ticketCount(MaintenancePriority.URGENT) + ticketCount(MaintenancePriority.HIGH),
    requestsPerMonth: months.map((month) => ({
      label: month.label,
      value: requestDates.filter(
        (request) => request.requestedAt >= month.start && request.requestedAt < month.end,
      ).length,
    })),
    recentActivity,
    topBorrowed,
    pcAges: [
      { label: "Under 2 years", min: 0, max: 2 },
      { label: "2 to 4 years", min: 2, max: 4 },
      { label: `4 to ${pcReplacementYears} years`, min: 4, max: pcReplacementYears },
      { label: `${pcReplacementYears}+ years`, min: pcReplacementYears, max: Infinity },
    ].map((bucket) => ({
      label: bucket.label,
      value: pcDates.filter((pc) => {
        const years = pc.purchaseDate
          ? (now.getTime() - pc.purchaseDate.getTime()) / (365.25 * dayMs)
          : -1;
        return years >= bucket.min && years < bucket.max;
      }).length,
    })),
    pcNoDate: pcDates.filter((pc) => !pc.purchaseDate).length,
    fixDays: fixedTickets.length
      ? fixedTickets.reduce(
          (sum, ticket) => sum + (ticket.resolvedAt!.getTime() - ticket.openedAt.getTime()) / dayMs,
          0,
        ) / fixedTickets.length
      : null,
    openByPriority: Object.values(MaintenancePriority)
      .reverse()
      .map((priority) => ({
        priority,
        count: ticketCount(priority),
      })),
    pendingBorrowCount: count(BorrowStatus.REQUESTED),
    checkedOutCount: count(BorrowStatus.BORROWED) + count(BorrowStatus.RETURN_REQUESTED),
    reservationCount: count(BorrowStatus.RESERVED),
    returnCount: count(BorrowStatus.RETURN_REQUESTED),
    overdueCount,
    duePlans,
    upcomingPlans,
  };
}
