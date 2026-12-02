import { ArrowRight, CircleCheck, LayoutGrid } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";
import type { ReactNode } from "react";

import { BrandMark } from "@/app/components/brand-mark";

import { auditSubjectLabel } from "@/lib/audit-trail";
import { purgeExpiredBorrowerDataIfDue } from "@/lib/borrower-data-retention";
import { loadCalendarMonth } from "@/lib/calendar-queries";
import { layoutFor, type WidgetId } from "@/lib/dashboard-layout";
import { canManageInventory, requireInventoryAccess } from "@/lib/inventory-auth";
import { inventoryStatusLabel } from "@/lib/inventory-status";
import { planDue, planDueClass, planScopeLabel } from "@/lib/maintenance-plans";
import { formatManilaDate, manilaCalendarDate, manilaHour } from "@/lib/manila-date";
import { plural } from "@/lib/plural";
import { formatPesoShort } from "@/lib/reports/format";
import { prisma } from "@/prisma";

import { DashboardCalendar } from "./dashboard-calendar";
import { Bars, Columns, Donut } from "./dashboard-charts";
import { DashboardClock } from "./dashboard-clock";
import {
  AssetValueCard,
  DueSoonCard,
  LicenseListCard,
  LowStockListCard,
  OpenRepairsCard,
  OverdueListCard,
  QuickActionsCard,
  RecentItemsCard,
  RoomChecksCard,
  WarrantyListCard,
} from "./dashboard-extra-cards";
import { DashboardGrid } from "./dashboard-grid";
import { DashboardNoteForm } from "./dashboard-note-form";
import { type Breakdown, type DashboardData, getDashboardData } from "./dashboard-query";
import {
  attentionRows,
  borrowingRows,
  type GlanceRow,
  repairRows,
  type Tone,
  todoRows,
} from "./dashboard-rows";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Dashboard · CEIT Inventory" };

// the rest of the to do list folds away
const todoShown = 9;

