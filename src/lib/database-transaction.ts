import { Prisma } from "@prisma/client";

import { prisma } from "@/prisma";

import { isDatabaseError } from "./database-error";

// serializable, tried again when another save got in the way
export async function runTransaction<T>(
  work: (tx: Prisma.TransactionClient) => Promise<T>,
  { attempts = 3, retryCodes = ["P2034"] } = {},
): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await prisma.$transaction(work, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      });
    } catch (error) {
      if (attempt >= attempts || !isDatabaseError(error, ...retryCodes)) {
        throw error;
      }
    }
  }
}
