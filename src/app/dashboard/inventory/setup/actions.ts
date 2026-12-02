"use server";

import { revalidatePath } from "next/cache";

import { normalizeTagCode, suggestTagCode, tagCodeLength } from "@/lib/asset-tag-code";
import { type AuditActor, auditEventData } from "@/lib/audit-event";
import { isDatabaseError } from "@/lib/database-error";
import { runTransaction } from "@/lib/database-transaction";
import { FormError, formAction } from "@/lib/form-action";
import { optionalText, requiredText, requiredUuid } from "@/lib/form-fields";
import { requireWriteAccess } from "@/lib/inventory-auth";
import { plural } from "@/lib/plural";
import { prisma } from "@/prisma";

function requiredId(formData: FormData) {
  return requiredUuid(formData, "id", "Invalid setup record.");
}

function optionalAssetTagCode(formData: FormData) {
  const value = optionalText(formData, "assetTagCode", 20);
  if (!value) {
    return null;
  }
  const code = normalizeTagCode(value);
  if (!code) {
    throw new FormError(
      `Tag codes use ${tagCodeLength.min} to ${tagCodeLength.max} letters or numbers.`,
    );
  }
  return code;
}

// the typed code, or an unused one made from the name
async function assetTagCode(
  formData: FormData,
  name: string,
  codesInUse: () => PromiseLike<{ assetTagCode: string | null }[]>,
) {
  const supplied = optionalAssetTagCode(formData);
  if (supplied) {
    return supplied;
  }
  const codes = await codesInUse();
  return suggestTagCode(
    name,
    codes.map((row) => row.assetTagCode),
  );
}

function codesOfOthers(currentId?: string) {
  return {
    where: currentId ? { id: { not: currentId } } : undefined,
    select: { assetTagCode: true },
  };
}

function refreshSetupPages() {
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/inventory/setup");
  revalidatePath("/dashboard/inventory/new");
  revalidatePath("/dashboard/inventory");
}

function setupWriteError(error: unknown, label: "category" | "room") {
  if (isDatabaseError(error, "P2002")) {
    return new FormError(`A ${label} with that name or code already exists.`);
  }
  if (isDatabaseError(error, "P2025")) {
    return new FormError(`This ${label} no longer exists.`);
  }
  // an item got assigned in the meantime
  if (isDatabaseError(error, "P2003")) {
    return new FormError(`An item was just added to this ${label}, so it can't be deleted.`);
  }
  return error;
}

// saves the change and its audit entry together
async function saveSetup(label: "category" | "room", work: Parameters<typeof runTransaction>[0]) {
  try {
    await runTransaction(work);
  } catch (error) {
    throw setupWriteError(error, label);
  }
  refreshSetupPages();
}

async function categoryData(formData: FormData, currentId?: string) {
  const name = requiredText(formData, "name");
  return {
    name,
    assetTagCode: await assetTagCode(formData, name, () =>
      prisma.category.findMany(codesOfOthers(currentId)),
    ),
    description: optionalText(formData, "description", 2_000),
  };
}

async function locationData(formData: FormData, currentId?: string) {
  const name = requiredText(formData, "name");
  return {
    name,
    assetTagCode: await assetTagCode(formData, name, () =>
      prisma.location.findMany(codesOfOthers(currentId)),
    ),
    roomNumber: optionalText(formData, "roomNumber", 100),
    description: optionalText(formData, "description", 2_000),
  };
}

function setupAudit(
  type: "category" | "location",
  record: { id: string; name: string },
  event: {
    action: "CREATED" | "UPDATED" | "DELETED";
    actor: AuditActor;
    metadata?: Record<string, string | boolean | null>;
    summary: string;
  },
) {
  return {
    data: auditEventData({
      action: event.action,
      actor: event.actor,
      entity: { id: record.id, label: record.name, type },
      metadata: { activityKind: "configuration", ...event.metadata },
      summary: event.summary,
    }),
  };
}

export async function createCategory(formData: FormData) {
  return formAction(async () => {
    const actor = await requireWriteAccess();
    const data = await categoryData(formData);
    await saveSetup("category", async (tx) => {
      const category = await tx.category.create({ data });
      await tx.inventoryAudit.create(
        setupAudit("category", category, {
          action: "CREATED",
          actor,
          metadata: { assetTagCode: category.assetTagCode },
          summary: "Category created.",
        }),
      );
    });
  });
}

export async function updateCategory(formData: FormData) {
  return formAction(async () => {
    const actor = await requireWriteAccess();
    const id = requiredId(formData);
    const data = await categoryData(formData, id);
    await saveSetup("category", async (tx) => {
      const category = await tx.category.update({ where: { id }, data });
      await tx.inventoryAudit.create(
        setupAudit("category", category, {
          action: "UPDATED",
          actor,
          metadata: { assetTagCode: category.assetTagCode },
          summary: "Category updated.",
        }),
      );
    });
  });
}

