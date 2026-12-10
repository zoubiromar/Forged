/**
 * JSON with object keys sorted. The database (Postgres jsonb) does not keep key order, so two copies of the same
 * progress must be compared in this form, never with plain JSON.stringify.
 */
export function canonical(x: unknown): string {
  if (Array.isArray(x)) return `[${x.map(canonical).join(",")}]`;
  if (x && typeof x === "object") {
    const obj = x as Record<string, unknown>;
    return `{${Object.keys(obj)
      .filter((k) => obj[k] !== undefined)
      .sort()
      .map((k) => `${JSON.stringify(k)}:${canonical(obj[k])}`)
      .join(",")}}`;
  }
  return JSON.stringify(x) ?? "null";
}

export const sameData = (a: unknown, b: unknown) => canonical(a) === canonical(b);
