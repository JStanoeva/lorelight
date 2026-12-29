import { useState } from "react";
import { formatDate } from "../utils/formatDate.ts";
import { formatRelativeTime } from "../utils/formatRelativeTime.ts";

// "2 hours ago", with the whole date under the pointer
export default function RelativeTime({ date }: { date: string }) {
  // The moment it appeared: a component must not read the clock on every render
  const [now] = useState(() => Date.now());

  return (
    <time dateTime={date} title={formatDate(date)}>
      {formatRelativeTime(date, now)}
    </time>
  );
}
