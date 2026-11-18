"use server";

import { ItemStatus, PublicRequestKind } from "@prisma/client";
import { redirect } from "next/navigation";
import { after } from "next/server";

import { auditEventData } from "@/lib/audit-event";
import { runTransaction } from "@/lib/database-transaction";
import { FormError, formAction } from "@/lib/form-action";
import { optionalText, textOfLength } from "@/lib/form-fields";
import { assertFormToken } from "@/lib/form-token";
import { notifyProblemReport } from "@/lib/notify-events";
import { enforcePublicRequestRateLimit } from "@/lib/public-request-protection";
import { isInventoryQrCode } from "@/lib/qr-code";
import { refreshInventoryViews } from "@/lib/refresh-inventory";

export async function submitIssueReport(formData: FormData) {
  return formAction(async () => {
    if (formData.get("website")) {
      throw new FormError("Couldn't send. Try again.");
    }
    const qrCode = optionalText(formData, "qrCode", 128) ?? "";
    if (!isInventoryQrCode(qrCode)) {
      throw new FormError("Invalid QR code.");
    }
    assertFormToken(`issue:${qrCode}`, String(formData.get("formToken") ?? ""));
    const reporterName = textOfLength(formData, "reporterName", "Your name", 2, 120);
    const title = textOfLength(formData, "title", "Issue title", 3, 120);
    const description = textOfLength(formData, "description", "What happened", 10, 2_000);
    await enforcePublicRequestRateLimit(PublicRequestKind.ISSUE);
    // reuse an identical open report
    let created = false;
    const itemId = await runTransaction(async (tx) => {
      const item = await tx.inventoryItem.findUnique({
        where: { qrCode },
        select: { id: true, status: true },
      });
      if (!item || item.status === ItemStatus.RETIRED) {
        throw new FormError("This item can't take reports. Ask CEIT staff.");
      }
      const duplicate = await tx.maintenanceTicket.findFirst({
        where: {
          inventoryItemId: item.id,
          source: "QR",
          status: "OPEN",
          title: { equals: title, mode: "insensitive" },
          description,
        },
      });
      if (!duplicate) {
        created = true;
        const ticket = await tx.maintenanceTicket.create({
          data: {
            inventoryItemId: item.id,
            title,
            description,
            source: "QR",
            reportedByName: reporterName,
          },
        });
        await tx.inventoryAudit.create({
          data: auditEventData({
            action: "REQUESTED",
            entity: {
              id: ticket.id,
              itemId: item.id,
              label: title,
              type: "maintenance-ticket",
            },
            metadata: { source: "public-qr", priority: "NORMAL", reportedBy: reporterName },
            summary: `Reported (QR) by ${reporterName}: ${title}.`,
          }),
        });
      }
      return item.id;
    });
    if (created) {
      after(() => notifyProblemReport(qrCode, { description, reporterName, title }));
    }
    refreshInventoryViews(itemId);
    redirect(`/scan/${encodeURIComponent(qrCode)}?issue=sent`);
  });
}
