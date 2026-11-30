ALTER TABLE construction_projects
  ADD COLUMN status text NOT NULL DEFAULT 'ACTIVE',
  ADD COLUMN deadline date,
  ADD CONSTRAINT construction_projects_status_check CHECK (status IN ('ACTIVE', 'PAUSED', 'COMPLETED'));
