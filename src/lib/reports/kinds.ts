// no server imports here, used on the client too

export const reportKinds = [
  "overview",
  "inventory",
  "stock",
  "warranty",
  "value",
  "health",
  "checks",
  "pcs",
  "hardware",
  "software",
  "borrowing",
  "maintenance",
  "activity",
] as const;
export type ReportKind = (typeof reportKinds)[number];

export type ReportControl =
  | "dates"
  | "search"
  | "inventoryStatus"
  | "condition"
  | "category"
  | "location"
  | "itemType"
  | "pcOnly"
  | "oldPcs"
  | "attention"
  | "available"
  | "stockLevel"
  | "warranty"
  | "incomplete"
  | "retired"
  | "component"
  | "license"
  | "borrowingState"
  | "maintenanceSource"
  | "maintenanceStatus"
  | "maintenancePriority"
  | "auditView"
  | "action"
  | "actor"
  | "price"
  | "purchased"
  | "within"
  | "missing";

export type ReportKindInfo = {
  controls: ReportControl[];
  // shown under "More filters"
  more?: ReportControl[];
  description: string;
  id: ReportKind;
  label: string;
  search?: string;
  stem: string;
};

export const reportKindInfo: Record<ReportKind, ReportKindInfo> = {
  overview: {
    id: "overview",
    label: "Overview",
    description: "Totals, loans, repairs and what needs attention.",
    stem: "ceit-overview",
    controls: [],
  },
  inventory: {
    id: "inventory",
    label: "Inventory",
    search: "Name, tag, serial or room",
    description: "Equipment and stock with status, condition and room.",
    stem: "ceit-inventory",
    controls: [
      "search",
      "inventoryStatus",
      "condition",
      "category",
      "location",
      "itemType",
      "stockLevel",
      "warranty",
      "pcOnly",
      "oldPcs",
      "attention",
      "available",
      "price",
      "purchased",
      "missing",
      "dates",
    ],
    more: [
      "condition",
      "itemType",
      "stockLevel",
      "warranty",
      "pcOnly",
      "oldPcs",
      "price",
      "purchased",
      "missing",
      "dates",
    ],
  },
  stock: {
    id: "stock",
    label: "Stock",
    search: "Name, tag, serial or room",
    description: "Stock levels.",
    stem: "ceit-stock",
    controls: ["search", "stockLevel", "category", "location"],
  },
  warranty: {
    id: "warranty",
    label: "Warranty",
    search: "Name, tag, serial or room",
    description: "Warranty dates and what's ending.",
    stem: "ceit-warranty",
    controls: [
      "search",
      "warranty",
      "within",
      "category",
      "location",
      "itemType",
      "price",
      "purchased",
    ],
    more: ["itemType", "price", "purchased"],
  },
  value: {
    id: "value",
    label: "Asset value",
    search: "Name, tag, serial or room",
    description: "Equipment value by category, room and age.",
    stem: "ceit-asset-value",
    controls: [
      "search",
      "inventoryStatus",
      "category",
      "location",
      "itemType",
      "price",
      "purchased",
      "missing",
    ],
    more: ["itemType", "price", "purchased", "missing"],
  },
  health: {
    id: "health",
    label: "Record health",
    search: "Name, tag, serial or room",
    description: "Items missing a price, serial, date, warranty, photo or recent check.",
    stem: "ceit-record-health",
    controls: ["search", "category", "location", "itemType", "missing"],
  },
  checks: {
    id: "checks",
    label: "Room checks",
    search: "Name, tag, serial or room",
    description: "What was checked lately in each room. PCs need a check every round.",
    stem: "ceit-room-checks",
    controls: ["search", "location", "within", "pcOnly"],
  },
  pcs: {
    id: "pcs",
    label: "PC register",
    search: "PC, tag or room",
    description: "All PCs with hardware, OS and software.",
    stem: "ceit-pc-register",
    controls: ["search", "inventoryStatus", "location", "incomplete", "dates"],
  },
  hardware: {
    id: "hardware",
    label: "Hardware",
    search: "Hardware, PC or room",
    description: "CPU, memory, storage and graphics across PCs.",
    stem: "ceit-hardware",
    controls: ["search", "location", "component", "incomplete", "retired"],
  },
  software: {
    id: "software",
    label: "Software",
    search: "Software, PC or room",
    description: "Installed software and license dates.",
    stem: "ceit-software",
    controls: ["search", "location", "license", "within", "retired"],
  },
  borrowing: {
    id: "borrowing",
    label: "Borrowing",
    search: "Name, student no., item or tag",
    description: "Requests, reservations, loans and returns.",
    stem: "ceit-borrowing",
    controls: ["search", "borrowingState", "dates"],
  },
  maintenance: {
    id: "maintenance",
    label: "Maintenance",
    search: "Issue, item or tag",
    description: "Repairs, how long they took and preventive maintenance.",
    stem: "ceit-maintenance",
    controls: ["search", "maintenanceStatus", "maintenancePriority", "maintenanceSource", "dates"],
  },
  activity: {
    id: "activity",
    label: "Audit trail",
    search: "Item, person or change",
    description: "Who changed what and when.",
    stem: "ceit-audit-trail",
    controls: ["search", "auditView", "action", "actor", "dates"],
  },
};

export function isReportKind(value: string | null | undefined): value is ReportKind {
  return reportKinds.includes(value as ReportKind);
}

export const quickReports: {
  description: string;
  label: string;
  query: Record<string, string>;
}[] = [
  {
    label: "Overdue loans",
    description: "Not returned on time.",
    query: { kind: "borrowing", borrowingState: "overdue" },
  },
  {
    label: "Due back today",
    description: "Loans due back later today.",
    query: { kind: "borrowing", borrowingState: "due-today" },
  },
  {
    label: "Open repairs",
    description: "Not resolved yet.",
    query: { kind: "maintenance", maintenanceStatus: "OPEN" },
  },
  {
    label: "Needs attention",
    description: "Defective, untested, poor or in repair.",
    query: { kind: "inventory", attention: "1" },
  },
  {
    label: "Low stock",
    description: "At or below the alert level.",
    query: { kind: "stock", stock: "low" },
  },
  {
    label: "Room checks",
    description: "PCs and equipment checked in the last 30 days.",
    query: { kind: "checks" },
  },
  {
    label: "Not checked in 90+ days",
    description: "Never checked or last checked over 90 days ago.",
    query: { kind: "health", missing: "inspection" },
  },
  {
    label: "Warranties ending soon",
    description: "Warranty ends within 60 days.",
    query: { kind: "warranty", warranty: "ending" },
  },
  {
    label: "Licenses ending soon",
    description: "License ends within 30 days.",
    query: { kind: "software", license: "expiring" },
  },
  {
    label: "Equipment value",
    description: "Value by category and room.",
    query: { kind: "value" },
  },
];
