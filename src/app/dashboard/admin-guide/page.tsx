import Link from "next/link";
import type { ReactNode } from "react";

import { PageHeader } from "@/app/components/page-header";

import { borrowPolicyFromEnvironment } from "@/lib/borrow-policy";
import { borrowerDataRetentionDays } from "@/lib/borrower-retention-policy";
import { requireUserManagementPageAccess } from "@/lib/inventory-auth";
import { mailConfigured } from "@/lib/notifications";
import { plural } from "@/lib/plural";

import { Command } from "./command";
import { GuideContents } from "./contents";

export const dynamic = "force-dynamic";
export const metadata = { title: "Admin guide · CEIT Inventory" };

const groups = [
  {
    title: "The basics",
    sections: [
      { id: "setup", title: "How it's put together" },
      { id: "accounts", title: "Accounts" },
      { id: "settings", title: "Settings in Vercel" },
    ],
  },
  {
    title: "Making changes",
    sections: [
      { id: "code", title: "Working on the code" },
      { id: "deploy", title: "Putting out a change" },
      { id: "migrations", title: "Database updates" },
    ],
  },
  {
    title: "Looking after the data",
    sections: [
      { id: "backups", title: "Backups" },
      { id: "move", title: "Moving the database" },
      { id: "outage", title: "When the database is down" },
    ],
  },
  {
    title: "Day to day",
    sections: [
      { id: "email", title: "Email" },
      { id: "labels", title: "QR labels" },
      { id: "upkeep", title: "Routine upkeep" },
      { id: "limits", title: "Limits" },
    ],
  },
] as const;

type SectionId = (typeof groups)[number]["sections"][number]["id"];

type Fact = { label: string; value: ReactNode; note?: string };
type Check = { label: string; value: string; ok: boolean; note?: string };

// where the site's data lives, without the password
function databaseFact(): Fact {
  const fromSchool = Boolean(process.env.SCHOOL_DATABASE_URL);
  const address = process.env.SCHOOL_DATABASE_URL ?? process.env.DATABASE_URL ?? "";
  const source = fromSchool ? "SCHOOL_DATABASE_URL" : "DATABASE_URL";
  try {
    const url = new URL(address);
    // supabase puts the project id in the pooler user name or the direct host
    const project = /supabase\.(com|co)$/.test(url.hostname)
      ? (url.username.split(".")[1] ?? url.hostname.split(".")[1])
      : null;
    return {
      label: "Database",
      value: project ? `Supabase project ${project}` : url.hostname,
      note: `From ${source}.`,
    };
  } catch {
    return { label: "Database", value: "Not set", note: "Set DATABASE_URL in Vercel." };
  }
}

function codeFact(): Fact {
  const owner = process.env.VERCEL_GIT_REPO_OWNER;
  const repo = process.env.VERCEL_GIT_REPO_SLUG;
  const commit = process.env.VERCEL_GIT_COMMIT_SHA;
  if (!owner || !repo) {
    return { label: "Code", value: "Not running on Vercel" };
  }
  return {
    label: "Code",
    value: (
      <a
        href={`https://github.com/${owner}/${repo}`}
        className="accent-link"
        target="_blank"
        rel="noreferrer"
      >
        {owner}/{repo}
      </a>
    ),
    note: [process.env.VERCEL_GIT_COMMIT_REF, commit?.slice(0, 7)].filter(Boolean).join(", "),
  };
}

function serverChecks(): Check[] {
  const siteAddress = process.env.NEXT_PUBLIC_APP_URL;
  const mail = mailConfigured();
  const dailyJob = Boolean(process.env.CRON_SECRET);
  const formSecret = Boolean(process.env.REQUEST_RATE_LIMIT_SECRET);
  return [
    {
      label: "Site address",
      value: siteAddress ? "Set" : "Not set",
      ok: Boolean(siteAddress),
      note: siteAddress ?? "QR labels can't be printed until NEXT_PUBLIC_APP_URL is set.",
    },
    {
      label: "Email",
      value: mail ? "Set up" : "Not set up",
      ok: mail,
      note: mail ? undefined : "Nothing is emailed until the SMTP settings are added.",
    },
    {
      label: "Daily job",
      value: dailyJob ? "Set up" : "Not set up",
      ok: dailyJob,
      note: dailyJob
        ? undefined
        : "Add CRON_SECRET so summaries go out and old borrower details get cleared.",
    },
    {
      label: "Form secret",
      value: formSecret ? "Set" : "Not set",
      ok: formSecret,
      note: formSecret
        ? undefined
        : "Set REQUEST_RATE_LIMIT_SECRET before moving the database. The database address is used until then.",
    },
  ];
}

