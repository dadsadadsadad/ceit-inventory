import { ItemStatus, type Prisma } from "@prisma/client";

import { loadCustomFields } from "@/lib/custom-field-queries";
import { formatCustomValue, readCustomValues } from "@/lib/custom-fields";
import {
  inventoryAttentionWhere,
  needsInventoryAttention,
  pcReplacementYears,
} from "@/lib/inventory-attention";
import { inventoryStatusLabel } from "@/lib/inventory-status";
import { itemTypeLabel } from "@/lib/labels";
import { manilaDateText } from "@/lib/manila-date";
import { plural } from "@/lib/plural";
import { inventoryWhere } from "@/lib/record-search";
import { reportDateFilter } from "@/lib/report-export-filters";
import { lowStockLevelFor, needsRestock, stockLevel, stockLevelLabel } from "@/lib/stock-level";
import { prisma } from "@/prisma";

import { countChart, statusChart, statusTones } from "../charts";
import {
  chips,
  dateRangeChip,
  formatLastChecked,
  formatPeso,
  formatPesoShort,
  formatReportDay,
  humanize,
} from "../format";
import type { ReportModel } from "../model";
import { itemDetailChips, itemDetailWhere } from "./item-filters";
import {
  countsByCategory,
  countsByRoom,
  filterNames,
  loadCapped,
  type BuilderContext,
} from "./shared";

const warrantyChip = {
  expired: "ended",
  ending: "ending soon",
  active: "still covered",
  none: "none recorded",
} as const;

