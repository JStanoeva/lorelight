import { isBlank } from "../../../shared/utils/cleanText.ts";
import type { LinkedLoreById } from "./linkedLore.ts";
import type { MentionNames } from "./mentionNode.ts";
import { isObject, readText } from "./readJson.ts";
import type { JsonObject } from "./readJson.ts";
import { readLoreId } from "./richText.ts";
import { isHiddenField } from "./storedFields.ts";
import type { StoredRow } from "./storedFields.ts";
import { isEffectivelyPublic } from "./visibility.ts";

// Links and mentions hold the id of an entry, and the name that's read by everybody who can't open it

type RenameFn = (loreId: string, name: string) => string;

function renameMentions(node: unknown, rename: RenameFn): unknown {
  if (Array.isArray(node)) {
    const items = node.map((item) => renameMentions(item, rename));
    return items.some((item, index) => item !== node[index]) ? items : node;
  }
  if (!isObject(node)) return node;

  if (node.type === "mention" && isObject(node.attrs)) {
    const { kind, id, label } = node.attrs;
    const loreId = readLoreId(kind, id);
    const name = loreId && rename(loreId, readText(label));
    return name && name !== label ? { ...node, attrs: { ...node.attrs, label: name } } : node;
  }

  const content = renameMentions(node.content, rename);
  return content === node.content ? node : { ...node, content };
}

function renameField<Field extends JsonObject>(field: Field, rename: RenameFn): Field {
  if (field.type === "link") {
    const target: JsonObject = isObject(field.target) ? field.target : {};
    const loreId = readLoreId(target.kind, target.id);
    const name = loreId && rename(loreId, readText(field.label));
    return name && name !== field.label ? { ...field, label: name } : field;
  }

  const content = renameMentions(field.content, rename);
  return content === field.content ? field : { ...field, content };
}

// The names as they get saved. Those of private entries change only when `takesAll`: a page that
// others already read goes on saying "The traitor", even after its writer has renamed that entry to
// what he did. Rows without a new name are still the same objects.
export function placeNames(rows: StoredRow[], linkedLore: LinkedLoreById, takesAll: boolean): StoredRow[] {
  const rename: RenameFn = (loreId, name) => {
    const lore = linkedLore.get(loreId);
    return lore && !isBlank(lore.title) && (takesAll || isEffectivelyPublic(lore)) ? lore.title : name;
  };

  return rows.map((row) => {
    const fields = row.map((field) => renameField(field, rename));
    return fields.some((field, index) => field !== row[index]) ? fields : row;
  });
}

// A field that readers get from now on, like a link that's just been added: with the names they
// already know from this page, and otherwise with those its writer reads
export function withNamesForReaders<Field extends JsonObject>(field: Field, { linkedLore, placedNames }: MentionNames) {
  return renameField(field, (loreId, name) => {
    const lore = linkedLore.get(loreId);
    return placedNames.get(loreId) || (lore && !isBlank(lore.title) ? lore.title : name);
  });
}

// Each name in the field, by the id of its entry
function readNames(fields: JsonObject[]) {
  const names: { loreId: string; name: string }[] = [];
  const read: RenameFn = (loreId, name) => {
    names.push({ loreId, name });
    return name;
  };
  fields.forEach((field) => renameField(field, read));
  return names;
}

export function getNamedIds(rows: StoredRow[]) {
  return [...new Set(readNames(rows.flat()).map(({ loreId }) => loreId))];
}

// What others read here. When an entry stands there twice, its first name counts.
export function getPlacedNames(rows: StoredRow[]) {
  const shownFields = rows.flat().filter((field) => !isHiddenField(field));
  return new Map(readNames(shownFields).reverse().map(({ loreId, name }) => [loreId, name]));
}

// The names of private entries that visitors go on reading in this field, although they have new ones
export function getOlderNames(field: JsonObject, linkedLore: LinkedLoreById) {
  const names = readNames([field]).filter(({ loreId, name }) => {
    const lore = linkedLore.get(loreId);
    return lore && !isEffectivelyPublic(lore) && !isBlank(lore.title) && name && name !== lore.title;
  });
  return [...new Set(names.map(({ name }) => name))];
}
