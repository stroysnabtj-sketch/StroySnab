"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useLocale } from "@/i18n/provider";
import {
  projectStatuses,
  projectStatusLabels,
  type ProjectStatus,
} from "@/modules/procurement/project-status";

type ProjectFields = {
  id: string;
  name: string;
  address: string;
  budget: string;
  status: ProjectStatus;
  deadline: string | null;
};

export function ProjectForm({ project }: { project?: ProjectFields }) {
  const router = useRouter();
  const { tr } = useLocale();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const failure = tr(project ? "Не удалось сохранить объект" : "Не удалось создать объект");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    const body = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    setSaved(false);
    try {
      const response = await fetch(
        project ? `/api/account/projects/${project.id}` : "/api/account/projects",
        {
          method: project ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        },
      );
      const result = await response.json();
      if (!response.ok) throw new Error(result.error?.message ? tr(result.error.message) : failure);
      if (project) {
        setSaved(true);
        router.refresh();
      } else {
        router.push(`/account/projects/${result.id}`);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : failure);
    } finally {
      setBusy(false);
    }
  }

  return (
    <form
      className="card stack-form"
      onSubmit={submit}
      onChange={() => setSaved(false)}
      aria-busy={busy}
    >
      {!project && <h2>{tr("Новый объект")}</h2>}
      <label className="field">
        <span className="field-label">{tr("Название объекта")}</span>
        <input
          className="input"
          name="name"
          required
          minLength={2}
          maxLength={120}
          defaultValue={project?.name}
        />
      </label>
      <label className="field">
        <span className="field-label">{tr("Адрес объекта")}</span>
        <input
          className="input"
          name="address"
          required
          minLength={3}
          maxLength={500}
          defaultValue={project?.address}
        />
      </label>
      <label className="field">
        <span className="field-label">{tr("Бюджет в сомони (необязательно)")}</span>
        <input
          className="input"
          name="budget"
          inputMode="decimal"
          maxLength={24}
          defaultValue={project?.budget}
        />
      </label>
      <label className="field">
        <span className="field-label">{tr("Статус объекта")}</span>
        <select className="input" name="status" defaultValue={project?.status ?? "ACTIVE"}>
          {projectStatuses.map((status) => (
            <option key={status} value={status}>
              {tr(projectStatusLabels[status])}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span className="field-label">{tr("Крайний срок (необязательно)")}</span>
        <input
          className="input"
          type="date"
          name="deadline"
          defaultValue={project?.deadline ?? ""}
          max="9999-12-31"
        />
      </label>
      {error && (
        <p className="form-alert" role="alert">
          {error}
        </p>
      )}
      {saved && <p role="status">{tr("Объект сохранён")}</p>}
      <button className="button button-primary" disabled={busy}>
        {tr(project ? "Сохранить изменения" : "Создать объект")}
      </button>
    </form>
  );
}
