import { sqliteTable, integer, text, index } from "drizzle-orm/sqlite-core";
export const desks = sqliteTable("desks", {
  owner: text("owner").primaryKey(),
  prefs: text("prefs").notNull(),
  rev: integer("rev").notNull(),
});
export const jobs = sqliteTable(
  "jobs",
  {
    id: text("id").primaryKey(),
    owner: text("owner").notNull(),
    data: text("data").notNull(),
    rev: integer("rev").notNull(),
    updated: integer("updated").notNull(),
  },
  (t) => [index("jobs_by_owner").on(t.owner, t.updated)],
);
