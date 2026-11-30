import Link from "next/link";
import { requirePageUser } from "@/modules/auth/page";
import { listProjects } from "@/modules/procurement/projects";
import { CustomerWorkspace } from "@/components/customer-workspace";
import { ProjectForm } from "@/components/project-form";
import { projectStatusLabels } from "@/modules/procurement/project-status";
import { getTranslator } from "@/i18n/server";

export default async function ProjectsPage() {
  const user = await requirePageUser(["CUSTOMER"], "/account/projects");
  const [projects, tr] = await Promise.all([listProjects(user.id), getTranslator()]);
  return (
    <CustomerWorkspace title={tr("Мои объекты")} identity={user.phone || user.email}>
      <div className="stack-form">
        {projects.length > 0 && (
          <section className="card">
            <h2>{tr("Строительные объекты")}</h2>
            <ul>
              {projects.map((project) => (
                <li key={project.id}>
                  <Link className="text-link" href={`/account/projects/${project.id}`}>
                    {project.name}
                  </Link>
                  <p>
                    {project.address} · {tr(projectStatusLabels[project.status])}
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}
        <ProjectForm />
      </div>
    </CustomerWorkspace>
  );
}
