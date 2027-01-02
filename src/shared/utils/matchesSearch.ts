function toSearchable(text: string) {
  return text.normalize("NFC").toLowerCase();
}

// Whether one of the texts holds what was searched for. An empty search matches everything.
export function matchesSearch(texts: (string | null | undefined)[], query: string) {
  const term = toSearchable(query.trim());
  return term === "" || texts.some((text) => text && toSearchable(text).includes(term));
}
