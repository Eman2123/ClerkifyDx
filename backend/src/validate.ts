/** Small helpers for trusting model JSON only after checking its shape. */
export const strs = (v: unknown, max = 12): string[] =>
  Array.isArray(v) ? v.filter((x): x is string => typeof x === "string" && x.trim().length > 0).map((x) => x.slice(0, 600)).slice(0, max) : [];

export const text = (v: unknown, max = 2000): string => (typeof v === "string" ? v.slice(0, max) : "");

export function oneOf<T extends string>(v: unknown, allowed: readonly T[], fallback: T): T {
  return typeof v === "string" && (allowed as readonly string[]).includes(v) ? (v as T) : fallback;
}

export function missedItems(v: unknown, max = 12): { item: string; whyItMatters: string }[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((x): x is { item: unknown; whyItMatters?: unknown } => !!x && typeof x === "object" && typeof (x as { item?: unknown }).item === "string")
    .map((x) => ({ item: String(x.item).slice(0, 300), whyItMatters: text(x.whyItMatters, 600) }))
    .slice(0, max);
}