function GlanceList({ rows }: { rows: GlanceRow[] }) {
  return (
    <ul className="glance-list">
      {rows.map(({ label, count, href, tone }) => (
        <li key={label}>
          <Link href={href} className="glance-row" data-tone={count ? tone : undefined}>
            <span className="glance-dot" aria-hidden="true" />
            <span className="glance-label">{label}</span>
            <b>{count.toLocaleString()}</b>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Metric({
  href,
  label,
  value,
  detail,
  tone,
}: {
  href: string;
  label: string;
  value: string;
  detail: string;
  tone?: Tone;
}) {
  return (
    <Link href={href} data-tone={tone}>
      <p className="muted text-sm">{label}</p>
      <strong>{value}</strong>
      <span className="metric-detail">{detail}</span>
    </Link>
  );
}

// every category or room, longest first, in as many columns as fit
function GroupCard({
  title,
  entries,
  param,
  noun,
}: {
  title: string;
  entries: Breakdown;
  param: string;
  noun: [string, string];
}) {
  return (
    <article className="card glance-card rounded-lg">
      <div className="section-heading">
        <h2>{title}</h2>
        <span className="muted text-sm">{plural(entries.length, ...noun)}</span>
      </div>
      <Bars
        columns
        unit="items"
        empty="Nothing recorded yet."
        bars={entries.map((entry) => ({
          id: entry.id,
          label: entry.name,
          value: entry.count,
          href: `/dashboard/inventory?${param}=${entry.id}`,
        }))}
      />
    </article>
  );
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ edit?: string | string[] }>;
}) {
  const editing = (await searchParams).edit === "1";
  const user = await requireInventoryAccess();
  after(() => purgeExpiredBorrowerDataIfDue());
  const canManage = canManageInventory(user.role);
  const today = manilaCalendarDate();
  const calendarMonth = today.slice(0, 7);
  // calendar failing shouldn't break the dashboard
  const calendarEntries = loadCalendarMonth(calendarMonth).catch((error) => {
    console.error("Unable to load the calendar", error);
    return [];
  });
  const saved = await prisma.user.findUnique({
    where: { id: user.id },
    select: { dashboardLayout: true },
  });
  const fullLayout = layoutFor(saved?.dashboardLayout, canManage);
  const shown = new Set(fullLayout.filter((widget) => widget.visible).map((widget) => widget.id));
  let dashboard: DashboardData | null = null;
  try {
    dashboard = await getDashboardData(shown, today);
  } catch (error) {
    console.error("Unable to load dashboard", error);
  }

  const hour = manilaHour();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";

  if (!dashboard) {
    return (
      <div className="page dashboard-overview-page">
        <div className="page-inner space-y-4">
          <h1 className="title">Inventory dashboard</h1>
          <div className="notice rounded-lg px-5 py-4 text-sm" role="alert">
            Couldn&apos;t load the dashboard. Refresh to try again.
          </div>
        </div>
      </div>
    );
  }

  const plansDue = dashboard.duePlans.overdue + dashboard.duePlans.dueToday;
  const todo = todoRows(dashboard, canManage);
  const waiting =
    dashboard.attentionCount +
    (canManage
      ? dashboard.pendingBorrowCount +
        dashboard.returnCount +
        dashboard.overdueCount +
        dashboard.openTicketCount +
        plansDue
      : 0);
  const widgets: Record<WidgetId, ReactNode> = {
    quickActions: <QuickActionsCard canManage={canManage} />,
    overdueList: <OverdueListCard />,
    dueSoon: <DueSoonCard />,
    lowStockList: <LowStockListCard />,
    openRepairs: <OpenRepairsCard />,
    warrantyList: <WarrantyListCard />,
    licenseList: <LicenseListCard />,
    recentItems: <RecentItemsCard />,
    roomChecks: <RoomChecksCard />,
    assetValue: <AssetValueCard />,
    metrics: (
      <section
        className={`overview-metrics ${canManage ? "is-manager" : ""}`}
        aria-label="Inventory overview"
      >
        <Metric
          href="/dashboard/inventory"
          label="Records"
          value={dashboard.itemCount.toLocaleString()}
          detail={
            dashboard.totalValue
              ? `${formatPesoShort(dashboard.totalValue)} worth`
              : plural(dashboard.byCategory.length, "category", "categories")
          }
        />
        <Metric
          href="/dashboard/inventory?available=1"
          label="Ready to lend"
          value={dashboard.readyToLend.toLocaleString()}
          detail="Working, not out"
        />
        {canManage ? (
          <Metric
            href="/dashboard/borrowing?status=ON_LOAN"
            label="On loan"
            value={dashboard.checkedOutCount.toLocaleString()}
            detail={dashboard.overdueCount ? `${dashboard.overdueCount} overdue` : "None overdue"}
            tone={dashboard.overdueCount ? "critical" : undefined}
          />
        ) : null}
        {canManage ? (
          <Metric
            href="/dashboard/maintenance?status=OPEN"
            label="Open repairs"
            value={dashboard.openTicketCount.toLocaleString()}
            detail={
              dashboard.urgentTicketCount
                ? `${dashboard.urgentTicketCount} high or urgent`
                : "None high or urgent"
            }
            tone={dashboard.urgentTicketCount ? "critical" : undefined}
          />
        ) : null}
        <Metric
          href="/dashboard/inventory?attention=1"
          label="Needs attention"
          value={dashboard.attentionCount.toLocaleString()}
          detail="Items to check"
          tone={dashboard.attentionCount ? "critical" : undefined}
        />
      </section>
    ),
    status: (
      <section className="card glance-card rounded-lg" aria-labelledby="status-heading">
        <div className="section-heading">
          <h2 id="status-heading">Inventory status</h2>
        </div>
        <Donut
          unit="records"
          segments={dashboard.statusCounts.map(({ status, count }) => ({
            label: inventoryStatusLabel(status),
            value: count,
            color: `var(--mix-${status.toLowerCase()})`,
            href: `/dashboard/inventory?status=${status}`,
          }))}
        />
      </section>
    ),
    borrowing: (
      <article className="card glance-card rounded-lg">
        <div className="section-heading">
          <h2>Borrowing</h2>
          <Link href="/dashboard/borrowing" className="accent-link text-sm font-semibold">
            View all
          </Link>
        </div>
        <GlanceList rows={borrowingRows(dashboard)} />
        <p className="viz-caption">Requests per month</p>
        <Columns unit="requests" data={dashboard.requestsPerMonth} />
      </article>
    ),
    todo: (
      <article className="card glance-card todo-card rounded-lg" aria-labelledby="todo-heading">
        <div className="section-heading">
          <h2 id="todo-heading">To do</h2>
          <span className="muted text-sm">
            {todo.length ? "Most urgent first" : "Nothing waiting"}
          </span>
        </div>
        {todo.length ? (
          <>
            <GlanceList rows={todo.slice(0, todoShown)} />
            {todo.length > todoShown ? (
              <details className="todo-more">
                <summary className="accent-link cursor-pointer text-sm font-semibold">
                  Show {todo.length - todoShown} more
                </summary>
                <GlanceList rows={todo.slice(todoShown)} />
              </details>
            ) : null}
          </>
        ) : (
          <p className="todo-clear">
            <CircleCheck size={20} aria-hidden="true" />
            Nothing needs a look right now.
          </p>
        )}
      </article>
    ),
    preventive: (
      <article className="card glance-card rounded-lg" aria-labelledby="preventive-heading">
        <div className="section-heading">
          <h2 id="preventive-heading">Preventive maintenance</h2>
          <Link
            href="/dashboard/maintenance?view=preventive"
            className="accent-link text-sm font-semibold"
          >
            View all
          </Link>
        </div>
        {dashboard.upcomingPlans.length ? (
          <ul className="plan-glance">
            {dashboard.upcomingPlans.map((plan) => {
              const due = planDue(plan.nextDue, today);
              return (
                <li key={plan.id}>
                  <Link href={`/dashboard/maintenance?view=preventive#plan-${plan.id}`}>
                    <span className="plan-glance-text">
                      <strong>{plan.title}</strong>
                      <small className="muted">{planScopeLabel(plan)}</small>
                    </span>
                    <span className={planDueClass(due.state)}>{due.label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="muted text-sm leading-6">
            {dashboard.duePlans.active
              ? "Nothing due this week."
              : "No schedules yet. Add one for upkeep that repeats, like cleaning a lab's PCs."}
          </p>
        )}
        <p className="plan-glance-foot muted text-sm">
          {dashboard.duePlans.active
            ? plural(dashboard.duePlans.active, "active schedule")
            : "Nothing scheduled"}
          <Link
            href="/dashboard/maintenance?view=preventive&add=1#add-schedule"
            className="accent-link font-semibold"
          >
            Add a schedule
          </Link>
        </p>
      </article>
    ),
    attention: (
      <article className="card glance-card rounded-lg">
        <div className="section-heading">
          <h2>Needs attention</h2>
          <Link
            href="/dashboard/inventory?attention=1"
            className="accent-link text-sm font-semibold"
          >
            View all
          </Link>
        </div>
        <GlanceList rows={attentionRows(dashboard)} />
      </article>
    ),
    byCategory: (
      <GroupCard
        title="Items by category"
        entries={dashboard.byCategory}
        param="category"
        noun={["category", "categories"]}
      />
    ),
    byRoom: (
      <GroupCard
        title="Items by room"
        entries={dashboard.byLocation}
        param="location"
        noun={["room", "rooms"]}
      />
    ),
    repairs: (
      <article className="card glance-card rounded-lg">
        <div className="section-heading">
          <h2>Repairs</h2>
          <Link href="/dashboard/maintenance" className="accent-link text-sm font-semibold">
            View all
          </Link>
        </div>
        <GlanceList rows={repairRows(dashboard)} />
        <p className="viz-caption">
          {dashboard.fixDays === null
            ? "Nothing fixed in the last 90 days."
            : `Fixed in ${dashboard.fixDays < 1 ? "under a day" : `${dashboard.fixDays.toFixed(1)} days`} on average (90 days).`}
        </p>
      </article>
    ),
    mostBorrowed: (
      <article className="card glance-card rounded-lg">
        <div className="section-heading">
          <h2>Most borrowed</h2>
          <span className="muted text-sm">90 days</span>
        </div>
        <Bars
          unit="loans"
          empty="Nothing borrowed lately."
          bars={dashboard.topBorrowed.map(([label, value]) => ({
            id: label,
            label,
            value,
            href: `/dashboard/borrowing?q=${encodeURIComponent(label)}`,
          }))}
        />
      </article>
    ),
    pcAge: (
      <article className="card glance-card rounded-lg">
        <div className="section-heading">
          <h2>PC age</h2>
          <Link href="/dashboard/inventory?age=old" className="accent-link text-sm font-semibold">
            Due to replace
          </Link>
        </div>
        <Bars
          unit="PCs"
          empty="No PCs recorded yet."
          bars={dashboard.pcAges.map((bucket, index) => ({
            id: bucket.label,
            label: bucket.label,
            value: bucket.value,
            href:
              index === dashboard.pcAges.length - 1
                ? "/dashboard/inventory?age=old"
                : "/dashboard/inventory/hardware?view=pcs",
          }))}
        />
        {dashboard.pcNoDate ? (
          <p className="viz-caption">
            {plural(dashboard.pcNoDate, "PC has", "PCs have")} no purchase date.
          </p>
        ) : null}
      </article>
    ),
    calendar: (
      <DashboardCalendar
        canEdit={canManage}
        initialEntries={await calendarEntries}
        initialMonth={calendarMonth}
        today={today}
      />
    ),
    note: (
      <div className="card dashboard-note-card rounded-lg">
        <div className="section-heading">
          <h2>Department note</h2>
        </div>
        {canManage ? (
          <DashboardNoteForm
            initialContent={dashboard.dashboardNote?.content ?? ""}
            updatedByName={dashboard.noteAuthorName}
          />
        ) : (
          <p className="muted mt-2 whitespace-pre-wrap text-sm">
            {dashboard.dashboardNote?.content || "No department note yet."}
          </p>
        )}
      </div>
    ),
    activity: (
      <article className="card glance-card rounded-lg">
        <div className="section-heading">
          <h2>Recent activity</h2>
          <Link href="/dashboard/activity" className="accent-link text-sm font-semibold">
            View all
          </Link>
        </div>
        {dashboard.recentActivity.length ? (
          <ol className="mini-list">
            {dashboard.recentActivity.map((event) => (
              <li key={event.id}>
                <span>{event.summary}</span>
                <small className="muted">
                  {event.item ? (
                    <Link href={`/dashboard/inventory/${event.item.id}`}>{event.item.name}</Link>
                  ) : (
                    (auditSubjectLabel(event) ?? "Department records")
                  )}
                  {" · "}
                  {formatManilaDate(event.createdAt, {
                    day: "numeric",
                    month: "short",
                    hour: "numeric",
                    minute: "2-digit",
                  })}
                </small>
              </li>
            ))}
          </ol>
        ) : (
          <p className="muted text-sm">No activity yet.</p>
        )}
      </article>
    ),
  };
  // only the cards on screen get rendered, the rest load after they are added
  const nodes = Object.fromEntries(
    Object.entries(widgets).filter(([id]) => shown.has(id as WidgetId)),
  ) as Partial<Record<WidgetId, ReactNode>>;

  // nothing urgent can still mean upkeep is due
  const upkeep = (
    [
      [dashboard.duePlans.soon, "with maintenance due this week"],
      [dashboard.uncheckedCount, "due for a check"],
      [dashboard.lowStockCount, "low on stock"],
      [dashboard.warrantyEndingCount, "with a warranty ending soon"],
    ] as const
  )
    .filter(([count]) => count > 0)
    .map(([count, text]) => `${count.toLocaleString()} ${text}`);
  const standing = waiting
    ? `${plural(waiting, "thing needs", "things need")} a look.`
    : upkeep.length
      ? `Nothing urgent. ${upkeep.join(", ")}.`
      : "Nothing needs a look.";

  return (
    <div className="page dashboard-overview-page">
      <div className="page-inner space-y-3">
        <header className="dashboard-header">
          <div className="overview-intro">
            <BrandMark size={48} />
            <div>
              <h1 className="title">Inventory dashboard</h1>
              <p className="overview-greeting muted mt-1">
                {greeting}, <strong>{user.username}</strong>. {standing}
              </p>
            </div>
          </div>
          <div className="overview-header-actions">
            <div className="overview-dateline">
              <DashboardClock initial={new Date().toISOString()} />
              <time dateTime={new Date().toISOString()}>
                {formatManilaDate(new Date(), {
                  weekday: "short",
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}
              </time>
            </div>
            {editing ? null : (
              <Link href="/dashboard?edit=1" className="secondary-button overview-browse">
                <LayoutGrid size={16} aria-hidden="true" /> Customize
              </Link>
            )}
            <Link href="/dashboard/inventory" className="primary-button overview-browse">
              Browse inventory <ArrowRight size={16} aria-hidden="true" />
            </Link>
          </div>
        </header>

        <DashboardGrid
          layout={fullLayout}
          defaults={layoutFor(null, canManage)}
          nodes={nodes}
          editing={editing}
        />
      </div>
    </div>
  );
}
