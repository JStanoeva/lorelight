import Icon from "../../../../shared/components/Icon.tsx";

// Above a hidden field, so its writer knows that nobody else gets it
export default function OnlyMeLabel() {
  return (
    <p className="lore-only-me">
      <Icon name="lock" size={14} />
      Only me
    </p>
  );
}
