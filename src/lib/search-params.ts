import { stripControlCharacters } from "./clean-text";

export type RawParam = string | string[] | undefined;

// first value if repeated, control chars removed
export function firstParam(value: RawParam) {
  const first = Array.isArray(value) ? value[0] : value;
  return first === undefined ? undefined : stripControlCharacters(first);
}

// capped so huge values can't make a huge offset
export function pageParam(value: RawParam, max = 10_000) {
  const parsed = Number(firstParam(value));
  return Number.isSafeInteger(parsed) && parsed > 0 ? Math.min(parsed, max) : 1;
}

export function textParam(value: RawParam, maxLength = 120) {
  return firstParam(value)?.trim().slice(0, maxLength) ?? "";
}

// the page's own params, first value of each
export function searchParameters(search: Record<string, RawParam>) {
  return filledParams(
    Object.fromEntries(Object.entries(search).map(([key, value]) => [key, firstParam(value)])),
  );
}

// leaves out blank values
export function filledParams(values: Record<string, string | number | null | undefined>) {
  const parameters = new URLSearchParams();
  for (const [key, value] of Object.entries(values)) {
    if (value) {
      parameters.set(key, String(value));
    }
  }
  return parameters;
}

export function linkTo(path: string, parameters: URLSearchParams) {
  const query = parameters.toString();
  return query ? `${path}?${query}` : path;
}
