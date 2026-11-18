import { manilaDateTimeText } from "@/lib/manila-date";

// quote cells, escape formulas, dates in manila time
function cell(value: unknown) {
  const text = value instanceof Date ? manilaDateTimeText(value) : String(value ?? "");
  // a plain negative number like -10 can't be a formula, so it stays a number
  const formula = /^[\s\u0000-\u001f]*[=+\-@]/.test(text) && !/^-\d+(\.\d+)?$/.test(text);
  const safeText = formula ? `'${text}` : text;
  return `"${safeText.replaceAll('"', '""')}"`;
}

export function createCsv(rows: unknown[][]) {
  return rows.map((row) => row.map(cell).join(",")).join("\r\n");
}
