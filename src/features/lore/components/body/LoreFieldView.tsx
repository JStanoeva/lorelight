import type { ReactNode } from "react";
import Icon from "../../../../shared/components/Icon.tsx";
import WriterText from "../../../../shared/components/WriterText.tsx";
import { getTextAttributes } from "../../../../shared/utils/writingSystem.ts";
import { HiddenFieldContext } from "../../context/HiddenFieldContext.ts";
import type { LinkedLoreById } from "../../utils/linkedLore.ts";
import type { LoreField } from "../../utils/loreBody.ts";
import FieldSymbol from "./FieldSymbol.tsx";
import LoreImage from "./LoreImage.tsx";
import LoreLink from "./LoreLink.tsx";
import LoreTable from "./LoreTable.tsx";
import OnlyMeLabel from "./OnlyMeLabel.tsx";
import RichText from "./RichText.tsx";

interface LoreFieldViewProps {
  field: LoreField;
  linkedLore: LinkedLoreById;
}

export default function LoreFieldView({ field, linkedLore }: LoreFieldViewProps) {
  return (
    <div
      className="lore-field"
      data-type={field.type}
      data-tone={"tone" in field ? field.tone : undefined}
      data-align={field.rowAlign}
      data-text-align={field.textAlign}
    >
      {field.isHidden && <OnlyMeLabel />}
      <HiddenFieldContext value={field.isHidden}>{renderField(field, linkedLore)}</HiddenFieldContext>
    </div>
  );
}

function renderField(field: LoreField, linkedLore: LinkedLoreById): ReactNode {
  switch (field.type) {
    case "text":
      return <RichText blocks={field.blocks} spacing={field.spacing} linkedLore={linkedLore} />;

    case "highlight":
      return (
        <aside className="lore-highlight">
          <FieldSymbol name={field.symbol} />
          <RichText blocks={field.blocks} spacing={field.spacing} linkedLore={linkedLore} />
        </aside>
      );

    case "spoiler":
      return (
        <details className="lore-spoiler">
          <summary className="lore-spoiler-title">
            <Icon name="chevronRight" />
            <span {...getTextAttributes(field.label)}>{field.label.trim() || "Spoiler"}</span>
          </summary>
          <RichText blocks={field.blocks} spacing={field.spacing} linkedLore={linkedLore} />
        </details>
      );

    case "quote":
      return (
        <blockquote className="lore-quote" dir={getTextAttributes(field.value).dir}>
          <p className="lore-quote-words" {...getTextAttributes(field.value)}>
            {field.value}
          </p>
          {field.credit && (
            <cite className="lore-quote-source" {...getTextAttributes(field.credit)}>
              {field.credit}
            </cite>
          )}
        </blockquote>
      );

    case "detail":
      return (
        <dl className="lore-detail">
          <dt className="lore-detail-name">
            <WriterText text={field.label} />
          </dt>
          <dd>
            {field.dateTime ? (
              <time dateTime={field.dateTime} dir="auto">
                {field.value}
              </time>
            ) : (
              <WriterText text={field.value} />
            )}
          </dd>
        </dl>
      );

    case "image":
      return <LoreImage url={field.url} alt={field.alt} caption={field.caption} />;

    case "table":
      return <LoreTable rows={field.rows} linkedLore={linkedLore} />;

    case "link":
      return <LoreLink loreId={field.loreId} label={field.label} linkedLore={linkedLore} />;

    case "divider":
      return (
        <div className="lore-divider">
          <FieldSymbol name={field.symbol} size={field.symbol === "diamond" ? 14 : 17} />
          <hr />
        </div>
      );

    case "tags":
      return (
        <ul className="lore-tags" aria-label="Tags">
          {field.tags.map((tag, index) => (
            <li key={index}>
              <span aria-hidden="true">#</span>
              <WriterText text={tag} />
            </li>
          ))}
        </ul>
      );
  }
}
