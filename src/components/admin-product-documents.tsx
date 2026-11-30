"use client";

import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";
import { formatDate } from "@/i18n";
import { productDocumentLabels, type ProductDocument } from "@/modules/catalog/product-document-types";
import { Button, DataTable, Field, Input, Select } from "./ui";
import styles from "./workspace-design.module.css";

type ApiProblem = { message?: string; fields?: Record<string, string> };

export function AdminProductDocuments({ productId, documents }: { productId: string; documents: ProductDocument[] }) {
  const router = useRouter();
  const formHeading = useRef<HTMLHeadingElement>(null);
  const [editing, setEditing] = useState<ProductDocument | null>(null);
  const [formVersion, setFormVersion] = useState(0);
  const [problem, setProblem] = useState<ApiProblem>();
  const [pending, setPending] = useState(false);
  const [notice, setNotice] = useState("");
  const baseUrl = `/api/admin/catalog/products/${productId}/documents`;

  function edit(document: ProductDocument | null) {
    setEditing(document);
    setFormVersion((version) => version + 1);
    setProblem(undefined);
    setNotice("");
    formHeading.current?.focus();
  }

  async function mutate(method: "POST" | "PUT" | "DELETE", documentId?: string, body?: FormData) {
    setPending(true);
    setProblem(undefined);
    setNotice("");
    try {
      const response = await fetch(documentId ? `${baseUrl}/${documentId}` : baseUrl, { method, body });
      if (!response.ok) {
        const payload = await response.json().catch(() => null);
        setProblem(payload?.error ?? { message: "Не удалось сохранить изменения" });
        return;
      }
      if (method !== "DELETE" || documentId === editing?.id) {
        setEditing(null);
        setFormVersion((version) => version + 1);
      }
      setNotice(method === "DELETE" ? "Документ удалён" : "Документ сохранён");
      router.refresh();
    } catch {
      setProblem({ message: "Не удалось связаться с сервером" });
    } finally {
      setPending(false);
    }
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!pending) void mutate(editing ? "PUT" : "POST", editing?.id, new FormData(event.currentTarget));
  }

  function remove(document: ProductDocument) {
    if (window.confirm(`Удалить файл «${document.fileName}»?`)) {
      void mutate("DELETE", document.id);
    }
  }

  return (
    <>
      {documents.length ? (
        <DataTable headers={["Документ", "Орган, выдавший документ", "Дата выдачи", "Действует до", "Действия"]}>
          {documents.map((document) => (
            <tr key={document.id}>
              <td>
                <strong>{productDocumentLabels[document.type]}{document.number && ` № ${document.number}`}</strong>
                <br />
                <a href={`/api/catalog/products/${productId}/documents/${document.id}?preview=1`}>{document.fileName}</a>
              </td>
              <td>{document.certifyingBody ?? "—"}</td>
              <td>{document.validFrom ? formatDate(document.validFrom) : "—"}</td>
              <td>{document.validUntil ? formatDate(document.validUntil) : "—"}</td>
              <td>
                <div className="table-actions">
                  <Button variant="ghost" disabled={pending} onClick={() => edit(document)}>Изменить</Button>
                  <Button variant="danger" disabled={pending} onClick={() => remove(document)}>Удалить</Button>
                </div>
              </td>
            </tr>
          ))}
        </DataTable>
      ) : <p className={styles.emptyText}>К товару пока не прикреплены документы.</p>}
      <section className={styles.panel}>
        <div className={styles.panelHead}>
          <h2 ref={formHeading} tabIndex={-1}>{editing ? "Изменить документ" : "Добавить документ"}</h2>
        </div>
        <form className="stack-form" key={formVersion} onSubmit={save}>
          <div className="form-grid">
            <Field label="Вид документа" error={problem?.fields?.type}>
              <Select name="type" defaultValue={editing?.type ?? "certificate"}>
                {Object.entries(productDocumentLabels).map(([type, label]) => <option value={type} key={type}>{label}</option>)}
              </Select>
            </Field>
            <Field label="Номер" error={problem?.fields?.number}>
              <Input name="number" maxLength={200} defaultValue={editing?.number ?? ""} />
            </Field>
            <Field label="Дата выдачи" error={problem?.fields?.validFrom}>
              <Input name="validFrom" type="date" defaultValue={editing?.validFrom ?? ""} />
            </Field>
            <Field label="Дата окончания" error={problem?.fields?.validUntil}>
              <Input name="validUntil" type="date" defaultValue={editing?.validUntil ?? ""} />
            </Field>
            <Field label="Орган, выдавший документ" error={problem?.fields?.certifyingBody}>
              <Input name="certifyingBody" maxLength={200} defaultValue={editing?.certifyingBody ?? ""} />
            </Field>
            <Field label={editing ? "Заменить файл" : "Файл"} hint="PDF, до 10 МБ">
              <Input name="file" type="file" accept=".pdf,application/pdf" required={!editing} />
            </Field>
          </div>
          <div className="admin-actions">
            <Button type="submit" loading={pending}>{editing ? "Сохранить" : "Добавить"}</Button>
            {editing && <Button type="button" variant="secondary" disabled={pending} onClick={() => edit(null)}>Отмена</Button>}
          </div>
          {problem?.message && <p className="field-error" role="alert">{problem.message}</p>}
          {notice && <p role="status">{notice}</p>}
        </form>
      </section>
    </>
  );
}
