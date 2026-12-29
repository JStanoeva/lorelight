// An entry's fields arrive as JSON that somebody could have written without our pages, so
// everything is checked before it's used.
export type JsonObject = Record<string, unknown>;

export function isObject(value: unknown): value is JsonObject {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function readList(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function readText(value: unknown) {
  return typeof value === "string" ? value : "";
}

// Undefined when it isn't a number; otherwise never outside the limits
export function readNumber(value: unknown, min: number, max: number) {
  return typeof value === "number" && Number.isFinite(value) ? Math.min(Math.max(value, min), max) : undefined;
}
