import "server-only";

import { ItemType, type Prisma } from "@prisma/client";

import { prisma } from "@/prisma";

import { outOfServiceStatuses } from "./inventory-attention";
import { defaultLowStockThreshold } from "./stock-level";

export function lowStockWhere(): Prisma.InventoryItemWhereInput {
  return {
    itemType: ItemType.SUPPLY,
    status: { notIn: outOfServiceStatuses },
    OR: [
      { lowStockThreshold: null, quantity: { lte: defaultLowStockThreshold } },
      {
        lowStockThreshold: { not: null },
        quantity: { lte: prisma.inventoryItem.fields.lowStockThreshold },
      },
    ],
  };
}

export function outOfStockWhere(): Prisma.InventoryItemWhereInput {
  return {
    itemType: ItemType.SUPPLY,
    status: { notIn: outOfServiceStatuses },
    quantity: { lte: 0 },
  };
}
