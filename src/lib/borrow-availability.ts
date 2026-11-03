import { ItemStatus, ItemType, type Prisma } from "@prisma/client";

export const borrowableInventoryStatuses = [ItemStatus.OK, ItemStatus.WORKING] as const;

// equipment that can go out on loan right now
export const readyToLendWhere = {
  itemType: ItemType.ASSET,
  status: { in: [...borrowableInventoryStatuses] },
  category: { isActive: true },
  location: { isActive: true },
} satisfies Prisma.InventoryItemWhereInput;

export function canBorrowInventoryStatus(status: ItemStatus) {
  return borrowableInventoryStatuses.includes(
    status as (typeof borrowableInventoryStatuses)[number],
  );
}

// public pages show what can still be requested, not the raw stock
export function availableBorrowQuantity(quantity: number, pendingQuantity: number) {
  return Math.max(0, quantity - pendingQuantity);
}

// tracked assets stay at quantity 1 and switch to DEPLOYED when checked out, old grouped records still use quantity until split
export function usesIndividualAssetCheckout(
  item: { itemType: ItemType; quantity: number },
  requestedQuantity: number,
) {
  return item.itemType === ItemType.ASSET && item.quantity === 1 && requestedQuantity === 1;
}
