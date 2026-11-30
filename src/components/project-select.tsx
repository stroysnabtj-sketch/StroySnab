"use client";

import { useLocale } from "@/i18n/provider";

export type ProjectOption = { id: string; name: string };

export function ProjectSelect({
  projects,
  selected = "",
  filter = false,
}: {
  projects: ProjectOption[];
  selected?: string;
  filter?: boolean;
}) {
  const { tr } = useLocale();
  if (!projects.length) return null;
  return (
    <label className="field">
      <span className="field-label">{tr("Строительный объект")}</span>
      <select name="projectId" className="input" defaultValue={selected}>
        <option value="">{tr(filter ? "Все объекты" : "Без объекта")}</option>
        {projects.map(({ id, name }) => (
          <option key={id} value={id}>
            {name}
          </option>
        ))}
      </select>
    </label>
  );
}
