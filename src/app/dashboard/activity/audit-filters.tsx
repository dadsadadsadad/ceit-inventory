import {
  DateField,
  FilterChip,
  FilterFooter,
  MoreFilters,
  SearchField,
  SelectField,
  TextField,
} from "@/app/components/filter-fields";
import { FilterForm } from "@/app/components/filter-form";

import {
  auditActionLabel,
  auditActions,
  auditViewDescription,
  auditViewLabel,
  auditViews,
  exportPeriods,
  type AuditTrailFilters,
} from "@/lib/audit-trail";
import { exportPeriodLabels } from "@/lib/report-export-filters";

export function AuditFilters({ filters }: { filters: AuditTrailFilters }) {
  const advancedOpen = Boolean(
    filters.actor || filters.action || filters.from || filters.to || filters.period !== "all",
  );

  return (
    <FilterForm label="Audit trail filters" className="filter-bar card rounded-lg">
      <SearchField value={filters.query ?? ""} placeholder="Item, person or change" />
      <fieldset className="filter-chips filter-wide" aria-label="Kind of activity">
        <legend className="sr-only">Kind of activity</legend>
        {auditViews.map((view) => (
          <FilterChip
            key={view}
            type="radio"
            name="view"
            value={view}
            label={auditViewLabel(view)}
            title={auditViewDescription(view)}
            checked={filters.view === view}
          />
        ))}
      </fieldset>
      <p className="filter-wide muted text-sm">{auditViewDescription(filters.view)}</p>
      <FilterFooter>
        <MoreFilters open={advancedOpen}>
          <TextField
            label="Person"
            name="actor"
            value={filters.actor ?? ""}
            placeholder="Name or email"
          />
          <SelectField
            blank="Any type"
            label="Type of event"
            name="action"
            options={auditActions.map((action) => ({
              label: auditActionLabel(action),
              value: action,
            }))}
            value={filters.action}
          />
          <SelectField
            label="Timeframe"
            name="period"
            options={exportPeriods.map((period) => ({
              label: exportPeriodLabels[period],
              value: period,
            }))}
            value={filters.period}
          />
          <DateField label="From" name="from" value={filters.from ?? ""} />
          <DateField label="To" name="to" value={filters.to ?? ""} />
        </MoreFilters>
      </FilterFooter>
    </FilterForm>
  );
}
