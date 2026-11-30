import { sql } from "drizzle-orm";
import { check, date, index, numeric, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import type { ProjectStatus } from "@/modules/procurement/project-status";
import { users } from "./auth";

export const constructionProjects = pgTable(
  "construction_projects",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "restrict" }),
    name: text("name").notNull(),
    address: text("address").notNull(),
    budgetDirams: numeric("budget_dirams", { precision: 38, scale: 0 }),
    status: text("status").$type<ProjectStatus>().notNull().default("ACTIVE"),
    deadline: date("deadline"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("construction_projects_user_idx").on(t.userId),
    check(
      "construction_projects_status_check",
      sql`${t.status} IN ('ACTIVE', 'PAUSED', 'COMPLETED')`,
    ),
  ],
);
