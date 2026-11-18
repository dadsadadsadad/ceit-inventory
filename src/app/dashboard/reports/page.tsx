import { AuditAction, ItemCondition, ItemStatus, ItemType } from "@prisma/client";
import { ChevronRight } from "lucide-react";
import Link from "next/link";

import { PageHeader } from "@/app/components/page-header";
import { PrintButton } from "@/app/components/print-button";

import { auditActionLabel, auditViewLabel, auditViews } from "@/lib/audit-trail";
import { hardwareComponents, licenseFilters } from "@/lib/computer-directory";
import { requireInventoryAccess } from "@/lib/inventory-auth";
import { inventoryStatusLabel } from "@/lib/inventory-status";
import { itemTypeLabel } from "@/lib/labels";
import {
  borrowingReportStateLabel,
  borrowingReportStates,
  exportPeriods,
  missingDetails,
  reportWindows,
} from "@/lib/report-export-filters";
import { buildReport } from "@/lib/reports/build";
import { missingDetailLabels } from "@/lib/reports/builders/item-filters";
import { humanize } from "@/lib/reports/format";
import { quickReports } from "@/lib/reports/kinds";
import { ReportRequestError, type ReportModel } from "@/lib/reports/model";
import { firstParam, type RawParam } from "@/lib/search-params";
import { prisma } from "@/prisma";

import { ReportBuilder, type ReportBuilderOptions } from "./report-builder";
import { ReportSheet } from "./report-sheet";

export const dynamic = "force-dynamic";
export const metadata = { title: "Reports · CEIT Inventory" };

type SearchParams = Record<string, RawParam>;

const periodLabels: Record<(typeof exportPeriods)[number], string> = {
  all: "All time",
  today: "Today",
  "last-7-days": "Last 7 days",
  "last-30-days": "Last 30 days",
  "this-month": "This month",
  "this-year": "This year",
};

const licenseLabels: Record<(typeof licenseFilters)[number], string> = {
  expired: "Expired",
  expiring: "Ending within 30 days",
  dated: "Has a license date",
  none: "No license date",
  licensed: "Marked licensed",
  unlicensed: "Marked free or not licensed",
};

function options<T extends string>(values: readonly T[], label: (value: T) => string) {
  return values.map((value) => ({ value, label: label(value) }));
}

export default async function ReportsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requireInventoryAccess();
  const search = await searchParams;
  const parameters = new URLSearchParams();
  for (const [key, value] of Object.entries(search)) {
    const selected = firstParam(value);
    if (selected) {
      parameters.set(key, selected);
    }
  }
  const generate = parameters.get("generate") === "1";
  parameters.delete("generate");

  const [categories, locations] = await Promise.all([
    prisma.category.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.location.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);
  const builderOptions: ReportBuilderOptions = {
    actions: options(Object.values(AuditAction), auditActionLabel),
    auditViews: options(auditViews, auditViewLabel),
    borrowingStates: options(borrowingReportStates, borrowingReportStateLabel).filter(
      (entry) => entry.value !== "all",
    ),
    categories: categories.map((entry) => ({ value: entry.id, label: entry.name })),
    components: options(
      hardwareComponents.map((entry) => entry.value),
      (value) => hardwareComponents.find((entry) => entry.value === value)?.label ?? value,
    ),
    conditions: options(Object.values(ItemCondition), humanize),
    inventoryStatuses: options(Object.values(ItemStatus), inventoryStatusLabel),
    itemTypes: options(Object.values(ItemType), itemTypeLabel),
    licenses: options(licenseFilters, (value) => licenseLabels[value]),
    locations: locations.map((entry) => ({ value: entry.id, label: entry.name })),
    maintenancePriorities: options(["LOW", "NORMAL", "HIGH", "URGENT"], humanize),
    maintenanceSources: [
      { value: "QR", label: "QR issue reports" },
      { value: "STAFF", label: "Staff reports" },
    ],
    maintenanceStatuses: [
      { value: "OPEN", label: "Open" },
      { value: "RESOLVED", label: "Resolved" },
    ],
    periods: options(exportPeriods, (value) => periodLabels[value]),
    stockLevels: [
      { value: "low", label: "Running low or out" },
      { value: "out", label: "Out of stock only" },
    ],
    warranties: [
      { value: "ending", label: "Ending within 60 days" },
      { value: "expired", label: "Warranty ended" },
      { value: "active", label: "Still covered" },
      { value: "none", label: "No warranty recorded" },
    ],
    windows: reportWindows.map((days) => ({
      value: String(days),
      label: days === 365 ? "The next year" : `The next ${days} days`,
    })),
    missingDetails: missingDetails.map((detail) => ({
      value: detail,
      label: missingDetailLabels[detail],
    })),
  };

  let report: ReportModel | null = null;
  let problem: string | null = null;
  if (generate) {
    try {
      report = await buildReport(parameters, "preview");
    } catch (error) {
      if (error instanceof ReportRequestError) {
        problem = error.message;
      } else {
        console.error("Unable to build report", error);
        problem = "Couldn't build the report.";
      }
    }
  }

  const query = parameters.toString();
  const downloads = (path: string) => (query ? `${path}?${query}` : path);
  const initial = Object.fromEntries(parameters.entries());

  return (
    <div className="page reports-page">
      <div className="page-inner space-y-6">
        <PageHeader
          title="Reports"
          description="Pick a report and filters, then print or download it as PDF or CSV."
        />

        <ReportBuilder key={JSON.stringify(initial)} initial={initial} options={builderOptions} />

        {problem ? (
          <div className="notice rounded-lg px-5 py-4 text-sm" role="alert">
            {problem}
          </div>
        ) : null}

        {report ? (
          <ReportSheet
            report={report}
            actions={
              <>
                <a href={downloads("/dashboard/reports/export/pdf")} className="primary-button">
                  Download PDF
                </a>
                <a href={downloads("/dashboard/reports/export")} className="secondary-button">
                  Download CSV
                </a>
                <PrintButton />
              </>
            }
          />
        ) : !problem ? (
          <section aria-labelledby="quick-reports-heading" className="space-y-3">
            <div>
              <h2 id="quick-reports-heading" className="text-lg font-semibold">
                Quick reports
              </h2>
            </div>
            <div className="card quick-reports-card">
              <ul className="quick-reports">
                {quickReports.map((quick) => (
                  <li key={quick.label}>
                    <Link
                      href={`/dashboard/reports?${new URLSearchParams({ ...quick.query, generate: "1" })}`}
                      className="quick-report"
                    >
                      <span>
                        <strong>{quick.label}</strong>
                        <span className="muted text-sm">{quick.description}</span>
                      </span>
                      <ChevronRight size={18} aria-hidden="true" />
                    </Link>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        ) : null}
      </div>
    </div>
  );
}
