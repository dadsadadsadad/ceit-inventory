import { manilaCalendarDate } from "@/lib/manila-date";
import { formatPeso } from "@/lib/reports/format";

export function dateValue(value?: Date | null) {
  return value ? value.toISOString().slice(0, 10) : "";
}

// use the manila date so it matches what's displayed
export function manilaDateValue(value?: Date | null) {
  return value ? manilaCalendarDate(value) : "";
}

export function displayPurchasePrice(value?: { toString: () => string } | null) {
  return formatPeso(value) || "Not recorded";
}

export function TextField({
  name,
  label: fieldLabel,
  value,
  type = "text",
  placeholder,
  required = false,
  maxLength,
  max,
  min,
  step,
  readOnly = false,
}: {
  name: string;
  label: string;
  value?: string | number | null;
  type?: string;
  placeholder?: string;
  required?: boolean;
  maxLength?: number;
  max?: number;
  min?: number;
  step?: number;
  readOnly?: boolean;
}) {
  return (
    <label>
      <span className="text-sm font-semibold">{fieldLabel}</span>
      <input
        name={name}
        type={type}
        defaultValue={value ?? ""}
        placeholder={placeholder}
        required={required}
        max={max}
        maxLength={maxLength}
        min={min}
        step={step}
        readOnly={readOnly}
        className="field mt-2 w-full"
      />
    </label>
  );
}

export function Detail({
  label: detailLabel,
  children,
  wide = false,
}: {
  label: string;
  children: React.ReactNode;
  wide?: boolean;
}) {
  return (
    <div className={wide ? "detail-wide" : undefined}>
      <dt className="detail-label">{detailLabel}</dt>
      <dd className="mt-1 break-words text-sm font-semibold">{children}</dd>
    </div>
  );
}
