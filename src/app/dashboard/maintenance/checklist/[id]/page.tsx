import { notFound } from "next/navigation";

import { BrandMark } from "@/app/components/brand-mark";
import { PageHeader } from "@/app/components/page-header";
import { PrintButton } from "@/app/components/print-button";

import { isUuid } from "@/lib/ids";
import { requireInventoryManagementPageAccess } from "@/lib/inventory-auth";
import { dayValue, planItemsWhere } from "@/lib/maintenance-plan-queries";
import { intervalLabel, planScopeLabel, shortDay } from "@/lib/maintenance-plans";
import { formatManilaDate } from "@/lib/manila-date";
import { prisma } from "@/prisma";

export const dynamic = "force-dynamic";
export const metadata = { title: "Maintenance checklist · CEIT Inventory" };

// longest list that still prints in a few pages
const maxRows = 500;

// a paper form to take on the rounds, ticked by hand and signed
export default async function MaintenanceChecklistPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireInventoryManagementPageAccess();
  const { id } = await params;
  if (!isUuid(id)) {
    notFound();
  }
  const plan = await prisma.maintenancePlan.findUnique({
    where: { id },
    include: {
      category: { select: { name: true } },
      location: { select: { name: true } },
      item: { select: { name: true } },
    },
  });
  if (!plan) {
    notFound();
  }
  const [items, total] = await Promise.all([
    prisma.inventoryItem.findMany({
      where: planItemsWhere(plan),
      select: {
        id: true,
        name: true,
        assetTag: true,
        location: { select: { name: true } },
      },
      orderBy: [{ location: { name: "asc" } }, { assetTag: "asc" }, { name: "asc" }],
      take: maxRows,
    }),
    prisma.inventoryItem.count({ where: planItemsWhere(plan) }),
  ]);

  return (
    <div className="page checklist-page">
      <div className="page-inner space-y-6">
        <PageHeader
          className="no-print"
          back={{
            href: `/dashboard/maintenance?view=preventive#plan-${plan.id}`,
            label: "Preventive maintenance",
          }}
          title="Checklist"
          description="Print it, tick each item on the rounds, then mark the schedule done."
          actions={<PrintButton className="primary-button" />}
        />

        <article className="report-sheet" aria-label={`${plan.title} checklist`}>
          <header className="report-sheet-head">
            <BrandMark size={64} />
            <div className="min-w-0 flex-1">
              <h2 className="report-title">{plan.title}</h2>
              <p className="muted text-sm">
                Preventive maintenance checklist · {planScopeLabel(plan)} ·{" "}
                {intervalLabel(plan.intervalDays)} · Due {shortDay(dayValue(plan.nextDueOn))}.
                Printed {formatManilaDate(new Date(), { dateStyle: "medium" })}.
              </p>
            </div>
          </header>

          {plan.notes ? (
            <section className="report-section" aria-label="Steps">
              <div className="report-section-head">
                <h3>Steps</h3>
              </div>
              <p className="whitespace-pre-wrap text-sm leading-6">{plan.notes}</p>
            </section>
          ) : null}

          <section className="report-section" aria-label="Items">
            <div className="report-section-head">
              <h3>Items</h3>
              <span className="muted text-sm">
                {total.toLocaleString()} {total === 1 ? "item" : "items"}
              </span>
            </div>
            {total > items.length ? (
              <p className="muted text-sm">
                Only the first {maxRows} are listed. Use a narrower schedule for a shorter list.
              </p>
            ) : null}
            {items.length ? (
              <div className="report-table-wrap">
                <table className="report-table checklist-table">
                  <colgroup>
                    <col style={{ width: "6%" }} />
                    <col style={{ width: "30%" }} />
                    <col style={{ width: "20%" }} />
                    <col style={{ width: "18%" }} />
                    <col style={{ width: "8%" }} />
                    <col style={{ width: "18%" }} />
                  </colgroup>
                  <thead>
                    <tr>
                      <th scope="col">#</th>
                      <th scope="col">Item</th>
                      <th scope="col">Asset tag</th>
                      <th scope="col">Room</th>
                      <th scope="col">Done</th>
                      <th scope="col">Remarks</th>
                    </tr>
                  </thead>
                  <tbody>
                    {items.map((item, index) => (
                      <tr key={item.id}>
                        <td data-label="#">{index + 1}</td>
                        <td data-label="Item">
                          <strong>{item.name}</strong>
                        </td>
                        <td data-label="Asset tag" className="asset-code">
                          {item.assetTag ?? "No asset tag"}
                        </td>
                        <td data-label="Room">{item.location.name}</td>
                        <td data-label="Done">
                          <span className="checklist-box" aria-hidden="true" />
                        </td>
                        <td data-label="Remarks" />
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="muted text-sm">No items match this schedule right now.</p>
            )}
          </section>

          <section className="checklist-signoff" aria-label="Sign-off">
            <div>
              <span>Done by</span>
            </div>
            <div>
              <span>Date</span>
            </div>
            <div>
              <span>Checked by</span>
            </div>
          </section>
        </article>
      </div>
    </div>
  );
}
