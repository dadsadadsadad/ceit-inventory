import Link from "next/link";

import { PageHeader } from "@/app/components/page-header";

import { loadHardwareSuggestions } from "@/lib/computer-queries";
import { loadCustomFields } from "@/lib/custom-field-queries";
import { requireInventoryManagementPageAccess } from "@/lib/inventory-auth";
import { prisma } from "@/prisma";

import { NewInventoryForm } from "./new-inventory-form";

export const dynamic = "force-dynamic";
export const metadata = { title: "Add item · CEIT Inventory" };

export default async function NewInventoryItemPage() {
  await requireInventoryManagementPageAccess();
  const [categories, locations, pcCounts, customFields, hardwareSuggestions] = await Promise.all([
    prisma.category.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.location.findMany({
      where: { isActive: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true },
    }),
    prisma.inventoryItem.groupBy({
      by: ["locationId"],
      where: { isComputer: true },
      _count: { _all: true },
    }),
    loadCustomFields(),
    loadHardwareSuggestions(),
  ]);
  const ready = categories.length > 0 && locations.length > 0;
  const pcCountsByLocation = new Map(
    pcCounts.map((entry) => [entry.locationId, entry._count._all]),
  );

  return (
    <div className="page new-item-page">
      <div className="page-narrow space-y-6">
        <PageHeader
          back={{ href: "/dashboard/inventory", label: "Inventory" }}
          title="Add item"
          description="Add equipment or stock."
        />
        {!ready ? (
          <div className="notice rounded-lg px-5 py-4 text-sm">
            Add a room and a category in{" "}
            <Link href="/dashboard/inventory/setup" className="accent-link font-semibold">
              Rooms and categories
            </Link>{" "}
            first.
          </div>
        ) : (
          <NewInventoryForm
            categories={categories}
            customFields={customFields}
            hardwareSuggestions={hardwareSuggestions}
            locations={locations.map((location) => ({
              ...location,
              nextPcNumber: (pcCountsByLocation.get(location.id) ?? 0) + 1,
            }))}
          />
        )}
      </div>
    </div>
  );
}
