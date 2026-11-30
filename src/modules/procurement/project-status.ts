export const projectStatuses = ["ACTIVE", "PAUSED", "COMPLETED"] as const;
export type ProjectStatus = (typeof projectStatuses)[number];

export const projectStatusLabels: Record<ProjectStatus, string> = {
  ACTIVE: "В работе",
  PAUSED: "На паузе",
  COMPLETED: "Завершён",
};
