import type { ProjectSummary } from "../../projects/services/projectService.ts";

// What goes with an account, for the question before it's deleted. Null: the projects aren't known.
export function describeAccount(projects: Pick<ProjectSummary, "lore_count">[] | null) {
  if (!projects) {
    return "your profile, projects and lore entries, including private work";
  }

  if (projects.length === 0) {
    return "your profile";
  }

  const entryCount = projects.reduce((sum, project) => sum + project.lore_count, 0);
  const projectWords = projects.length === 1 ? "1 project" : `${projects.length} projects`;
  const entryWords = entryCount === 1 ? "1 lore entry" : `${entryCount} lore entries`;
  return `your profile, ${projectWords} and ${entryWords}, including private work`;
}
