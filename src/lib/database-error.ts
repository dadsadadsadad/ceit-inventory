import { Prisma } from "@prisma/client";

// P2002 already exists, P2003 still used elsewhere, P2025 not found, P2034 write conflict
export function isDatabaseError(error: unknown, ...codes: string[]) {
  return error instanceof Prisma.PrismaClientKnownRequestError && codes.includes(error.code);
}
