export const group = (value: unknown): value is Record<string, unknown> =>
  value !== null && typeof value === "object" && !Array.isArray(value);

export function fields(value: unknown, names: readonly string[], at: string, optional: readonly string[] = []) {
  if (!group(value)) throw new Error(`Expected an object at ${at}.`);
  for (const key of names) if (!Object.hasOwn(value, key)) throw new Error(`Missing ${at}.${key}.`);
  for (const key of Object.keys(value)) {
    if (!names.includes(key) && !optional.includes(key)) throw new Error(`Unknown ${at}.${key}.`);
  }
}
