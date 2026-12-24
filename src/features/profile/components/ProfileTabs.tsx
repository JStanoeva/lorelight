import { useRef } from "react";
import type { KeyboardEvent } from "react";
import { PROFILE_TABS } from "../constants/profileTabs.ts";
import type { ProfileCollection } from "../constants/profileTabs.ts";

interface ProfileTabsProps {
  activeValue: ProfileCollection;
  counts: Record<string, number>;
  onSelect: (value: ProfileCollection) => void;
  getTabId: (value: ProfileCollection) => string;
  getPanelId: (value: ProfileCollection) => string;
}

// WAI-ARIA tabs pattern with automatic activation: roving tabindex, and moving chooses the tab
export default function ProfileTabs({ activeValue, counts, onSelect, getTabId, getPanelId }: ProfileTabsProps) {
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);

  function handleKeyDown(event: KeyboardEvent, index: number) {
    // Leave browser shortcuts such as Alt+← (Back) alone
    if (event.altKey || event.ctrlKey || event.metaKey) {
      return;
    }

    const lastIndex = PROFILE_TABS.length - 1;
    let nextIndex: number | null = null;

    if (event.key === "ArrowRight") nextIndex = index === lastIndex ? 0 : index + 1;
    if (event.key === "ArrowLeft") nextIndex = index === 0 ? lastIndex : index - 1;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = lastIndex;

    if (nextIndex === null) {
      return;
    }

    event.preventDefault();
    tabRefs.current[nextIndex]?.focus();
    onSelect(PROFILE_TABS[nextIndex].value);
  }

  return (
    <div role="tablist" aria-label="Creator's collections" className="profile-tablist">
      {PROFILE_TABS.map((tab, index) => {
        const isActive = tab.value === activeValue;

        return (
          <button
            key={tab.value}
            ref={(element) => {
              tabRefs.current[index] = element;
            }}
            type="button"
            role="tab"
            id={getTabId(tab.value)}
            aria-selected={isActive}
            aria-controls={getPanelId(tab.value)}
            tabIndex={isActive ? 0 : -1}
            onClick={() => onSelect(tab.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
            className="profile-tab"
          >
            <span className="profile-tab-label">{tab.label}</span>
            <span className="profile-tab-count">{counts[tab.value].toLocaleString("en-US")}</span>
          </button>
        );
      })}
    </div>
  );
}
