interface NamedEntry {
  id: string;
  title: string;
}

// Private lore may not have a name yet. In the lists of its project, the nameless entries are
// numbered by their age.
export function getEntryTitle(entry: NamedEntry, projectEntries: (NamedEntry & { created_at: string })[] = []) {
  if (entry.title.trim()) {
    return entry.title;
  }

  const number = projectEntries
    .filter((item) => !item.title.trim())
    .toSorted((a, b) => (a.created_at < b.created_at ? -1 : 1))
    .findIndex((item) => item.id === entry.id) + 1;

  return number > 1 ? `Untitled entry ${number}` : "Untitled entry";
}
