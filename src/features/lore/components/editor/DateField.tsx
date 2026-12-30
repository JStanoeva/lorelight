import { useId, useRef, useState } from "react";
import Icon from "../../../../shared/components/Icon.tsx";
import { getToday, parseStoryDate, readStoryDate, toDateTime } from "../../utils/storyDate.ts";
import type { StoryDate } from "../../utils/storyDate.ts";
import Calendar from "./Calendar.tsx";
import FieldPopover from "./FieldPopover.tsx";

interface DateFieldProps {
  // Of its field
  name: string;
  // In words, and as it's stored
  value: string;
  date: unknown;
  // The words of the entry's last date. A new one is probably from the same time.
  lastDate: string;
  isLocked: boolean;
  // null takes the date away
  onChoose: (date: StoryDate | null) => void;
}

// A date is never typed, only chosen from its calendar
export default function DateField({ name, value, date, lastDate, isLocked, onChoose }: DateFieldProps) {
  const id = useId();
  const menuRef = useRef<HTMLDivElement>(null);
  const [isOpen, setIsOpen] = useState(false);
  const anchorName = `--date-${id}`;
  const calendarId = `calendar-${id}`;
  const chosen = readStoryDate(date);

  // Closed first, because closing gives the focus back to the button
  function choose(day: StoryDate | null) {
    menuRef.current?.hidePopover();
    const isSame = day && chosen && toDateTime(day) === toDateTime(chosen);
    if (!isSame) onChoose(day);
  }

  return (
    <>
      <button
        type="button"
        className={`field-date ${value ? "" : "is-empty"}`}
        style={{ anchorName }}
        aria-label={`${name}: ${value || "Choose a date"}`}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        // Not disabled: that would drop the focus to the page
        aria-disabled={isLocked || undefined}
        popoverTarget={isLocked ? undefined : calendarId}
        // Held down, the key that chose a day would open the calendar again
        onKeyDown={(event) => {
          if (event.repeat && event.key === "Enter") event.preventDefault();
        }}
      >
        <bdi>{value || "Choose a date"}</bdi>
        <Icon name="calendar" size={16} />
      </button>
      <FieldPopover
        ref={menuRef}
        id={calendarId}
        role="dialog"
        anchorName={anchorName}
        className="is-calendar"
        aria-label={`Calendar for ${name}`}
        onBeforeToggle={(event) => {
          if (event.newState === "open") setIsOpen(true);
        }}
        // Not before: the browser only gives the focus back while it's still in there
        onClosed={() => setIsOpen(false)}
      >
        {isOpen && (
          <>
            <Calendar date={chosen} start={parseStoryDate(lastDate) ?? getToday()} onChoose={choose} />
            {value && (
              <button type="button" className="calendar-clear" onClick={() => choose(null)}>
                Clear date
              </button>
            )}
          </>
        )}
      </FieldPopover>
    </>
  );
}
