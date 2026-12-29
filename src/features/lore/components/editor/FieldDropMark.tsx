import { getFieldKind } from "../../utils/fieldName.ts";
import type { FieldDrop } from "../../utils/fieldDrop.ts";
import type { StoredRow } from "../../utils/storedFields.ts";

interface FieldDropMarkProps {
  drop: FieldDrop;
  rows: StoredRow[];
}

// Shows where a dragged field would go
export default function FieldDropMark({ drop, rows }: FieldDropMarkProps) {
  const { mark, look, side, anchorId } = drop;
  const other = rows.flat().find((field) => field.id === anchorId);

  return (
    <div className="field-drop" data-look={look} data-side={side} style={{ ...mark }} aria-hidden="true">
      {look === "beside" && (
        <>
          <div>
            <span>Place beside</span>
          </div>
          <div>
            <span>{other && getFieldKind(other)}</span>
          </div>
        </>
      )}
      {look === "wrap" && (
        <div>
          <span>{side === "left" ? "Wrap left" : "Wrap right"}</span>
        </div>
      )}
    </div>
  );
}
