import type { CSSProperties, ReactNode } from "react";
import { getTextAttributes, hasJoinedLetters } from "../../../../shared/utils/writingSystem.ts";
import type { LinkedLoreById } from "../../utils/linkedLore.ts";
import { getBlocksText, getRunsText } from "../../utils/richText.ts";
import type { TextBlock, TextFormat, TextPart, TextRun } from "../../utils/richText.ts";
import type { TextSpacing } from "../../utils/textSpacing.ts";
import LoreMention from "./LoreMention.tsx";

interface RichTextProps {
  blocks: TextBlock[];
  spacing?: TextSpacing;
  linkedLore: LinkedLoreById;
}

// The page's title is the only h1
const HEADING_TAGS = { 1: "h2", 2: "h3", 3: "h4" } as const;

// A writer's formatted text. Each paragraph has its own direction, so languages can be mixed.
export default function RichText({ blocks, spacing = {}, linkedLore }: RichTextProps) {
  const style: CSSProperties & Record<`--${string}`, string | undefined> = {
    "--paragraph-gap": spacing.paragraph === undefined ? undefined : `${spacing.paragraph}em`,
  };

  return (
    <div className="rich-text" style={style}>
      {blocks.map((block, index) => (
        <Block key={index} block={block} spacing={spacing} linkedLore={linkedLore} />
      ))}
    </div>
  );
}

interface BlockProps {
  block: TextBlock;
  spacing: TextSpacing;
  linkedLore: LinkedLoreById;
}

function Block({ block, spacing, linkedLore }: BlockProps) {
  if (block.type === "list") {
    const List = block.isNumbered ? "ol" : "ul";

    return (
      <List dir={getTextAttributes(getBlocksText([block])).dir} {...(block.isNumbered && { start: block.start })}>
        {block.items.map((item, index) => (
          <li key={index} data-text-align={getItemAlign(item)}>
            {item.map((inner, innerIndex) => (
              <Block key={innerIndex} block={inner} spacing={spacing} linkedLore={linkedLore} />
            ))}
          </li>
        ))}
      </List>
    );
  }

  const Tag = block.type === "heading" ? HEADING_TAGS[block.size] : "p";
  const text = getRunsText(block.runs);
  const attributes = getTextAttributes(text);
  const style: CSSProperties = {};
  if (spacing.letters !== undefined && !hasJoinedLetters(text)) {
    style.letterSpacing = `${spacing.letters}em`;
  }
  if (spacing.lines !== undefined) {
    // Closer than 1.4, the marks above and below other scripts' letters would touch
    style.lineHeight = attributes["data-script"] ? Math.max(spacing.lines, 1.4) : spacing.lines;
  }

  return (
    <Tag {...attributes} data-text-align={block.textAlign} style={style}>
      {/* An empty line keeps its height */}
      {block.runs.length === 0 && <br />}
      {block.runs.map((run, index) => (
        <Run key={index} run={run} linkedLore={linkedLore} />
      ))}
    </Tag>
  );
}

// A list's sign stands where the first line of its item does
function getItemAlign([first]: TextBlock[]) {
  return first?.type === "paragraph" ? first.textAlign : undefined;
}

function Run({ run, linkedLore }: { run: TextRun; linkedLore: LinkedLoreById }) {
  if (run.type !== "link") {
    return <Part part={run} linkedLore={linkedLore} />;
  }

  return (
    <a href={run.href} target="_blank" rel="noopener noreferrer nofollow ugc">
      {run.parts.map((part, index) => (
        <Part key={index} part={part} linkedLore={linkedLore} />
      ))}
    </a>
  );
}

function Part({ part, linkedLore }: { part: TextPart; linkedLore: LinkedLoreById }) {
  if (part.type === "break") {
    return <br />;
  }

  return withFormat(
    part,
    part.type === "words" ? (
      part.text
    ) : (
      <LoreMention loreId={part.loreId} label={part.label} linkedLore={linkedLore} />
    ),
  );
}

function withFormat(format: TextFormat, content: ReactNode) {
  let formatted = content;
  if (format.isBold) formatted = <strong>{formatted}</strong>;
  if (format.isItalic) formatted = <em>{formatted}</em>;
  if (format.isUnderlined) formatted = <u>{formatted}</u>;
  if (format.isStruck) formatted = <s>{formatted}</s>;
  if (format.tone) formatted = <span data-tone={format.tone}>{formatted}</span>;
  return formatted;
}
