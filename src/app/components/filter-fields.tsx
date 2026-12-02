import Link from "next/link";
import type { ReactNode } from "react";

import { ClearFiltersButton } from "./filter-form";

type Option = { label: string; value: string };

export function SearchField({ placeholder, value }: { placeholder: string; value: string }) {
  return (
    <label className="filter-search">
      <span className="field-label">Search</span>
      <input
        type="search"
        enterKeyHint="search"
        aria-keyshortcuts="/"
        name="q"
        defaultValue={value}
        maxLength={120}
        className="field mt-2 w-full"
        placeholder={placeholder}
      />
    </label>
  );
}

// blank is the label of the "no filter" option
export function SelectField({
  blank,
  label,
  long = false,
  name,
  options,
  value,
}: {
  blank?: string;
  label: string;
  long?: boolean;
  name: string;
  options: readonly Option[];
  value?: string;
}) {
  return (
    <label className={long ? "filter-long" : undefined}>
      <span className="field-label">{label}</span>
      <select name={name} defaultValue={value ?? ""} className="field mt-2 w-full">
        {blank ? <option value="">{blank}</option> : null}
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}

export function RoomField({
  rooms,
  value,
}: {
  rooms: { id: string; name: string }[];
  value?: string;
}) {
  return (
    <SelectField
      blank="All rooms"
      label="Room"
      name="location"
      options={rooms.map((room) => ({ label: room.name, value: room.id }))}
      value={value}
    />
  );
}

export function TextField({
  label,
  name,
  placeholder,
  value,
}: {
  label: string;
  name: string;
  placeholder?: string;
  value: string;
}) {
  return (
    <label>
      <span className="field-label">{label}</span>
      <input
        name={name}
        defaultValue={value}
        maxLength={120}
        className="field mt-2 w-full"
        placeholder={placeholder}
      />
    </label>
  );
}

export function DateField({ label, name, value }: { label: string; name: string; value: string }) {
  return (
    <label>
      <span className="field-label">{label}</span>
      <input type="date" name={name} defaultValue={value} className="field mt-2 w-full" />
    </label>
  );
}

export function CheckField({
  checked,
  label,
  name,
  value = "1",
}: {
  checked: boolean;
  label: string;
  name: string;
  value?: string;
}) {
  return (
    <label className="filter-check flex items-center gap-2 text-sm">
      <input
        type="checkbox"
        name={name}
        value={value}
        defaultChecked={checked}
        className="h-4 w-4"
      />
      {label}
    </label>
  );
}

export function FilterChip({
  checked,
  label,
  name,
  title,
  type = "checkbox",
  value,
}: {
  checked: boolean;
  label: string;
  name: string;
  title?: string;
  type?: "checkbox" | "radio";
  value: string;
}) {
  return (
    <label className="filter-chip" title={title}>
      <input type={type} name={name} value={value} defaultChecked={checked} />
      <span>{label}</span>
    </label>
  );
}

export function MoreFilters({ children, open }: { children: ReactNode; open: boolean }) {
  return (
    <details className="filter-disclosure" open={open}>
      <summary className="cursor-pointer text-sm font-semibold">More filters</summary>
      <div className="filter-more">{children}</div>
    </details>
  );
}

// extra filters on the left, the buttons on the right
export function FilterFooter({ children, report }: { children?: ReactNode; report?: string }) {
  return (
    <div className="filter-footer">
      <div className="filter-extras">{children}</div>
      <div className="filter-actions">
        <ClearFiltersButton className="filter-clear secondary-button">
          Clear all filters
        </ClearFiltersButton>
        {report ? (
          <Link href={report} className="secondary-button">
            Open as report
          </Link>
        ) : null}
      </div>
    </div>
  );
}
