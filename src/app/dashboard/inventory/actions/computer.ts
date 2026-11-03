"use server";

import { AuditAction } from "@prisma/client";
import { redirect } from "next/navigation";

import { auditActorName } from "@/lib/audit-event";
import { FormError, formAction } from "@/lib/form-action";
import { requireWriteAccess } from "@/lib/inventory-auth";
import { canHaveComputerDetails } from "@/lib/inventory-pc";
import { refreshInventoryViews } from "@/lib/refresh-inventory";
import { prisma } from "@/prisma";

import {
  computerData,
  licenseFields,
  optionalDate,
  optionalText,
  requireComputerForItem,
  requiredId,
  requiredText,
  updatedFields,
} from "./shared";

export async function addComputerDetails(formData: FormData) {
  return formAction(async () => {
    const actor = await requireWriteAccess();
    const itemId = requiredId(formData, "itemId");
    const item = await prisma.inventoryItem.findUniqueOrThrow({
      where: { id: itemId },
      include: { computer: true },
    });
    if (item.computer || !canHaveComputerDetails(item)) {
      throw new FormError(
        "PC details can only be added to a single equipment item marked as a PC.",
      );
    }

    await prisma.$transaction([
      prisma.computer.create({
        data: { itemId, ...computerData(formData), lastCheckedAt: new Date() },
      }),
      prisma.inventoryItem.update({ where: { id: itemId }, data: { lastCheckedAt: new Date() } }),
      prisma.inventoryAudit.create({
        data: {
          itemId,
          action: AuditAction.UPDATED,
          summary: "PC details added.",
          actorId: actor.id,
          actorName: auditActorName(actor),
          metadata: { source: "manual" },
        },
      }),
    ]);

    refreshInventoryViews(itemId);
    redirect(`/dashboard/inventory/${itemId}`);
  });
}

export async function updateComputerDetails(formData: FormData) {
  return formAction(async () => {
    const actor = await requireWriteAccess();
    const itemId = requiredId(formData, "itemId");
    const computerId = requiredId(formData, "computerId");
    const computer = await requireComputerForItem(itemId, computerId);
    const data = computerData(formData, true);
    const changes = updatedFields(computer, data);

    await prisma.$transaction([
      prisma.computer.update({ where: { id: computer.id }, data }),
      prisma.inventoryItem.update({
        where: { id: itemId },
        data: { lastCheckedAt: data.lastCheckedAt },
      }),
      prisma.inventoryAudit.create({
        data: {
          itemId,
          action: AuditAction.UPDATED,
          summary: "PC details updated.",
          actorId: actor.id,
          actorName: auditActorName(actor),
          metadata: { changes },
        },
      }),
    ]);

    refreshInventoryViews(itemId);
    redirect(`/dashboard/inventory/${itemId}`);
  });
}

// same name in any case counts as the same program, like the bulk update
async function assertNewSoftwareName(computerId: string, name: string, exceptId?: string) {
  const existing = await prisma.computerSoftware.findFirst({
    where: {
      computerId,
      name: { equals: name, mode: "insensitive" },
      ...(exceptId ? { id: { not: exceptId } } : {}),
    },
    select: { name: true },
  });
  if (existing) {
    throw new FormError(`This PC already has ${existing.name}. Edit that entry instead.`);
  }
}

export async function addComputerSoftware(formData: FormData) {
  return formAction(async () => {
    const actor = await requireWriteAccess();
    const itemId = requiredId(formData, "itemId");
    const computerId = requiredId(formData, "computerId");
    await requireComputerForItem(itemId, computerId);
    const name = requiredText(formData, "name", 255);
    await assertNewSoftwareName(computerId, name);

    await prisma.$transaction([
      prisma.computerSoftware.create({
        data: {
          computerId,
          name,
          version: optionalText(formData, "version", 255),
          ...licenseFields(formData),
          installedAt: optionalDate(formData, "installedAt"),
        },
      }),
      prisma.inventoryAudit.create({
        data: {
          itemId,
          action: AuditAction.UPDATED,
          summary: `Software added: ${name}.`,
          actorId: actor.id,
          actorName: auditActorName(actor),
          metadata: { software: name },
        },
      }),
    ]);

    refreshInventoryViews(itemId);
    redirect(`/dashboard/inventory/${itemId}`);
  });
}

export async function updateComputerSoftware(formData: FormData) {
  return formAction(async () => {
    const actor = await requireWriteAccess();
    const itemId = requiredId(formData, "itemId");
    const computerId = requiredId(formData, "computerId");
    const id = requiredId(formData, "id");
    await requireComputerForItem(itemId, computerId);
    const software = await prisma.computerSoftware.findFirst({ where: { id, computerId } });
    if (!software) {
      throw new FormError("This software entry no longer exists.");
    }
    const data = {
      name: requiredText(formData, "name", 255),
      version: optionalText(formData, "version", 255),
      ...licenseFields(formData),
      installedAt: optionalDate(formData, "installedAt"),
    };
    await assertNewSoftwareName(computerId, data.name, software.id);

    await prisma.$transaction([
      prisma.computerSoftware.update({ where: { id: software.id }, data }),
      prisma.inventoryAudit.create({
        data: {
          itemId,
          action: AuditAction.UPDATED,
          summary: `Software updated: ${data.name}.`,
          actorId: actor.id,
          actorName: auditActorName(actor),
          metadata: { changes: updatedFields(software, data) },
        },
      }),
    ]);

    refreshInventoryViews(itemId);
    redirect(`/dashboard/inventory/${itemId}`);
  });
}

export async function removeComputerSoftware(formData: FormData) {
  return formAction(async () => {
    const actor = await requireWriteAccess();
    const itemId = requiredId(formData, "itemId");
    const computerId = requiredId(formData, "computerId");
    const id = requiredId(formData, "id");
    await requireComputerForItem(itemId, computerId);
    const software = await prisma.computerSoftware.findFirst({ where: { id, computerId } });
    if (!software) {
      throw new FormError("This software entry no longer exists.");
    }

    await prisma.$transaction([
      prisma.computerSoftware.delete({ where: { id: software.id } }),
      prisma.inventoryAudit.create({
        data: {
          itemId,
          action: AuditAction.UPDATED,
          summary: `Software removed: ${software.name}.`,
          actorId: actor.id,
          actorName: auditActorName(actor),
          metadata: { software: software.name },
        },
      }),
    ]);

    refreshInventoryViews(itemId);
    redirect(`/dashboard/inventory/${itemId}`);
  });
}
