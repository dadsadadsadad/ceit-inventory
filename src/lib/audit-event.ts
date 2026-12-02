import { AuditAction, Prisma } from "@prisma/client";

export type AuditActor = { email?: string | null; id: string; username?: string | null };

type AuditEventInput = {
  action: AuditAction;
  actor?: AuditActor | null;
  entity?: {
    id?: string | null;
    itemId?: string | null;
    label?: string | null;
    type: string;
  };
  metadata?: Prisma.InputJsonObject;
  summary: string;
};

function auditActorName(actor?: AuditActor | null) {
  const username = actor?.username?.trim();
  const email = actor?.email?.trim();
  return username && email ? `${username} | ${email}` : username || email || null;
}

// who did it, for audit rows
export function auditActor(actor?: AuditActor | null) {
  return { actorId: actor?.id ?? null, actorName: auditActorName(actor) };
}

export function auditEventData({
  action,
  actor,
  entity,
  metadata,
  summary,
}: AuditEventInput): Prisma.InventoryAuditUncheckedCreateInput {
  return {
    action,
    ...auditActor(actor),
    entityId: entity?.id ?? null,
    entityLabel: entity?.label ?? null,
    entityType: entity?.type ?? null,
    itemId: entity?.itemId ?? null,
    metadata,
    summary,
  };
}