export async function buildInventoryReport(context: BuilderContext): Promise<ReportModel> {
  const { filters } = context;
  const created = reportDateFilter(filters.dateRange);
  const listed: Prisma.InventoryItemWhereInput = {
    ...inventoryWhere({
      age: filters.oldPcs ? "old" : undefined,
      attention: filters.attention ? "1" : undefined,
      available: filters.available ? "1" : undefined,
      category: filters.categoryId,
      condition: filters.condition,
      itemType: filters.itemType,
      location: filters.locationId,
      q: filters.query,
      status: filters.inventoryStatus,
      stock: filters.stock,
      warranty: filters.warranty,
    }),
    ...(created ? { createdAt: created } : {}),
    ...(filters.pcOnly ? { isComputer: true } : {}),
  };
  const where: Prisma.InventoryItemWhereInput = {
    AND: [listed, ...itemDetailWhere(filters, context.now)],
  };

  const [
    { rows: items, total },
    summary,
    statusCounts,
    attention,
    names,
    customFields,
    byCategory,
    byRoom,
  ] = await Promise.all([
    loadCapped(context, {
      find: (take) =>
        prisma.inventoryItem.findMany({
          where,
          include: { category: true, location: true, computer: true },
          orderBy: [{ location: { name: "asc" } }, { name: "asc" }, { assetTag: "asc" }],
          take,
        }),
      count: () => prisma.inventoryItem.count({ where }),
    }),
    prisma.inventoryItem.aggregate({
      where,
      _sum: { quantity: true, purchasePrice: true },
      _count: { _all: true },
    }),
    prisma.inventoryItem.groupBy({ by: ["status"], where, _count: { _all: true } }),
    prisma.inventoryItem.count({ where: { AND: [where, inventoryAttentionWhere] } }),
    filterNames(filters),
    loadCustomFields(),
    countsByCategory(where),
    countsByRoom(where),
  ]);
  const statusMap = new Map(statusCounts.map((entry) => [entry.status, entry._count._all]));
  const pcs = items.filter((item) => item.isComputer).length;

  return {
    kind: "inventory",
    title: "Inventory",
    description: "Equipment and stock with status, condition and room.",
    filters: chips(
      filters.query && `Search: "${filters.query}"`,
      filters.inventoryStatus && `Status: ${inventoryStatusLabel(filters.inventoryStatus)}`,
      filters.condition && `Condition: ${humanize(filters.condition)}`,
      names.category && `Category: ${names.category}`,
      names.location && `Room: ${names.location}`,
      filters.itemType && `Type: ${itemTypeLabel(filters.itemType)}`,
      filters.stock === "low" && "Stock running low or out",
      filters.stock === "out" && "Out of stock",
      filters.warranty && `Warranty: ${warrantyChip[filters.warranty]}`,
      filters.pcOnly && "PC / Mac only",
      filters.attention && "Needs attention",
      filters.available && "Ready to lend",
      filters.oldPcs && `PCs ${pcReplacementYears}+ years old`,
      dateRangeChip(filters.dateRange, "Added"),
      ...itemDetailChips(filters),
    ),
    generatedAt: context.now,
    metrics: [
      { label: "Records", value: summary._count._all.toLocaleString() },
      { label: "Units in stock", value: (summary._sum.quantity ?? 0).toLocaleString() },
      {
        label: "Total value",
        value: formatPesoShort(Number(summary._sum.purchasePrice?.toString() ?? 0)),
        note: "purchase prices on record",
      },
      {
        label: "Needs attention",
        value: attention.toLocaleString(),
        tone: attention ? "alert" : undefined,
      },
    ],
    charts: [
      statusChart(statusMap),
      countChart("Records by category", byCategory, "records"),
      countChart("Records by room", byRoom, "records"),
    ],
    tables: [
      {
        heading: "By status",
        columns: [
          { label: "Status", width: 3 },
          { label: "Records", width: 1, align: "right" },
        ],
        rows: Object.values(ItemStatus)
          .filter((status) => statusMap.get(status))
          .map((status) => [
            inventoryStatusLabel(status),
            (statusMap.get(status) ?? 0).toLocaleString(),
          ]),
        total: statusMap.size,
        emptyText: "No items found.",
      },
      {
        heading: "Records",
        note: pcs ? `${pcs.toLocaleString()} of these are PCs.` : undefined,
        columns: [
          { label: "Asset tag", width: 1.25, primary: true },
          { label: "Item", width: 1.9, primary: true },
          { label: "Type", width: 0.9 },
          { label: "Status", width: 1 },
          { label: "Price and warranty", width: 1.2 },
          { label: "Last checked", width: 1.15 },
        ],
        tones: items.map((item) => statusTones[item.status]),
        rows: items.map((item) => [
          [item.assetTag ?? "No asset tag", item.serialNumber && `Serial ${item.serialNumber}`]
            .filter(Boolean)
            .join("\n"),
          [
            item.name,
            `${item.category.name} · ${item.location.name}`,
            [item.manufacturer, item.model].filter(Boolean).join(" "),
          ]
            .filter(Boolean)
            .join("\n"),
          `${itemTypeLabel(item.itemType)}\n${plural(item.quantity, "unit")}${item.isComputer ? "\nPC / Mac" : ""}`,
          `${inventoryStatusLabel(item.status)}\n${humanize(item.condition)}${needsInventoryAttention(item) ? "\nNeeds attention" : ""}${needsRestock(item) ? `\n${stockLevelLabel(stockLevel(item)!)}` : ""}`,
          [
            item.purchasePrice === null ? "No price" : formatPeso(item.purchasePrice),
            item.purchaseDate && `Bought ${formatReportDay(item.purchaseDate)}`,
            item.warrantyEndsAt && `Warranty to ${formatReportDay(item.warrantyEndsAt)}`,
          ]
            .filter(Boolean)
            .join("\n"),
          `${formatLastChecked(item.lastCheckedAt)}\nAdded ${formatReportDay(item.createdAt)}`,
        ]),
        total,
        emptyText: "No items found.",
      },
    ],
    csv: [
      [
        "Asset tag",
        "QR code",
        "Item",
        "Category",
        "Room",
        "Type",
        "Quantity",
        "Status",
        "Condition",
        "Manufacturer",
        "Model",
        "Serial number",
        "Created",
        "Purchase date",
        "Purchase price (PHP)",
        "Last checked",
        "PC operating system",
        "Low stock alert",
        "Warranty ends",
        ...customFields.map((field) => field.label),
        "Notes",
      ],
      ...items.map((item) => [
        item.assetTag,
        item.qrCode,
        item.name,
        item.category.name,
        item.location.name,
        itemTypeLabel(item.itemType),
        item.quantity,
        inventoryStatusLabel(item.status),
        humanize(item.condition),
        item.manufacturer,
        item.model,
        item.serialNumber,
        item.createdAt,
        item.purchaseDate ? manilaDateText(item.purchaseDate) : "",
        item.purchasePrice === null ? "" : Number(item.purchasePrice.toString()),
        item.lastCheckedAt ? manilaDateText(item.lastCheckedAt) : "",
        item.computer?.operatingSystem,
        item.itemType === "SUPPLY" ? lowStockLevelFor(item) : "",
        item.warrantyEndsAt ? manilaDateText(item.warrantyEndsAt) : "",
        ...customFields.map((field) =>
          formatCustomValue(field, readCustomValues(item.customFields)[field.id]),
        ),
        item.notes,
      ]),
    ],
  };
}
