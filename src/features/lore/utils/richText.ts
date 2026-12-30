import { isBlank } from "../../../shared/utils/cleanText.ts";
import { isSafeLink } from "../../../shared/utils/isSafeLink.ts";
import { isValidUuid } from "../../../shared/utils/isValidUuid.ts";
import { readTone } from "./fieldStyle.ts";
import type { Tone } from "./fieldStyle.ts";
import { isObject, readList, readNumber, readText } from "./readJson.ts";

export type TextAlign = "left" | "center" | "right";

export interface TextFormat {
  isBold?: boolean;
  isItalic?: boolean;
  isUnderlined?: boolean;
  isStruck?: boolean;
  tone?: Tone;
}

export type TextPart =
  | ({ type: "words"; text: string } & TextFormat)
  // label = the name the writer placed, for readers who may not open the entry
  | ({ type: "mention"; loreId: string | null; label: string } & TextFormat)
  | { type: "break" };

// Neighbouring words with the same address are one link, even if only some of them are bold
export type TextRun = TextPart | { type: "link"; href: string; parts: TextPart[] };

export type TextBlock =
  | { type: "paragraph"; runs: TextRun[]; textAlign?: TextAlign }
  | { type: "heading"; size: 1 | 2 | 3; runs: TextRun[]; textAlign?: TextAlign }
  // start: the number of the first item
  | { type: "list"; isNumbered: boolean; start?: number; items: TextBlock[][] };

// Lists in lists; far more than anyone writes, and a page can't be made to hang with it
export const DEEPEST_LIST = 10;

export function readTextAlign(value: unknown): TextAlign | undefined {
  return value === "left" || value === "center" || value === "right" ? value : undefined;
}

export function readHeadingSize(value: unknown) {
  return Math.round(readNumber(value, 1, 3) ?? 1) as 1 | 2 | 3;
}

// Other items, like maps, come later: until then their name is shown
export function readLoreId(kind: unknown, id: unknown) {
  return kind === "lore" && isValidUuid(id) ? id.toLowerCase() : null;
}

function readFormat(marks: unknown[]): TextFormat & { href?: string } {
  const format: TextFormat & { href?: string } = {};

  for (const mark of marks) {
    if (!isObject(mark)) continue;
    const attrs = isObject(mark.attrs) ? mark.attrs : {};

    if (mark.type === "bold") format.isBold = true;
    if (mark.type === "italic") format.isItalic = true;
    if (mark.type === "underline") format.isUnderlined = true;
    if (mark.type === "strike") format.isStruck = true;
    if (mark.type === "color") format.tone = readTone(attrs.name);
    // .href: the whole address as it was understood. "https:/map" would open a page of ours instead.
    if (mark.type === "link" && isSafeLink(attrs.href)) format.href = new URL(attrs.href).href;
  }

  return format;
}

function readRuns(nodes: unknown): TextRun[] {
  const runs: TextRun[] = [];

  for (const node of readList(nodes)) {
    if (!isObject(node)) continue;
    const { href, ...format } = readFormat(readList(node.marks));

    if (node.type === "hardBreak") {
      runs.push({ type: "break" });
    }

    if (node.type === "mention" && isObject(node.attrs)) {
      const { kind, id, label } = node.attrs;
      runs.push({ type: "mention", loreId: readLoreId(kind, id), label: readText(label), ...format });
    }

    if (node.type === "text" && readText(node.text)) {
      const words: TextPart = { type: "words", text: readText(node.text), ...format };
      const last = runs.at(-1);

      if (!href) {
        runs.push(words);
      } else if (last?.type === "link" && last.href === href) {
        last.parts.push(words);
      } else {
        runs.push({ type: "link", href, parts: [words] });
      }
    }
  }

  return runs;
}

function readBlocks(nodes: unknown, listLevel: number): TextBlock[] {
  return readList(nodes).flatMap((node): TextBlock[] => {
    if (!isObject(node)) return [];
    const attrs = isObject(node.attrs) ? node.attrs : {};
    const textAlign = readTextAlign(attrs.textAlign);

    if (node.type === "paragraph") {
      return [{ type: "paragraph", runs: readRuns(node.content), textAlign }];
    }

    if (node.type === "heading") {
      return [{ type: "heading", size: readHeadingSize(attrs.level), runs: readRuns(node.content), textAlign }];
    }

    if ((node.type === "bulletList" || node.type === "orderedList") && listLevel < DEEPEST_LIST) {
      const items = readList(node.content)
        .filter(isObject)
        .filter((item) => item.type === "listItem")
        .map((item) => readBlocks(item.content, listLevel + 1));
      const start = readNumber(attrs.start, 1, 9999);
      return items.length > 0 ? [{ type: "list", isNumbered: node.type === "orderedList", start, items }] : [];
    }

    return [];
  });
}

// A text as the editor stores it: { type: "doc", content: [paragraphs, headings and lists] }.
// Whatever isn't known here is left out, so nothing a writer sends can become more than words.
export function readRichText(doc: unknown) {
  return isObject(doc) ? readBlocks(doc.content, 0) : [];
}

// For lore from before there were fields: one paragraph per line
export function toRichText(text: string): TextBlock[] {
  return text.split(/\r\n?|\n/).map((line) => ({
    type: "paragraph",
    runs: line ? [{ type: "words", text: line }] : [],
  }));
}

function getParts(runs: TextRun[]): TextPart[] {
  return runs.flatMap((run) => (run.type === "link" ? run.parts : [run]));
}

function getAllParts(blocks: TextBlock[]): TextPart[] {
  return blocks.flatMap((block) => (block.type === "list" ? block.items.flatMap(getAllParts) : getParts(block.runs)));
}

export function getRunsText(runs: TextRun[]) {
  return getParts(runs)
    .map((part) => (part.type === "words" ? part.text : part.type === "mention" ? part.label : "\n"))
    .join("");
}

export function getBlocksText(blocks: TextBlock[]): string {
  return blocks
    .map((block) => (block.type === "list" ? block.items.map(getBlocksText).join("\n") : getRunsText(block.runs)))
    .join("\n");
}

export function isRichTextEmpty(blocks: TextBlock[]) {
  return getAllParts(blocks).every(
    (part) => part.type === "break" || (part.type === "words" ? isBlank(part.text) : !part.loreId && !part.label),
  );
}

export function getMentionedIds(blocks: TextBlock[]) {
  return getAllParts(blocks).flatMap((part) => (part.type === "mention" && part.loreId ? [part.loreId] : []));
}
