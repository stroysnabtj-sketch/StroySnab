CREATE TABLE construction_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  name text NOT NULL,
  address text NOT NULL,
  budget_dirams numeric(38,0) CHECK (budget_dirams >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX construction_projects_user_idx ON construction_projects (user_id);
--> statement-breakpoint
ALTER TABLE procurement_requests ADD COLUMN project_id uuid REFERENCES construction_projects(id) ON DELETE RESTRICT;
--> statement-breakpoint
ALTER TABLE orders ADD COLUMN project_id uuid REFERENCES construction_projects(id) ON DELETE RESTRICT;
--> statement-breakpoint
CREATE INDEX procurement_project_idx ON procurement_requests(project_id);
--> statement-breakpoint
CREATE INDEX orders_project_idx ON orders(project_id);
