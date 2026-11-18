import { ItemType } from "@prisma/client";

import { ItemPhotoGallery } from "@/app/components/item-photo-gallery";
import { OptimisticStatus, OptimisticText } from "@/app/components/optimistic-state";
import { StockBadge, WarrantyBadge } from "@/app/components/stock-badge";

import {
  customFieldsFor,
  formatCustomValue,
  readCustomValues,
  type CustomFieldDefinition,
} from "@/lib/custom-fields";
import { humanizeEnum } from "@/lib/labels";
import { formatReportDay } from "@/lib/reports/format";
import { warrantyState, warrantyStateLabel } from "@/lib/warranty";

import { Detail, displayPurchasePrice } from "./item-fields";
import type { ItemRecord } from "./item-record";

export function ItemSummary({
  customFields,
  item,
  stockShown = false,
}: {
  customFields: CustomFieldDefinition[];
  item: ItemRecord;
  stockShown?: boolean;
}) {
  const extraValues = readCustomValues(item.customFields);
  const extraFields = customFieldsFor(customFields, item).filter(
    (field) => formatCustomValue(field, extraValues[field.id]) !== null,
  );
  const warranty = warrantyState(item.warrantyEndsAt);
  const isSupply = item.itemType === ItemType.SUPPLY;
  return (
    <>
      <article className="card rounded-lg p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-semibold">Record summary</h2>
          <div className="flex flex-wrap items-center gap-2">
            {/* the stock card below already says it */}
            {stockShown ? null : <StockBadge item={item} showCount />}
            <WarrantyBadge endsAt={item.warrantyEndsAt} />
            <OptimisticStatus entity={`item:${item.id}`} value={item.status} />
          </div>
        </div>
        <div className="mt-5 flex flex-col gap-5 sm:flex-row">
          {item.photos.length ? (
            <ItemPhotoGallery
              itemId={item.id}
              itemName={item.name}
              photos={item.photos.map((photo) => ({
                id: photo.id,
                fileName: photo.fileName,
              }))}
            />
          ) : null}
          <dl className="grid flex-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Detail label="Category">{item.category.name}</Detail>
            <Detail label="Room">
              <OptimisticText entity={`item:${item.id}`} field="location">
                {item.location.name}
              </OptimisticText>
            </Detail>
            <Detail label="Condition">
              <OptimisticText entity={`item:${item.id}`} field="condition">
                {humanizeEnum(item.condition)}
              </OptimisticText>
            </Detail>
            <Detail label="Quantity">
              <OptimisticText entity={`item:${item.id}`} field="quantity">
                {item.quantity}
              </OptimisticText>
            </Detail>
            <Detail label="Manufacturer / model">
              {[item.manufacturer, item.model].filter(Boolean).join(" ") || "Not recorded"}
            </Detail>
            {/* hide empty fields for supplies */}
            {!isSupply || item.serialNumber ? (
              <Detail label="Serial number">{item.serialNumber ?? "Not recorded"}</Detail>
            ) : null}
            <Detail label="Purchased">{formatReportDay(item.purchaseDate)}</Detail>
            {!isSupply || item.warrantyEndsAt ? (
              <Detail label="Warranty">
                {item.warrantyEndsAt
                  ? `${formatReportDay(item.warrantyEndsAt)} · ${warrantyStateLabel(warranty).toLowerCase()}`
                  : "Not recorded"}
              </Detail>
            ) : null}
            <Detail label="Last checked">
              {item.lastCheckedAt ? formatReportDay(item.lastCheckedAt) : "Not checked"}
            </Detail>
            {item.purchasePrice !== null ? (
              <Detail label="Purchase price">{displayPurchasePrice(item.purchasePrice)}</Detail>
            ) : null}
            <Detail label="Record type">
              {item.itemType === ItemType.ASSET ? "Equipment (one unit)" : "Stock (by quantity)"}
            </Detail>
            {extraFields.map((field) => (
              <Detail key={field.id} label={field.label}>
                {formatCustomValue(field, extraValues[field.id])}
              </Detail>
            ))}
          </dl>
        </div>
        {item.notes ? (
          <div className="divider mt-5 border-t pt-5">
            <h3 className="detail-label">Notes</h3>
            <p className="mt-2 whitespace-pre-line text-sm leading-6">{item.notes}</p>
          </div>
        ) : null}
        {item.itemType === ItemType.ASSET && item.quantity > 1 ? (
          <p className="notice mt-5 rounded-lg px-4 py-3 text-sm leading-6">
            Grouped record: {item.quantity} units share one tag and QR code. Split it before moving
            units to other rooms.
          </p>
        ) : null}
      </article>
    </>
  );
}
