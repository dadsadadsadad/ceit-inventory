import "server-only";

import { BorrowStatus } from "@prisma/client";

import { prisma } from "@/prisma";

import { borrowerDataRetentionDays, retentionEndsAt } from "./borrower-retention-policy";
import { hourMs } from "./manila-date";

export function borrowerDataExpiresAt(now = new Date()) {
  return retentionEndsAt(now, borrowerDataRetentionDays(process.env.BORROWER_DATA_RETENTION_DAYS));
}

const purgeIntervalMs = 6 * hourMs;
let lastPurgeStartedAt = 0;

export async function purgeExpiredBorrowerData(now = new Date()) {
  return prisma.borrowRequest.updateMany({
    where: {
      status: { in: [BorrowStatus.RETURNED, BorrowStatus.DECLINED, BorrowStatus.CANCELLED] },
      personalDataExpiresAt: { lte: now },
      studentNumber: { not: "REDACTED" },
    },
    data: {
      borrowerName: "Archived borrower",
      studentNumber: "REDACTED",
      contact: "REDACTED",
      purpose: "Archived borrowing history",
      returnRequestNotes: null,
      staffNotes: null,
    },
  });
}

// runs every few hours when the dashboard loads, the daily cron runs it too once CRON_SECRET is set
export async function purgeExpiredBorrowerDataIfDue(now = new Date()) {
  if (now.getTime() - lastPurgeStartedAt < purgeIntervalMs) {
    return;
  }
  lastPurgeStartedAt = now.getTime();
  try {
    await purgeExpiredBorrowerData(now);
  } catch (error) {
    // ignore, it'll run next time
    lastPurgeStartedAt = 0;
    console.error("Unable to redact expired borrower details", error);
  }
}
