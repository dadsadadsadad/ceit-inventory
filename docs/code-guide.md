# Code guide

## Folders

- `src/app/dashboard/` - staff pages. Form actions are in `actions.ts` (inventory has an `actions/` folder). Bigger pages have a `*-query.ts` for filters and small components in `_components/`.
- `src/app/scan/` - public qr pages (borrow, return, report a problem).
- `src/app/components/` - shared components.
- `src/app/styles/` - css, loaded in this order: `tokens.css`, `preferences.css`, `base.css`, `shell.css`, `components.css`, `pages.css`, `views.css`.
- `src/lib/` - shared logic (auth, dates, borrowing rules, validation, search).
- `src/lib/reports/` - reports. `kinds.ts` lists them, `builders/` has one file per report, and the page, pdf (`pdf/render.ts`) and csv all render the same `ReportModel`.
- `src/proxy.ts` - redirects signed out users away from staff pages. Pages and actions still check the session.
- `src/prisma.ts` - db client. `src/lib/database-transaction.ts` retries serializable transactions.
- `prisma/` - schema and migrations. Don't edit migrations that already ran.
- `scripts/` - db checks, maintenance, backups and test setup.
- `tests/unit/` - vitest. `tests/e2e/` - public pages. `tests/launch/` - staff workflows on a separate test schema.

## Shared pieces

- Page titles: `PageHeader` (`src/app/components/page-header.tsx`) takes the title, description, back link and buttons.
- Empty lists: `EmptyState`. Page links under lists: `Pager`, with `pageOf` from `src/lib/pagination.ts` for the count line. Collapsible form groups: `FormSection`.
- Filter panels: `FilterForm` with the fields in `src/app/components/filter-fields.tsx` (`SearchField`, `SelectField`, `RoomField`, `FilterChip`, `MoreFilters`, `FilterFooter`). Reading them from the URL: `src/lib/search-params.ts`.
- Room and category options for selects: `src/lib/record-options.ts`. Rows on the rooms and categories page: `SetupRow`, `ActiveForm` and `DeleteForm` in `setup/_components/setup-row.tsx`.
- Reading form values in actions: `src/lib/form-fields.ts` (`requiredText`, `enumValue`, `requiredUuid`, `requiredEmail` and so on). Wrap actions in `formAction` so `FormError` messages reach the form. New passwords and account save errors: `src/lib/account-fields.ts`.
- Saving: `runTransaction` (`src/lib/database-transaction.ts`), `isDatabaseError` (`src/lib/database-error.ts`) to check Prisma error codes, and `auditEventData` (`src/lib/audit-event.ts`) for the audit trail.
- Labels shown to people (statuses, item types, scan hints): `src/lib/labels.ts`, `src/lib/inventory-status.ts`, `src/lib/borrow-status.ts`. Loans still out: `outLoanStatuses` in `src/lib/loan-due.ts`. Items still in use: `inServiceWhere` in `src/lib/inventory-attention.ts`.
- Dates: `src/lib/manila-date.ts` for formatting, `src/lib/calendar.ts` for "YYYY-MM-DD" day strings. Money and dates like "Nov 12, 2026": `src/lib/reports/format.ts` (`formatReportDay`, `formatPeso`).
- Counts like "1 record" or "3 records": `plural` in `src/lib/plural.ts`.
- Buttons and inputs: `primary-button`, `secondary-button`, `danger-button` and `field` already have their padding, size and corners. Add utilities only to change them, like `px-3 py-2` for a smaller button.
- Imports go in groups: packages, `@/app/...`, other `@/...`, then relative paths. Files directly in `src/lib/` import each other with `./`.

## Commands

```bash
npm run format
npm run format:check
npm run test:unit
npm run verify
```

## DB maintenance

```bash
npm run db:maintenance
npm run db:maintenance -- --apply
```

Without `--apply` it only prints what it would do. With it, it deletes expired sessions and old rate limit rows. It never touches inventory, borrowing, maintenance or audit data, and doesn't drop test schemas.