export async function createLocation(formData: FormData) {
  return formAction(async () => {
    const actor = await requireWriteAccess();
    const data = await locationData(formData);
    await saveSetup("room", async (tx) => {
      const location = await tx.location.create({ data });
      await tx.inventoryAudit.create(
        setupAudit("location", location, {
          action: "CREATED",
          actor,
          metadata: {
            assetTagCode: location.assetTagCode,
            roomNumber: location.roomNumber ?? "",
          },
          summary: "Room created.",
        }),
      );
    });
  });
}

export async function updateLocation(formData: FormData) {
  return formAction(async () => {
    const actor = await requireWriteAccess();
    const id = requiredId(formData);
    const data = await locationData(formData, id);
    await saveSetup("room", async (tx) => {
      const location = await tx.location.update({ where: { id }, data });
      await tx.inventoryAudit.create(
        setupAudit("location", location, {
          action: "UPDATED",
          actor,
          metadata: {
            assetTagCode: location.assetTagCode,
            roomNumber: location.roomNumber ?? "",
          },
          summary: "Room updated.",
        }),
      );
    });
  });
}

export async function setCategoryActive(formData: FormData) {
  return formAction(async () => {
    const actor = await requireWriteAccess();
    const id = requiredId(formData);
    const isActive = String(formData.get("isActive")) === "true";
    await saveSetup("category", async (tx) => {
      const category = await tx.category.update({ where: { id }, data: { isActive } });
      await tx.inventoryAudit.create(
        setupAudit("category", category, {
          action: "UPDATED",
          actor,
          metadata: { isActive },
          summary: `Category ${isActive ? "activated" : "deactivated"}.`,
        }),
      );
    });
  });
}

export async function setLocationActive(formData: FormData) {
  return formAction(async () => {
    const actor = await requireWriteAccess();
    const id = requiredId(formData);
    const isActive = String(formData.get("isActive")) === "true";
    await saveSetup("room", async (tx) => {
      const location = await tx.location.update({ where: { id }, data: { isActive } });
      await tx.inventoryAudit.create(
        setupAudit("location", location, {
          action: "UPDATED",
          actor,
          metadata: { isActive },
          summary: `Room ${isActive ? "activated" : "deactivated"}.`,
        }),
      );
    });
  });
}

function requireDeleteConfirmation(formData: FormData) {
  if (requiredText(formData, "confirmation", 16) !== "DELETE") {
    throw new FormError("Type DELETE to confirm.");
  }
}

// deleting a category or room would delete its schedules too
function requireNoPlans(label: "category" | "room", plans: number) {
  if (plans > 0) {
    throw new FormError(
      `This ${label} is used by ${plural(plans, "maintenance schedule")}. Change or remove ${plans === 1 ? "it" : "them"} first, or deactivate the ${label}.`,
    );
  }
}

const usedBy = {
  _count: { select: { items: true, plans: true } },
  id: true,
  name: true,
};

export async function deleteCategory(formData: FormData) {
  return formAction(async () => {
    const actor = await requireWriteAccess();
    const id = requiredId(formData);
    requireDeleteConfirmation(formData);

    await saveSetup("category", async (tx) => {
      const category = await tx.category.findUnique({ where: { id }, select: usedBy });
      if (!category) {
        throw new FormError("This category no longer exists.");
      }
      if (category._count.items > 0) {
        throw new FormError(
          `Reassign or remove the ${plural(category._count.items, "inventory record")} in this category first, or deactivate it.`,
        );
      }
      requireNoPlans("category", category._count.plans);

      await tx.inventoryAudit.create(
        setupAudit("category", category, {
          action: "DELETED",
          actor,
          summary: "Category permanently deleted.",
        }),
      );
      await tx.category.delete({ where: { id } });
    });
  });
}

export async function deleteLocation(formData: FormData) {
  return formAction(async () => {
    const actor = await requireWriteAccess();
    const id = requiredId(formData);
    requireDeleteConfirmation(formData);

    await saveSetup("room", async (tx) => {
      const location = await tx.location.findUnique({ where: { id }, select: usedBy });
      if (!location) {
        throw new FormError("This room no longer exists.");
      }
      if (location._count.items > 0) {
        throw new FormError(
          `Move or remove the ${plural(location._count.items, "inventory record")} in this room first.`,
        );
      }
      requireNoPlans("room", location._count.plans);

      await tx.inventoryAudit.create(
        setupAudit("location", location, {
          action: "DELETED",
          actor,
          summary: "Room permanently deleted.",
        }),
      );
      await tx.location.delete({ where: { id } });
    });
  });
}
