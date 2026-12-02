import "server-only";

import { prisma } from "@/prisma";

const activeByName = {
  where: { isActive: true },
  orderBy: { name: "asc" as const },
  select: { id: true, name: true },
};

export function loadRooms() {
  return prisma.location.findMany(activeByName);
}

export function loadCategories() {
  return prisma.category.findMany(activeByName);
}
