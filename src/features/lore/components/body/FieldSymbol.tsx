import Icon from "../../../../shared/components/Icon.tsx";
import { SYMBOLS } from "../../utils/fieldStyle.ts";
import type { SymbolName } from "../../utils/fieldStyle.ts";

export default function FieldSymbol({ name, size = 17 }: { name: SymbolName; size?: number }) {
  const icon = SYMBOLS[name];
  return icon && <Icon name={icon} size={size} className="lore-symbol" />;
}
