import { UserRole, type Prisma } from "@prisma/client";
import Link from "next/link";

import { FeedbackForm } from "@/app/components/feedback-form";
import { FilterFooter, SearchField, SelectField } from "@/app/components/filter-fields";
import { FilterForm } from "@/app/components/filter-form";
import { PageHeader } from "@/app/components/page-header";
import { PasswordInput } from "@/app/components/password-input";
import { SubmitButton } from "@/app/components/submit-button";

import { requireUserManagementPageAccess } from "@/lib/inventory-auth";
import { formatManilaDate } from "@/lib/manila-date";
import { accountRoles, roleLabel } from "@/lib/roles";
import { firstParam, textParam, type RawParam } from "@/lib/search-params";
import { everyTermMatches, searchTerms } from "@/lib/search-terms";
import { prisma } from "@/prisma";

import { createUser, unlockUser, updateUser } from "./actions";

export const dynamic = "force-dynamic";
export const metadata = { title: "Users · CEIT Inventory" };

type SearchParams = { add?: RawParam; q?: RawParam; role?: RawParam; status?: RawParam };

const statusFilters = ["active", "inactive", "locked"] as const;

export default async function UsersPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const actor = await requireUserManagementPageAccess();
  const search = await searchParams;
  const now = new Date();
  const query = textParam(search.q);
  const adding = firstParam(search.add) === "1";
  const requestedRole = firstParam(search.role);
  const role = Object.values(UserRole).includes(requestedRole as UserRole)
    ? (requestedRole as UserRole)
    : undefined;
  const requestedStatus = firstParam(search.status);
  const status = statusFilters.find((value) => value === requestedStatus);
  const where: Prisma.UserWhereInput = {
    ...(role ? { role } : {}),
    ...(status === "active" ? { isActive: true } : {}),
    ...(status === "inactive" ? { isActive: false } : {}),
    ...(status === "locked" ? { lockedUntil: { gt: now } } : {}),
    ...(searchTerms(query).length
      ? {
          AND: everyTermMatches<Prisma.UserWhereInput>(searchTerms(query), (term) => [
            { email: { contains: term, mode: "insensitive" } },
            { username: { contains: term, mode: "insensitive" } },
          ]),
        }
      : {}),
  };
  const users = await prisma.user.findMany({
    where,
    orderBy: [{ isActive: "desc" }, { email: "asc" }],
    select: {
      id: true,
      email: true,
      username: true,
      role: true,
      isActive: true,
      lockedUntil: true,
      updatedAt: true,
    },
  });
  // sign-ins are only kept in the audit trail
  const signIns = await prisma.inventoryAudit.groupBy({
    by: ["entityId"],
    where: {
      action: "SIGNED_IN",
      entityType: "session",
      entityId: { in: users.map((user) => user.id) },
    },
    _max: { createdAt: true },
  });
  const lastSignIn = new Map(signIns.map((entry) => [entry.entityId, entry._max.createdAt]));

  return (
    <div className="page users-page">
      <div className="page-inner space-y-6">
        <PageHeader
          title="Users"
          description="Add accounts, change roles and reset passwords."
          actions={
            <Link href="/dashboard/users?add=1#add-account" className="primary-button">
              Add account
            </Link>
          }
        />

        {adding ? (
          <section id="add-account" className="card scroll-mt-6 rounded-lg p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">Add account</h2>
              <Link href="/dashboard/users" className="accent-link text-sm font-semibold">
                Close form
              </Link>
            </div>
            <FeedbackForm
              action={createUser}
              createPreview={{ titleField: "username", detailFields: ["email", "role"] }}
              className="account-grid mt-5"
            >
              <label>
                <span className="text-sm font-semibold">Email address *</span>
                <input
                  required
                  type="email"
                  name="email"
                  autoComplete="email"
                  maxLength={254}
                  className="field mt-2 w-full"
                  placeholder="staff@school.edu"
                />
              </label>
              <label>
                <span className="text-sm font-semibold">Username *</span>
                <input
                  required
                  name="username"
                  autoComplete="username"
                  minLength={3}
                  maxLength={32}
                  pattern={"[A-Za-z0-9._\\-]{3,32}"}
                  title="3-32 letters, numbers, . _ or -"
                  className="field mt-2 w-full"
                  placeholder="ceit.staff"
                />
              </label>
              <div>
                <label>
                  <span className="text-sm font-semibold">Role *</span>
                  <select
                    name="role"
                    defaultValue={UserRole.STAFF}
                    aria-describedby="role-hint-new"
                    className="field mt-2 w-full"
                  >
                    {accountRoles.map((role) => (
                      <option key={role.value} value={role.value}>
                        {role.label}
                      </option>
                    ))}
                  </select>
                </label>
                <RoleHint id="role-hint-new" />
              </div>
              <PasswordInput
                label="Initial password *"
                hint="At least 8 characters, with a letter and a number."
                required
                minLength={8}
                maxLength={256}
                name="password"
                className="field w-full"
                autoComplete="new-password"
              />
              <SubmitButton pendingLabel="Creating..." className="primary-button">
                Create account
              </SubmitButton>
            </FeedbackForm>
          </section>
        ) : null}

        <FilterForm className="filter-bar card rounded-lg" label="Account filters">
          <SearchField value={query} placeholder="Username or email" />
          <SelectField
            blank="Any type"
            label="Account type"
            name="role"
            options={accountRoles}
            value={role}
          />
          <SelectField
            blank="Any status"
            label="Status"
            name="status"
            options={[
              { label: "Active", value: "active" },
              { label: "Inactive", value: "inactive" },
              { label: "Locked after failed sign-ins", value: "locked" },
            ]}
            value={status}
          />
          <FilterFooter />
        </FilterForm>

        <section className="card overflow-hidden rounded-lg">
          <div className="divider flex flex-wrap items-center justify-between gap-2 border-b px-5 py-4">
            <h2 className="text-lg font-semibold">Existing accounts</h2>
            <p className="muted text-sm">
              Resetting a password or deactivating signs the user out everywhere.
            </p>
          </div>
          {users.length === 0 ? (
            <p className="muted px-5 py-6 text-sm">No accounts found.</p>
          ) : null}
          <div className="divide-y" style={{ borderColor: "var(--border)" }}>
            {users.map((user) => (
              <details key={user.id} className="section-disclosure px-5 py-4">
                <summary className="flex cursor-pointer flex-wrap items-center justify-between gap-3 text-sm">
                  <span>
                    <strong>
                      {user.username}
                      {user.id === actor.id ? " (you)" : ""}
                    </strong>
                    <span className="muted mt-1 block break-all font-normal">{user.email}</span>
                    <span className="muted mt-1 block text-xs font-normal">
                      {lastSignIn.get(user.id)
                        ? `Last signed in ${formatManilaDate(lastSignIn.get(user.id)!, {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                            hour: "numeric",
                            minute: "2-digit",
                          })}`
                        : "Not signed in yet"}
                    </span>
                  </span>
                  <span className="flex items-center gap-3">
                    <span className="muted font-normal">{roleLabel(user.role)}</span>
                    {user.lockedUntil && user.lockedUntil > now ? (
                      <span className="status-pill status-pill-critical">Locked</span>
                    ) : null}
                    <span
                      className={`status-pill ${user.isActive ? "status-pill-positive" : "status-pill-retired"}`}
                    >
                      {user.isActive ? "Active" : "Inactive"}
                    </span>
                    <span className="accent-link font-semibold">Edit account</span>
                  </span>
                </summary>
                <FeedbackForm
                  action={updateUser}
                  resetOnSuccess={false}
                  revision={user.updatedAt.toISOString()}
                  savedValues={{ role: user.role }}
                  className="account-grid divider mt-4 border-t pt-5"
                >
                  <input type="hidden" name="id" value={user.id} />
                  <label>
                    <span className="text-sm font-semibold">Email address</span>
                    <input
                      required
                      type="email"
                      name="email"
                      defaultValue={user.email}
                      autoComplete="email"
                      maxLength={254}
                      className="field mt-2 w-full"
                    />
                  </label>
                  <label>
                    <span className="text-sm font-semibold">Username</span>
                    <input
                      required
                      name="username"
                      defaultValue={user.username}
                      autoComplete="username"
                      minLength={3}
                      maxLength={32}
                      pattern={"[A-Za-z0-9._\\-]{3,32}"}
                      title="3-32 letters, numbers, . _ or -"
                      className="field mt-2 w-full"
                    />
                  </label>
                  <div>
                    <label>
                      <span className="text-sm font-semibold">Role</span>
                      <select
                        name="role"
                        defaultValue={user.role}
                        aria-describedby={`role-hint-${user.id}`}
                        className="field mt-2 w-full"
                      >
                        {accountRoles.map((role) => (
                          <option key={role.value} value={role.value}>
                            {role.label}
                          </option>
                        ))}
                      </select>
                    </label>
                    <RoleHint id={`role-hint-${user.id}`} />
                  </div>
                  <PasswordInput
                    label="New password"
                    minLength={8}
                    maxLength={256}
                    name="password"
                    className="field w-full"
                    autoComplete="new-password"
                    placeholder="Leave blank to keep"
                  />
                  <label className="flex items-center gap-2 text-sm font-semibold">
                    <input
                      type="checkbox"
                      name="isActive"
                      defaultChecked={user.isActive}
                      className="h-4 w-4"
                    />
                    Active
                  </label>
                  <SubmitButton pendingLabel="Saving..." className="secondary-button">
                    Save account
                  </SubmitButton>
                </FeedbackForm>
                {user.lockedUntil && user.lockedUntil > now ? (
                  <FeedbackForm
                    action={unlockUser}
                    successMessage="Sign-in lock cleared."
                    className="divider mt-4 flex flex-wrap items-center gap-3 border-t pt-4"
                  >
                    <input type="hidden" name="id" value={user.id} />
                    <p className="muted text-sm">
                      Locked after failed sign-ins until{" "}
                      {formatManilaDate(user.lockedUntil, { hour: "numeric", minute: "2-digit" })}.
                    </p>
                    <SubmitButton pendingLabel="Unlocking..." className="secondary-button py-2">
                      Unlock account
                    </SubmitButton>
                  </FeedbackForm>
                ) : null}
              </details>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

function RoleHint({ id }: { id: string }) {
  return (
    <span id={id} className="muted mt-1.5 block text-xs leading-5">
      {accountRoles.map((role) => `${role.label}: ${role.description.toLowerCase()}`).join(" ")}
    </span>
  );
}
