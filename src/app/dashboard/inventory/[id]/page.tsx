import { ItemStatus, ItemType } from "@prisma/client";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { OptimisticText } from "@/app/components/optimistic-state";
import { loadCustomFields } from "@/lib/custom-field-queries";
import { isUuid } from "@/lib/ids";
import {
  canManageInventory,
  getCurrentInventoryUser,
  requireInventoryAccess,
} from "@/lib/inventory-auth";
import { firstParam, type RawParam } from "@/lib/search-params";
import { loadHardwareSuggestions } from "@/lib/computer-queries";
import { loadPlansForItem } from "@/lib/maintenance-plan-queries";
import { manilaCalendarDate } from "@/lib/manila-date";
import { prisma } from "@/prisma";

import { ComputerSection } from "./_components/computer-profile";
import { ItemEditPanel } from "./_components/item-edit-panel";
import { EditRecordLink } from "./_components/edit-record-link";
import { ItemHistory } from "./_components/item-history";
import { itemRecordInclude } from "./_components/item-record";
import { ItemSummary } from "./_components/item-summary";
import { MarkCheckedButton } from "./_components/mark-checked-button";
import { ScanStrip } from "./_components/scan-strip";
import { StockCard } from "./_components/stock-card";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const item =
    isUuid(id) && (await getCurrentInventoryUser())
      ? await prisma.inventoryItem.findUnique({ where: { id }, select: { name: true } })
      : null;
  return { title: `${item?.name ?? "Item record"} · CEIT Inventory` };
}

export default async function InventoryItemPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ edit?: RawParam; scanned?: RawParam }>;
}) {
  const user = await requireInventoryAccess();
  const canManage = canManageInventory(user.role);
  const { id } = await params;
  const search = await searchParams;
  if (!isUuid(id)) {
    notFound();
  }

  const [item, categories, locations, customFields, hardware] = await Promise.all([
    prisma.inventoryItem.findUnique({ where: { id }, include: itemRecordInclude }),
    prisma.category.findMany({ orderBy: { name: "asc" } }),
    prisma.location.findMany({ orderBy: { name: "asc" } }),
    loadCustomFields(),
    loadHardwareSuggestions(),
  ]);

  if (!item) {
    notFound();
  }
  const today = manilaCalendarDate();
  const plans = await loadPlansForItem(item);
  // the scan shortcuts have their own check button
  const scanned = firstParam(search.scanned) === "1";
  const showStock =
    item.itemType === ItemType.SUPPLY && canManage && item.status !== ItemStatus.RETIRED;

  return (
    <div className="page item-detail-page">
      <div className="page-inner space-y-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <Link href="/dashboard/inventory" className="accent-link text-sm font-semibold">
              ← Inventory
            </Link>
            <h1 className="title mt-4 text-3xl sm:text-4xl">
              <OptimisticText entity={`item:${item.id}`} field="name">
                {item.name}
              </OptimisticText>
            </h1>
            <p className="muted mt-2 text-sm">
              {item.assetTag ? "Asset tag " : "QR code "}
              <span className="asset-code item-tag">{item.assetTag ?? item.qrCode}</span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            {canManage ? (
              <EditRecordLink
                href={`/dashboard/inventory/${item.id}?edit=1#edit-record`}
                className="primary-button rounded-lg px-4 py-2.5 text-center text-sm font-semibold"
              />
            ) : null}
            {canManage && !scanned ? (
              <MarkCheckedButton
                itemId={item.id}
                className="secondary-button rounded-lg px-4 py-2.5 text-center text-sm font-semibold"
              />
            ) : null}
            {canManage ? (
              <Link
                href={`/dashboard/maintenance?item=${item.id}`}
                className="secondary-button rounded-lg px-4 py-2.5 text-center text-sm font-semibold"
              >
                Report an issue
              </Link>
            ) : null}
            <Link
              href={`/dashboard/inventory/${item.id}/label`}
              className="secondary-button rounded-lg px-4 py-2.5 text-center text-sm font-semibold"
            >
              Print QR code
            </Link>
          </div>
        </header>

        {scanned ? (
          <ScanStrip
            item={item}
            onLoan={item.borrowRequests.some((request) => request.status === "BORROWED")}
          />
        ) : null}

        <div className="item-record-layout grid gap-6 xl:grid-cols-[minmax(0,1fr)_24rem]">
          <div className="space-y-6">
            <ItemSummary item={item} customFields={customFields} stockShown={showStock} />
            {showStock ? <StockCard item={item} /> : null}
            <ComputerSection item={item} canManage={canManage} suggestions={hardware} />
            <ItemHistory item={item} plans={plans} today={today} />
          </div>

          {canManage ? (
            <ItemEditPanel
              item={item}
              categories={categories}
              customFields={customFields}
              locations={locations}
              open={firstParam(search.edit) === "1"}
            />
          ) : (
            <aside className="notice h-fit rounded-lg px-5 py-4 text-sm">
              You can only view this item.
            </aside>
          )}
        </div>
      </div>
    </div>
  );
}
