import { index, jsonb, pgTable, text, timestamp, uuid } from "drizzle-orm/pg-core";
import { constructionProjects } from "./projects";

export type EstimateLine = {
  sku: string;
  name: string;
  quantity: string;
  unit: string;
  priceDirams: string;
  productId: string | null;
};

export const projectEstimates = pgTable(
  "project_estimates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    projectId: uuid("project_id")
      .notNull()
      .references(() => constructionProjects.id, { onDelete: "cascade" }),
    filename: text("filename").notNull(),
    lines: jsonb("lines").$type<EstimateLine[]>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("project_estimates_project_idx").on(t.projectId, t.createdAt.desc())],
);
