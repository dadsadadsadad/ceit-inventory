import { PageHeader } from "@/app/components/page-header";

import { requireInventoryAccess } from "@/lib/inventory-auth";
import { prisma } from "@/prisma";

import { CustomFieldEditor, NewCustomField } from "./_components/custom-field-editor";
import { NewRecord, RecordEditor } from "./_components/record-editor";

export const dynamic = "force-dynamic";
export const metadata = { title: "Rooms and categories · CEIT Inventory" };

export default async function InventorySetupPage() {
  await requireInventoryAccess();
  const withItems = {
    orderBy: { name: "asc" },
    include: { _count: { select: { items: true } } },
  } as const;
  const [categories, rooms, fields] = await Promise.all([
    prisma.category.findMany(withItems),
    prisma.location.findMany(withItems),
    prisma.customField.findMany({ orderBy: [{ sortOrder: "asc" }, { createdAt: "asc" }] }),
  ]);
  const codes = (records: { assetTagCode: string | null }[]) =>
    records.flatMap((record) => (record.assetTagCode ? [record.assetTagCode] : []));
  const categoryCodes = codes(categories);
  const roomCodes = codes(rooms);
  // a real code from the other list makes the example tag believable
  const forRooms = { usedCodes: roomCodes, otherCode: categoryCodes[0] ?? "CAT" };
  const forCategories = { usedCodes: categoryCodes, otherCode: roomCodes[0] ?? "ROOM" };
  const choices = categories.map(({ id, name }) => ({ id, name }));

  return (
    <div className="page settings-page">
      <div className="page-inner space-y-6">
        <PageHeader
          title="Rooms and categories"
          description="Rooms, item categories and extra fields used across the inventory."
        />

        <p className="muted max-w-2xl text-sm leading-6">
          Inactive rooms and categories stay on old items. Codes are used in{" "}
          <code>CATEGORY-ROOM-0001</code> asset tags, like <code>ROBOT-LAB1-0001</code>.
        </p>

        <div className="grid items-start gap-6 xl:grid-cols-2">
          <section className="card setup-card rounded-lg">
            <h2 className="text-lg font-semibold">Rooms</h2>
            <NewRecord kind="room" {...forRooms} />
            {rooms.length ? (
              rooms.map((room) => (
                <RecordEditor key={room.id} kind="room" record={room} {...forRooms} />
              ))
            ) : (
              <p className="muted text-sm">No rooms yet.</p>
            )}
          </section>

          <section className="card setup-card rounded-lg">
            <h2 className="text-lg font-semibold">Item categories</h2>
            <NewRecord kind="category" {...forCategories} />
            {categories.length ? (
              categories.map((category) => (
                <RecordEditor
                  key={category.id}
                  kind="category"
                  record={category}
                  {...forCategories}
                />
              ))
            ) : (
              <p className="muted text-sm">No categories yet.</p>
            )}
          </section>
        </div>

        <section className="card setup-card rounded-lg">
          <h2 className="text-lg font-semibold">Extra fields</h2>
          <p className="muted mt-1 text-sm leading-6">
            Extra details you want to track on items, like a funding source.
          </p>
          <NewCustomField categories={choices} />
          {fields.length ? (
            fields.map((field) => (
              <CustomFieldEditor key={field.id} field={field} categories={choices} />
            ))
          ) : (
            <p className="muted text-sm">No extra fields yet.</p>
          )}
        </section>
      </div>
    </div>
  );
}
