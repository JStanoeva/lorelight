export type LoreVisibility = "public" | "private" | "hidden";

interface WithVisibility {
  is_public: boolean;
}

// Others can see an entry only when the entry AND its project are public.
// "hidden" = the entry is public, but its project is private, so nobody else sees it yet.
export function getVisibility(entry: WithVisibility, project: WithVisibility): LoreVisibility {
  if (!entry.is_public) {
    return "private";
  }

  return project.is_public ? "public" : "hidden";
}

export function isEffectivelyPublic(entry: WithVisibility & { project: WithVisibility | null }) {
  return entry.is_public === true && entry.project?.is_public === true;
}
