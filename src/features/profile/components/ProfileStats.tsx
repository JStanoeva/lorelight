import type { getProfileStats } from "../utils/profileStats.ts";

export type ProfileStatValues = ReturnType<typeof getProfileStats>;

// dt before dd, so a screen reader hears "Projects, 5"; the CSS shows the number above its label
const STATS: { key: keyof ProfileStatValues; one: string; other: string }[] = [
  { key: "projects", one: "Project", other: "Projects" },
  { key: "lore", one: "Lore entry", other: "Lore entries" },
  { key: "appreciationsReceived", one: "Appreciation received", other: "Appreciations received" },
  { key: "saves", one: "Save", other: "Saves" },
];

export default function ProfileStats({ stats }: { stats: ProfileStatValues }) {
  return (
    <dl className="profile-stats">
      {STATS.map((stat) => {
        const value = stats[stat.key];

        return (
          <div key={stat.key} className="profile-stat">
            <dt>{value === 1 ? stat.one : stat.other}</dt>
            <dd>{value.toLocaleString("en-US")}</dd>
          </div>
        );
      })}
    </dl>
  );
}
