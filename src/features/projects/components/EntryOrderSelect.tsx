import ToolbarSelect from "../../../shared/components/ToolbarSelect.tsx";
import { ENTRY_ORDERS } from "../constants/entryOrders.ts";
import type { EntryOrder } from "../constants/entryOrders.ts";

interface EntryOrderSelectProps {
  order: EntryOrder;
  onChange: (order: EntryOrder) => void;
}

export default function EntryOrderSelect({ order, onChange }: EntryOrderSelectProps) {
  return <ToolbarSelect label="Sort lore" icon="sort" value={order} options={[...ENTRY_ORDERS]} onChange={onChange} />;
}