function serverFacts(): Fact[] {
  const policy = borrowPolicyFromEnvironment();
  return [
    databaseFact(),
    codeFact(),
    {
      label: "Borrower details",
      value: `Kept ${plural(borrowerDataRetentionDays(process.env.BORROWER_DATA_RETENTION_DAYS), "day")} after a request ends`,
    },
    {
      label: "Borrowing rules",
      value: `Reserve up to ${plural(policy.maxAdvanceDays, "day")} ahead, borrow for up to ${plural(policy.maxLoanDays, "day")} (${policy.maxTotalLoanDays} with extensions), ${plural(policy.maxActiveRequestsPerStudent, "open request")} per student`,
      note: `Missed pickups lapse after ${plural(policy.pickupGraceHours, "hour")}, unanswered requests after ${plural(policy.pendingHoldHours, "hour")}.`,
    },
  ];
}

function Group({ children, title }: { children: ReactNode; title: string }) {
  return (
    <section className="guide-group">
      <h2>{title}</h2>
      <div className="card rounded-lg">{children}</div>
    </section>
  );
}

function Section({ id, children }: { id: SectionId; children: ReactNode }) {
  const title = groups
    .flatMap((group) => [...group.sections])
    .find((section) => section.id === id)?.title;
  return (
    <section id={id} className="guide-section" aria-labelledby={`${id}-heading`}>
      <h3 id={`${id}-heading`}>{title}</h3>
      <div className="guide-text">{children}</div>
    </section>
  );
}

function Entry({ children, term }: { children: ReactNode; term: ReactNode }) {
  return (
    <div>
      <dt>{term}</dt>
      <dd>{children}</dd>
    </div>
  );
}

function To({ id, children }: { id: SectionId; children: ReactNode }) {
  return (
    <a href={`#${id}`} className="accent-link">
      {children}
    </a>
  );
}

