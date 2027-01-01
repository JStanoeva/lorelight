import { useRef, useState } from "react";
import type { KeyboardEvent, ReactNode } from "react";
import { flushSync } from "react-dom";
import Icon from "../../../../shared/components/Icon.tsx";
import { ignoreSecondPress } from "../../../../shared/utils/ignoreSecondPress.ts";
import { isComposing } from "../../../../shared/utils/isComposing.ts";
import { toPlainDigits } from "../../../../shared/utils/toPlainDigits.ts";
import {
  addDays,
  addMonths,
  formatFullDate,
  getDecade,
  getMonthGrid,
  getToday,
  MONTH_NAMES,
  toDateTime,
  WEEKDAY_NAMES,
  YEAR_MAX,
} from "../../utils/storyDate.ts";
import type { StoryDate } from "../../utils/storyDate.ts";

type View = "days" | "months" | "years";

interface Jump {
  months: number;
  back: string;
  forward: string;
}

// The arrows of each view, the far ones first
const JUMPS: Record<View, [Jump, Jump]> = {
  days: [
    { months: 12, back: "Previous year", forward: "Next year" },
    { months: 1, back: "Previous month", forward: "Next month" },
  ],
  months: [
    { months: 120, back: "Back 10 years", forward: "Forward 10 years" },
    { months: 12, back: "Previous year", forward: "Next year" },
  ],
  years: [
    { months: 1200, back: "Back 100 years", forward: "Forward 100 years" },
    { months: 120, back: "Back 10 years", forward: "Forward 10 years" },
  ],
};

interface CalendarProps {
  // Null while none is chosen. Then it opens at `start`.
  date: StoryDate | null;
  start: StoryDate;
  onChoose: (date: StoryDate) => void;
}

