import Icon from "../../../shared/components/Icon.tsx";
import { getCategory } from "../utils/getCategory.ts";

export default function CategoryLabel({ value }: { value: string }) {
  const category = getCategory(value);

  return (
    <span className={`inline-flex items-center gap-1.75 text-[0.8125rem] font-semibold ${category.starClassName}`}>
      <Icon name={category.icon} />
      {category.label}
    </span>
  );
}
