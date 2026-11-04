"use client";

import { useRouter } from "next/navigation";

// the cards, compact view and phones have no column headers to sort by
export function InventorySort({
  className,
  current,
  options,
}: {
  className?: string;
  current: string;
  options: { href: string; label: string; value: string }[];
}) {
  const router = useRouter();
  return (
    <label className={className}>
      <span className="sr-only">Sort by</span>
      <select
        value={current}
        onChange={(event) => {
          const option = options.find((entry) => entry.value === event.target.value);
          if (option) {
            router.push(option.href, { scroll: false });
          }
        }}
        className="field rounded-lg px-3 py-2 text-sm"
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
    </label>
  );
}
