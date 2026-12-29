import type { Json } from "../../../lib/database.types.ts";
import { isObject, readList, readText } from "./readJson.ts";
import type { JsonObject } from "./readJson.ts";

// The value and every object inside it, in the order they're written. A list of what's left to visit
// instead of a function that calls itself, which very deep JSON would make crash.
function getObjects(value: unknown) {
  const objects: JsonObject[] = [];
  const waiting = [value];

  while (waiting.length > 0) {
    const next = waiting.pop();
    if (typeof next !== "object" || next === null) continue;

    if (isObject(next)) objects.push(next);
    for (const child of Object.values(next).reverse()) {
      waiting.push(child);
    }
  }

  return objects;
}

function toWords(value: unknown) {
  return typeof value === "string" || typeof value === "number" ? String(value) : "";
}

// One line per paragraph or heading. A mention counts with the name written on the page.
function getRichTextWords(doc: unknown) {
  return getObjects(doc)
    .filter((block) => block.type === "paragraph" || block.type === "heading")
    .map((block) =>
      getObjects(block)
        .map((part) => {
          if (part.type === "text") return toWords(part.text);
          if (part.type === "hardBreak") return "\n";
          if (part.type === "mention" && isObject(part.attrs)) return toWords(part.attrs.label);
          return "";
        })
        .join(""),
    )
    .join("\n");
}

function getFieldWords(field: JsonObject) {
  const label = toWords(field.label);
  const value = toWords(field.value);
  // A suggested detail that nobody has filled in counts as nothing
  const isUnused = !value && ["detail", "number", "date"].includes(readText(field.type));

  return [
    isUnused ? "" : [label, value].filter(Boolean).join(": "),
    getRichTextWords(field.content),
    toWords(field.credit),
    toWords(field.caption),
    toWords(field.alt),
  ]
    .filter(Boolean)
    .join("\n");
}

// Every word of an entry, counted like the database does it (private.lore_body_words, 'limit')
export function getBodyWords(body: Json | null) {
  return readList(isObject(body) ? body.rows : null)
    .flatMap(readList)
    .filter(isObject)
    .map(getFieldWords)
    .filter(Boolean)
    .join("\n\n");
}