export default async function AdminGuidePage() {
  await requireUserManagementPageAccess();
  const owner = process.env.VERCEL_GIT_REPO_OWNER;
  const repo = process.env.VERCEL_GIT_REPO_SLUG;
  const cloneAddress =
    owner && repo ? `https://github.com/${owner}/${repo}.git` : "<repository address>";

  return (
    <div className="page">
      <div className="page-inner space-y-6">
        <PageHeader
          title="Admin guide"
          description="How the site runs and how to look after it. Only admins can see this page."
        />

        <section className="card rounded-lg p-5 sm:p-6" aria-labelledby="server-heading">
          <h2 id="server-heading" className="text-lg font-semibold">
            This server
          </h2>
          <p className="muted mt-1 text-sm leading-6">
            Read from this deployment&apos;s settings. Passwords and secrets are never shown.
          </p>
          <dl className="server-checks">
            {serverChecks().map((check) => (
              <div key={check.label}>
                <dt>{check.label}</dt>
                <dd>
                  <span
                    className={`status-pill ${check.ok ? "status-pill-positive" : "status-pill-pending"}`}
                  >
                    {check.value}
                  </span>
                  {check.note ? <p className="muted text-sm">{check.note}</p> : null}
                </dd>
              </div>
            ))}
          </dl>
          <dl className="guide-list">
            {serverFacts().map((fact) => (
              <Entry key={fact.label} term={fact.label}>
                {fact.value}
                {fact.note ? <span className="muted block text-sm">{fact.note}</span> : null}
              </Entry>
            ))}
          </dl>
        </section>

        <div className="guide-layout">
          <GuideContents groups={groups} />

          <div className="guide-body">
            <Group title="The basics">
              <Section id="setup">
                <p>The site runs on three services, each with its own login:</p>
                <dl className="guide-list">
                  <Entry term="GitHub">Keeps the code and its history.</Entry>
                  <Entry term="Vercel">
                    Builds the code and runs the website. Anything pushed to the <code>main</code>{" "}
                    branch goes live by itself a few minutes later.
                  </Entry>
                  <Entry term="Supabase">
                    Runs the PostgreSQL database. Everything the site knows is in there: items,
                    photos, borrowing, repairs, accounts and the audit trail.
                  </Entry>
                </dl>
                <p>
                  What connects them is a set of settings in Vercel called environment variables:
                  the database address, the secrets and the email login. They aren&apos;t part of
                  the code, so nothing secret is on GitHub.
                </p>
                <p className="guide-note">
                  If these accounts belong to a student, move the GitHub repository, the Vercel
                  project and the Supabase project to accounts the department owns before that
                  person leaves. Each service has a transfer option in its settings.
                </p>
              </Section>

              <Section id="accounts">
                <ul>
                  <li>
                    Admins can do everything, including managing accounts and reading this page.
                    Faculty staff can do everything else.
                  </li>
                  <li>
                    Add people, change roles, reset passwords and unlock accounts on the{" "}
                    <Link href="/dashboard/users" className="accent-link">
                      Users
                    </Link>{" "}
                    page. Resetting a password or deactivating an account signs that person out on
                    every device.
                  </li>
                  <li>
                    Five wrong passwords lock an account for 15 minutes. Unlock it from Users if
                    they can&apos;t wait.
                  </li>
                  <li>
                    There always has to be at least one active admin, and nobody can deactivate or
                    demote their own account.
                  </li>
                  <li>
                    Students don&apos;t have accounts. They borrow, return and report problems from
                    the QR label pages.
                  </li>
                </ul>
                <p>
                  A brand new, empty database has no one to sign in with. Create the first admin
                  from a computer with the code (see <To id="code">Working on the code</To>):
                </p>
                <Command>npm run db:create-admin -- yourname you@example.com</Command>
                <p>It prints a temporary password. Sign in and change it in Settings.</p>
              </Section>

              <Section id="settings">
                <p>
                  In Vercel, open the project, then <strong>Settings</strong> and{" "}
                  <strong>Environment Variables</strong>. Changes only apply to new deployments, so
                  after saving, open <strong>Deployments</strong>, pick the latest one and choose{" "}
                  <strong>Redeploy</strong> from its menu.
                </p>
                <dl className="guide-list guide-settings">
                  <Entry
                    term={
                      <>
                        <code>DATABASE_URL</code> <span>Required</span>
                      </>
                    }
                  >
                    The database the site uses. For Supabase, copy the Transaction pooler address
                    from the project&apos;s <strong>Connect</strong> button (port 6543) and add{" "}
                    <code>?pgbouncer=true</code> to the end.
                  </Entry>
                  <Entry term={<code>SCHOOL_DATABASE_URL</code>}>
                    Used instead of <code>DATABASE_URL</code> on the school&apos;s own PostgreSQL
                    server. If both are set, this one wins.
                  </Entry>
                  <Entry
                    term={
                      <>
                        <code>NEXT_PUBLIC_APP_URL</code> <span>Required</span>
                      </>
                    }
                  >
                    The site&apos;s public address. It&apos;s printed into every QR code, see{" "}
                    <To id="labels">QR labels</To>.
                  </Entry>
                  <Entry term={<code>REQUEST_RATE_LIMIT_SECRET</code>}>
                    Signs public forms and remembered devices. 32 or more random characters.
                  </Entry>
                  <Entry term={<code>CRON_SECRET</code>}>
                    Lets the daily job run (summary emails and clearing old borrower details). 32 or
                    more random characters.
                  </Entry>
                  <Entry
                    term={
                      <>
                        <code>SMTP_HOST</code> <code>SMTP_PORT</code> <code>SMTP_USER</code>{" "}
                        <code>SMTP_PASS</code> <code>MAIL_FROM</code>
                      </>
                    }
                  >
                    Sending email, see <To id="email">Email</To>.
                  </Entry>
                  <Entry term={<code>BORROWER_DATA_RETENTION_DAYS</code>}>
                    Days to keep borrower names and numbers after a request ends. 30 to 730, 365 if
                    left out.
                  </Entry>
                  <Entry
                    term={
                      <>
                        <code>BORROW_MAX_ADVANCE_DAYS</code> <code>BORROW_MAX_LOAN_DAYS</code>{" "}
                        <code>BORROW_MAX_TOTAL_LOAN_DAYS</code>{" "}
                        <code>BORROW_MAX_ACTIVE_REQUESTS</code>{" "}
                        <code>BORROW_PICKUP_GRACE_HOURS</code>{" "}
                        <code>BORROW_PENDING_HOLD_HOURS</code>
                      </>
                    }
                  >
                    Borrowing rules. Leave them out to keep the values shown under This server.
                  </Entry>
                  <Entry term={<code>DB_POOL_MAX</code>}>
                    Database connections per server, 1 to 20, 5 if left out. Only lower it if the
                    database complains about too many connections.
                  </Entry>
                </dl>
                <p>
                  Leave <code>DIRECT_URL</code> out of Vercel, it&apos;s only for database updates
                  from your own computer. <code>INVENTORY_DB_SCHEMA</code> and{" "}
                  <code>FORM_TOKEN_MIN_AGE_MS</code> are for tests and should never be set on the
                  live site.
                </p>
                <p>To make a random secret, run this on any computer with Node.js:</p>
                <Command>
                  {`node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"`}
                </Command>
              </Section>
            </Group>

            <Group title="Making changes">
              <Section id="code">
                <p>You need Node.js 22 and Git. Get the code and install it:</p>
                <Command>{`git clone ${cloneAddress}`}</Command>
                <Command>{`cd ${repo ?? "ceit-inventory"}`}</Command>
                <Command>npm install</Command>
                <p>
                  Copy <code>.env.example</code> to <code>.env.local</code> and fill in the database
                  addresses, then start it at <code>http://localhost:3000</code>:
                </p>
                <Command>npm run dev</Command>
                <p>
                  Pointed at the live database, anything you change locally changes the real data,
                  so use a spare database for experiments. <code>docs/code-guide.md</code> explains
                  how the code is laid out.
                </p>
              </Section>

              <Section id="deploy">
                <ol>
                  <li>
                    Make the change on a computer with the code and run the checks:{" "}
                    <code>npm run verify</code> and <code>npm run test:unit</code>.
                  </li>
                  <li>
                    If the change adds a folder under <code>prisma/migrations</code>, update the
                    database first (see <To id="migrations">Database updates</To>). Code that
                    expects a new column fails until the database has it.
                  </li>
                  <li>
                    Push to <code>main</code>. GitHub runs the same checks (the{" "}
                    <strong>Actions</strong> tab) and Vercel builds and publishes the site, which
                    takes two to three minutes. Vercel&apos;s <strong>Deployments</strong> tab shows
                    how far along it is.
                  </li>
                  <li>Open the site and try what you changed.</li>
                </ol>
                <p>
                  To undo a bad change, open the last deployment that worked in Vercel and choose{" "}
                  <strong>Instant Rollback</strong>, or revert the commit in Git and push again.
                  Rolling back the code doesn&apos;t undo a database update.
                </p>
                <p>
                  The site runs in Singapore (<code>sin1</code> in <code>vercel.json</code>) because
                  the database is there. If the database moves to another region, change this too,
                  or every page gets slow.
                </p>
              </Section>

              <Section id="migrations">
                <p>
                  Changes to the database&apos;s structure live in <code>prisma/migrations</code>,
                  one folder per change, applied in order. Never edit a folder that has already been
                  applied.
                </p>
                <ol>
                  <li>
                    Make a backup first (see <To id="backups">Backups</To>).
                  </li>
                  <li>
                    On your computer, put the database&apos;s direct address in{" "}
                    <code>.env.local</code> as <code>DIRECT_URL</code>. For Supabase that&apos;s the
                    Session pooler address from <strong>Connect</strong> (port 5432).
                  </li>
                  <li>
                    Apply the changes, then check that nothing is left:
                    <Command>npm run db:migrate:deploy</Command>
                    <Command>npm run test:db</Command>
                  </li>
                </ol>
              </Section>
            </Group>

            <Group title="Looking after the data">
              <Section id="backups">
                <p>
                  Supabase&apos;s free plan doesn&apos;t keep backups you can restore, only paid
                  plans do. Make your own at least once a week and before every database update. A
                  backup is one file with every record and photo:
                </p>
                <Command>npm run db:backup</Command>
                <p>
                  It goes in the <code>backups</code> folder of the project, named with the date and
                  time. It reads from <code>DIRECT_URL</code> in <code>.env.local</code>, or{" "}
                  <code>DATABASE_URL</code> if that&apos;s missing. Sign-in sessions aren&apos;t
                  included, so after a restore everyone signs in again.
                </p>
                <p>
                  Backups contain borrower names, student numbers and contact numbers. Keep them in
                  a private place like a department drive, never put them on GitHub, and delete the
                  ones you no longer need. Git already ignores the <code>backups</code> folder.
                </p>
                <p>
                  A restore only goes into a new, empty database, so it can&apos;t overwrite live
                  data by mistake:
                </p>
                <ol>
                  <li>
                    Point <code>DIRECT_URL</code> in <code>.env.local</code> at the new database.
                  </li>
                  <li>
                    Run <code>npm run db:migrate:deploy</code> to create its tables.
                  </li>
                  <li>
                    Restore the file:
                    <Command>
                      npm run db:restore -- backups/ceit-inventory-2026-12-02-14-30.jsonl
                    </Command>
                  </li>
                </ol>
                <p>
                  Either everything comes back or nothing does. To switch the site over afterwards,
                  follow <To id="move">Moving the database</To>. Try a restore into a spare database
                  once a term so you know the backups work.
                </p>
              </Section>

              <Section id="move">
                <p>For a new Supabase project or the school&apos;s own server:</p>
                <ol>
                  <li>
                    Back up the current database with <code>npm run db:backup</code>.
                  </li>
                  <li>
                    Set up the new one. For Supabase, pick the Singapore region and keep the
                    database password somewhere safe. For the school server, follow{" "}
                    <code>docs/school-postgresql.md</code> in the repository.
                  </li>
                  <li>
                    Restore the backup into it (see <To id="backups">Backups</To>).
                  </li>
                  <li>
                    In Vercel, change <code>DATABASE_URL</code> (or set{" "}
                    <code>SCHOOL_DATABASE_URL</code>) and redeploy.
                  </li>
                  <li>Sign in, open a few items and scan a label to check.</li>
                  <li>Keep the old database for a week or two before deleting it.</li>
                </ol>
                <p>
                  Set <code>REQUEST_RATE_LIMIT_SECRET</code> first if it isn&apos;t set yet. Without
                  it the secret comes from the database address, so public forms that are open
                  during the move would have to be reloaded.
                </p>
              </Section>

              <Section id="outage">
                <p>
                  If nobody can sign in and pages say the site didn&apos;t load, the database is
                  usually paused or unreachable. Open the project in Supabase first.
                </p>
                <dl className="guide-list">
                  <Entry term="Paused">
                    Supabase pauses free projects after about a week with little use. Open the
                    project and resume it. A paused project can be resumed for 90 days.
                  </Entry>
                  <Entry term="Won't come back">
                    If resuming fails, use <strong>Contact support</strong> on the project page. If
                    you can&apos;t wait, restore your latest backup into a new project and switch
                    the site over (see <To id="move">Moving the database</To>). The backup Supabase
                    offers on that page is in its own format and is restored with Supabase&apos;s
                    guide, not <code>npm run db:restore</code>.
                  </Entry>
                  <Entry term="Keeping it awake">
                    With <code>CRON_SECRET</code> set, the daily job uses the database every morning
                    and afternoon, which is usually enough to stop a free project from pausing. A
                    paid Supabase plan never pauses.
                  </Entry>
                </dl>
                <p>
                  This page needs the database to open, so the same notes are also in the
                  repository&apos;s <code>README.md</code> and <code>docs</code> folder.
                </p>
              </Section>
            </Group>

            <Group title="Day to day">
              <Section id="email">
                <p>
                  Nothing is emailed until the SMTP settings are in Vercel. A Gmail account works:
                </p>
                <ol>
                  <li>
                    Turn on 2-Step Verification for the Google account, then create an app password
                    at <code>myaccount.google.com/apppasswords</code>.
                  </li>
                  <li>
                    Set <code>SMTP_HOST</code> to <code>smtp.gmail.com</code>,{" "}
                    <code>SMTP_PORT</code> to <code>465</code>, <code>SMTP_USER</code> to the
                    address, <code>SMTP_PASS</code> to the app password and <code>MAIL_FROM</code>{" "}
                    to something like <code>CEIT Inventory &lt;address&gt;</code>.
                  </li>
                  <li>
                    Set <code>CRON_SECRET</code> too, or the daily summaries won&apos;t go out.
                  </li>
                  <li>
                    Redeploy, then use <strong>Send me a test email</strong> in{" "}
                    <Link href="/dashboard/settings" className="accent-link">
                      Settings
                    </Link>
                    .
                  </li>
                </ol>
                <p>
                  Each person picks what they get in their own Settings. Summaries go out around 7
                  AM and 4 PM Philippine time and are skipped when there&apos;s nothing to report.
                </p>
              </Section>

              <Section id="labels">
                <p>
                  Every QR code holds the full address of its item&apos;s page, built from{" "}
                  <code>NEXT_PUBLIC_APP_URL</code>. Set it to the real public address before
                  printing and avoid changing it later, because labels already printed keep pointing
                  at the old address. If the site has to move, keep the old address redirecting to
                  the new one until the labels are reprinted.
                </p>
                <p>
                  Scan pages have to open without a login. If Vercel&apos;s Deployment Protection is
                  on for the live address, turn it off there, or students land on a Vercel login
                  screen.
                </p>
                <p>
                  Print on A4 at 100% scale with headers and footers off, and test one sheet before
                  a big batch.
                </p>
              </Section>

              <Section id="upkeep">
                <dl className="guide-list">
                  <Entry term="Every week">
                    Make a backup with <code>npm run db:backup</code>.
                  </Entry>
                  <Entry term="Every month">
                    <code>npm run db:maintenance</code> shows what it would clean up, then{" "}
                    <code>npm run db:maintenance -- --apply</code> deletes expired sign-ins and old
                    rate limit records. It never touches items, borrowing, repairs or the audit
                    trail.
                  </Entry>
                  <Entry term="Now and then">
                    Look for failures in GitHub&apos;s Actions tab and Vercel&apos;s Deployments
                    tab, check the Advisors page in Supabase, and deactivate accounts of people who
                    have left.
                  </Entry>
                </dl>
                <p>
                  Borrower details clear themselves once the retention period is over, both when
                  staff open the dashboard and in the daily job.{" "}
                  <code>npm run db:purge-borrower-data</code> does it right away.
                </p>
              </Section>

              <Section id="limits">
                <dl className="guide-list">
                  <Entry term="Sign in">
                    5 wrong passwords lock an account for 15 minutes. 30 failures from one network
                    in 15 minutes block that network.
                  </Entry>
                  <Entry term="Sessions">7 days, up to 5 devices per account.</Entry>
                  <Entry term="Public forms">
                    8 per device and 60 per network every 15 minutes, for each form.
                  </Entry>
                  <Entry term="Imports">10 MB and 1,000 rows per file.</Entry>
                  <Entry term="Photos">4 per item, 3 MB each.</Entry>
                  <Entry term="QR labels">100 per batch, 500 with Select all matching.</Entry>
                  <Entry term="Reports">500 rows on screen, 2,000 in a PDF, 10,000 in a CSV.</Entry>
                  <Entry term="Bulk changes">10,000 records at once.</Entry>
                  <Entry term="New units">50 at a time.</Entry>
                  <Entry term="Extra fields">40 fields, answers up to 500 characters.</Entry>
                </dl>
              </Section>
            </Group>
          </div>
        </div>
      </div>
    </div>
  );
}
