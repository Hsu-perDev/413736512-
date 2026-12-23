import { activePerson, roster, type Data } from "./team";

export function assignment(d: Data, i: number) {
  const items = d.jobs.filter((t) => t.team.includes(i) && t.status !== "done");
  const current =
    items.find((t) => t.status === "active" && activePerson(t) === i) ||
    items.find((t) => t.status === "waiting" || t.status === "active") ||
    items.find((t) => t.status === "review");
  return {
    items,
    current,
    kind: !current
      ? "idle" as const
      : current.status === "review"
        ? "review" as const
        : current.status === "active" && activePerson(current) === i
          ? "active" as const
          : "waiting" as const,
  };
}

export function supervision(d: Data) {
  const counts = { active: 0, waiting: 0, review: 0, idle: 0 };
  roster.forEach((_, i) => counts[assignment(d, i).kind]++);
  return counts;
}

// Foot anchors on the central aisle. Return along the same aisle rather
// than taking a shortcut across the desks.
export const patrolStops = [
  { member: 1, x: 30.6, y: 63.4 },
  { member: 2, x: 40.7, y: 57.5 },
  { member: 0, x: 44.1, y: 56.2 },
  { member: 4, x: 50.2, y: 65.9 },
  { member: 3, x: 60.5, y: 60.6 },
  { member: 4, x: 50.2, y: 65.9 },
  { member: 0, x: 44.1, y: 56.2 },
  { member: 2, x: 40.7, y: 57.5 },
] as const;
