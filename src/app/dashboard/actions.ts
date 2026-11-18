"use server";

import { revalidatePath } from "next/cache";

import { auditEventData } from "@/lib/audit-event";
import { maxDashboardNoteLength } from "@/lib/dashboard-layout";
import { FormError, formAction } from "@/lib/form-action";
import { requireWriteAccess } from "@/lib/inventory-auth";
import { prisma } from "@/prisma";

const sharedDashboardNoteScope = "shared-dashboard";

function dashboardNoteContent(formData: FormData) {
  const value = formData.get("content");
  if (typeof value !== "string") {
    throw new FormError("Enter a valid note.");
  }

  const content = value.trim();
  if (content.length > maxDashboardNoteLength) {
    throw new FormError(
      `Dashboard notes must be ${maxDashboardNoteLength.toLocaleString()} characters or fewer.`,
    );
  }

  return content;
}

export async function saveDashboardNote(formData: FormData) {
  return formAction(async () => {
    const actor = await requireWriteAccess();
    const content = dashboardNoteContent(formData);

    await prisma.$transaction(async (tx) => {
      const existing = await tx.dashboardNote.findUnique({
        where: { scope: sharedDashboardNoteScope },
        select: { id: true },
      });
      await tx.dashboardNote.upsert({
        where: { scope: sharedDashboardNoteScope },
        create: { scope: sharedDashboardNoteScope, content, updatedByName: actor.username },
        update: { content, updatedByName: actor.username },
      });
      await tx.inventoryAudit.create({
        data: auditEventData({
          action: existing ? "UPDATED" : "CREATED",
          actor,
          entity: {
            id: sharedDashboardNoteScope,
            label: "Shared dashboard note",
            type: "dashboard-note",
          },
          metadata: { activityKind: "dashboard-note", contentLength: content.length },
          summary: existing ? "Note updated." : "Note created.",
        }),
      });
    });

    revalidatePath("/dashboard");
    revalidatePath("/dashboard/activity");
  });
}
