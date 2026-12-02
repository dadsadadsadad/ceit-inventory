"use server";

import { UserRole } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";

import { accountWriteError, newPassword } from "@/lib/account-fields";
import { auditEventData } from "@/lib/audit-event";
import { isDatabaseError } from "@/lib/database-error";
import { runTransaction } from "@/lib/database-transaction";
import { FormError, formAction } from "@/lib/form-action";
import { requiredEmail, requiredUsername, requiredUuid } from "@/lib/form-fields";
import { hashPassword, requireUserManager } from "@/lib/inventory-auth";
import { prisma } from "@/prisma";

const roles = Object.values(UserRole);

function idFrom(formData: FormData) {
  return requiredUuid(formData, "id", "Invalid account identifier.");
}

function roleFrom(formData: FormData) {
  const role = String(formData.get("role") ?? "");
  if (!roles.includes(role as UserRole)) {
    throw new FormError("Pick a valid role.");
  }
  return role as UserRole;
}

export async function createUser(formData: FormData) {
  return formAction(async () => {
    const administrator = await requireUserManager();
    const password = newPassword(formData, "password");
    if (!password) {
      throw new FormError("Enter a password.");
    }
    const email = requiredEmail(formData);
    const username = requiredUsername(formData);
    const role = roleFrom(formData);

    try {
      await runTransaction(async (tx) => {
        const account = await tx.user.create({
          data: { email, username, passwordHash: await hashPassword(password), role },
        });
        await tx.inventoryAudit.create({
          data: auditEventData({
            action: "CREATED",
            actor: administrator,
            entity: {
              id: account.id,
              label: `${account.username} | ${account.email}`,
              type: "account",
            },
            metadata: { activityKind: "account", role: account.role, isActive: account.isActive },
            summary: "Account created.",
          }),
        });
      });
    } catch (error) {
      throw accountWriteError(error);
    }

    revalidatePath("/dashboard/users");
    redirect("/dashboard/users");
  });
}

// can't remove the last admin
export async function updateUser(formData: FormData) {
  return formAction(async () => {
    const administrator = await requireUserManager();
    const id = idFrom(formData);
    const role = roleFrom(formData);
    const isActive = formData.get("isActive") === "on";
    const password = newPassword(formData, "password");
    const email = requiredEmail(formData);
    const username = requiredUsername(formData);
    const passwordHash = password ? await hashPassword(password) : null;

    if (id === administrator.id && (!isActive || role !== UserRole.ADMINISTRATOR)) {
      throw new FormError("You can't deactivate or demote your own account.");
    }

    try {
      await runTransaction(async (tx) => {
        const target = await tx.user.findUnique({ where: { id } });
        if (!target) {
          throw new FormError("This account no longer exists.");
        }

        const removesAdministrator =
          target.role === UserRole.ADMINISTRATOR &&
          target.isActive &&
          (!isActive || role !== UserRole.ADMINISTRATOR);
        if (removesAdministrator) {
          const activeAdministratorCount = await tx.user.count({
            where: { role: UserRole.ADMINISTRATOR, isActive: true },
          });
          if (activeAdministratorCount <= 1) {
            throw new FormError("There has to be at least one active admin.");
          }
        }

        const account = await tx.user.update({
          where: { id },
          data: {
            email,
            username,
            role,
            isActive,
            // resetting also unlocks the account
            ...(passwordHash
              ? {
                  passwordHash,
                  failedSignInCount: 0,
                  firstFailedSignInAt: null,
                  lockedUntil: null,
                }
              : {}),
          },
        });
        if (passwordHash || !isActive) {
          await tx.userSession.deleteMany({ where: { userId: id } });
        }
        await tx.inventoryAudit.create({
          data: auditEventData({
            action: "UPDATED",
            actor: administrator,
            entity: {
              id: account.id,
              label: `${account.username} | ${account.email}`,
              type: "account",
            },
            metadata: {
              activityKind: "account",
              changes: {
                email: target.email !== email ? email : undefined,
                isActive: target.isActive !== isActive ? isActive : undefined,
                passwordReset: Boolean(passwordHash),
                role: target.role !== role ? role : undefined,
                username: target.username !== username ? username : undefined,
              },
              sessionsRevoked: Boolean(passwordHash || !isActive),
            },
            summary: "Account updated.",
          }),
        });
      });
    } catch (error) {
      throw accountWriteError(error);
    }

    revalidatePath("/dashboard/users");
    redirect("/dashboard/users");
  });
}

export async function unlockUser(formData: FormData) {
  return formAction(async () => {
    const administrator = await requireUserManager();
    const id = idFrom(formData);
    try {
      const account = await prisma.user.update({
        where: { id },
        data: { failedSignInCount: 0, firstFailedSignInAt: null, lockedUntil: null },
      });
      await prisma.inventoryAudit.create({
        data: auditEventData({
          action: "UPDATED",
          actor: administrator,
          entity: {
            id: account.id,
            label: `${account.username} | ${account.email}`,
            type: "account",
          },
          metadata: { activityKind: "account", changes: { signInLockCleared: true } },
          summary: "Account unlocked.",
        }),
      });
    } catch (error) {
      if (isDatabaseError(error, "P2025")) {
        throw new FormError("This account no longer exists.");
      }
      throw error;
    }
    revalidatePath("/dashboard/users");
  });
}