// Days of any year from 1 to 9999. The name of the month opens the months, and the year in there
// opens the years, so a date long ago is only a few clicks away.
export default function Calendar({ date, start, onChoose }: CalendarProps) {
  const [view, setView] = useState<View>("days");
  // The day the arrow keys stand on, and with it the month and the year on the page
  const [current, setCurrent] = useState(date ?? start);
  const [today] = useState(getToday);
  const [yearText, setYearText] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  const { year, month } = current;
  const [far, near] = JUMPS[view];

  const titles: Record<View, string> = {
    days: `${MONTH_NAMES[month - 1]} ${year}`,
    months: String(year),
    years: `${getDecade(year).find(Boolean)}–${getDecade(year).at(-1)}`,
  };

  function moveTo(day: StoryDate, newView = view) {
    flushSync(() => {
      setCurrent(day);
      setView(newView);
      setYearText("");
    });
    ref.current?.querySelector<HTMLElement>("[tabindex='0']")?.focus({ preventScroll: true });
  }

  function handleDayKeyDown(event: KeyboardEvent) {
    const weekday = getMonthGrid(current).flat().findIndex((day) => day?.day === current.day) % 7;
    const moves: Record<string, () => StoryDate> = {
      ArrowLeft: () => addDays(current, -1),
      ArrowRight: () => addDays(current, 1),
      ArrowUp: () => addDays(current, -7),
      ArrowDown: () => addDays(current, 7),
      Home: () => addDays(current, -weekday),
      End: () => addDays(current, 6 - weekday),
      PageUp: () => addMonths(current, event.shiftKey ? -12 : -1),
      PageDown: () => addMonths(current, event.shiftKey ? 12 : 1),
    };
    const move = moves[event.key];
    if (move) {
      event.preventDefault();
      moveTo(move());
    }
  }

  // In the months a step is one month, in the years twelve of them. `columns`: of the grid.
  function handleListKeyDown(event: KeyboardEvent, step: number, columns: number) {
    const moves: Record<string, number> = {
      ArrowLeft: -step,
      ArrowRight: step,
      ArrowUp: -step * columns,
      ArrowDown: step * columns,
      PageUp: event.shiftKey ? -far.months : -near.months,
      PageDown: event.shiftKey ? far.months : near.months,
    };
    if (event.key in moves) {
      event.preventDefault();
      moveTo(addMonths(current, moves[event.key]));
    }
  }

  function jump(months: number) {
    setCurrent(addMonths(current, months));
    setYearText("");
  }

  function handleYear(text: string) {
    const digits = toPlainDigits(text).slice(0, 4);
    const newYear = Number(digits);
    setYearText(digits);
    if (newYear >= 1 && newYear <= YEAR_MAX) {
      setCurrent(addMonths(current, (newYear - year) * 12));
    }
  }

  function renderJump(label: string, months: number) {
    const icon = months < 0 ? "chevronLeft" : "chevronRight";
    return (
      <button type="button" aria-label={label} title={label} onClick={() => jump(months)}>
        <Icon name={icon} size={17} />
        {Math.abs(months) === far.months && <Icon name={icon} size={17} />}
      </button>
    );
  }

  // A month or a year. The one that's shown takes the focus.
  function renderChoice(key: number, label: ReactNode, day: StoryDate, isCurrent: boolean, isChosen: boolean, next: View) {
    return (
      <button
        key={key}
        type="button"
        tabIndex={isCurrent ? 0 : -1}
        aria-pressed={isChosen}
        onClick={() => {
          ignoreSecondPress();
          moveTo(day, next);
        }}
      >
        {label}
      </button>
    );
  }

  return (
    <div ref={ref} className="calendar" data-view={view}>
      <div className="calendar-top">
        {renderJump(far.back, -far.months)}
        {renderJump(near.back, -near.months)}
        {/* Said again whenever an arrow has changed it */}
        <div aria-live="polite">
          {view === "years" ? (
            <span>{titles.years}</span>
          ) : (
            <button
              type="button"
              title={view === "days" ? "Choose the month" : "Choose the year"}
              // The years have no button here, so the focus goes on to them
              onClick={() => (view === "days" ? setView("months") : moveTo(current, "years"))}
            >
              {titles[view]}
              <Icon name="chevronDown" size={14} />
            </button>
          )}
        </div>
        {renderJump(near.forward, near.months)}
        {renderJump(far.forward, far.months)}
      </div>

      {view === "days" && (
        <table role="grid" aria-label={titles.days} onKeyDown={handleDayKeyDown}>
          <thead>
            <tr>
              {WEEKDAY_NAMES.map((name) => (
                <th key={name} scope="col" abbr={name}>
                  {name.slice(0, 2)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {getMonthGrid(current).map((week, weekIndex) => (
              <tr key={weekIndex}>
                {week.map((day, dayIndex) => (
                  <td key={dayIndex}>
                    {day && (
                      <button
                        type="button"
                        tabIndex={day.day === current.day ? 0 : -1}
                        aria-label={formatFullDate(day)}
                        aria-pressed={isSameDay(day, date)}
                        aria-current={isSameDay(day, today) ? "date" : undefined}
                        onClick={() => {
                          ignoreSecondPress();
                          onChoose(day);
                        }}
                      >
                        {day.day}
                      </button>
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {view === "months" && (
        <div role="group" aria-label={`Months of ${year}`} onKeyDown={(event) => handleListKeyDown(event, 1, 3)}>
          {MONTH_NAMES.map((name, index) =>
            renderChoice(
              index,
              name,
              addMonths(current, index + 1 - month),
              index + 1 === month,
              date?.year === year && date.month === index + 1,
              "days",
            ),
          )}
        </div>
      )}

      {view === "years" && (
        <>
          <div role="group" aria-label={`Years ${titles.years}`} onKeyDown={(event) => handleListKeyDown(event, 12, 5)}>
            {getDecade(year).map((item, index) =>
              item ? (
                renderChoice(index, item, addMonths(current, (item - year) * 12), item === year, item === date?.year, "months")
              ) : (
                <span key={index} />
              ),
            )}
          </div>
          <label className="calendar-year" data-own-undo>
            Go to year
            <input
              type="text"
              inputMode="numeric"
              autoComplete="off"
              placeholder={String(year)}
              value={yearText}
              onChange={({ target, nativeEvent }) => {
                // An input method needs its own letters until it's done
                if (nativeEvent instanceof InputEvent && nativeEvent.isComposing) setYearText(target.value);
                else handleYear(target.value);
              }}
              onCompositionEnd={(event) => handleYear(event.currentTarget.value)}
              // Enter would save the entry
              onKeyDown={(event) => {
                if (event.key === "Enter" && !isComposing(event)) {
                  event.preventDefault();
                  moveTo(current, "months");
                }
              }}
            />
          </label>
        </>
      )}
    </div>
  );
}

function isSameDay(day: StoryDate, other: StoryDate | null) {
  return other !== null && toDateTime(day) === toDateTime(other);
}
