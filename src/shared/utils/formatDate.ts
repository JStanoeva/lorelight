type DateText = string | null | undefined;

const dateFormatter = new Intl.DateTimeFormat("en-GB", {
  day: "numeric",
  month: "short",
  year: "numeric",
});

const monthYearFormatter = new Intl.DateTimeFormat("en-GB", {
  month: "long",
  year: "numeric",
});

// en-US, because en-GB shortens September to "Sept"
const shortMonthYearFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  year: "numeric",
});

function format(formatter: Intl.DateTimeFormat, value: DateText) {
  // new Date(null) would silently become 1 January 1970.
  if (!value) {
    return "";
  }

  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "" : formatter.format(date);
}

export function formatDate(value: DateText) {
  return format(dateFormatter, value);
}

export function formatMonthYear(value: DateText) {
  return format(monthYearFormatter, value);
}

export function formatShortMonthYear(value: DateText) {
  return format(shortMonthYearFormatter, value);
}
