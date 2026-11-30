import { and, desc, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { getDb, type DbExecutor } from "@/db";
import {
  constructionProjects,
  customers,
  orders,
  orderPayments,
  procurementRequests,
  quotations,
} from "@/db/schema";
import { ApiError } from "@/server/api-error";
import { toDirams } from "@/modules/system/money";
import { projectStatuses } from "./project-status";

export async function listProjects(userId: string) {
  return (await getDb())
    .select({
      id: constructionProjects.id,
      name: constructionProjects.name,
      address: constructionProjects.address,
      status: constructionProjects.status,
    })
    .from(constructionProjects)
    .where(eq(constructionProjects.userId, userId))
    .orderBy(desc(constructionProjects.createdAt));
}

const projectInput = z.object({
  name: z.string().trim().min(2).max(120),
  address: z.string().trim().min(3).max(500),
  budget: z.string().trim().max(24).optional(),
  status: z.enum(projectStatuses).default("ACTIVE"),
  deadline: z
    .union([z.iso.date().refine((value) => !value.startsWith("0000")), z.literal("")])
    .optional(),
});

function projectValues(input: unknown) {
  const { name, address, budget, status, deadline } = projectInput.parse(input);
  return {
    name,
    address,
    status,
    deadline: deadline || null,
    budgetDirams: budget ? toDirams(budget, "budget").toString() : null,
  };
}

export async function createProject(userId: string, input: unknown) {
  const values = projectValues(input);
  const [project] = await (
    await getDb()
  )
    .insert(constructionProjects)
    .values({ ...values, userId })
    .returning({ id: constructionProjects.id });
  return project;
}

export async function updateProject(userId: string, id: string, input: unknown) {
  if (!z.uuid().safeParse(id).success)
    throw new ApiError(404, "project_not_found", "Объект не найден");
  const values = projectValues(input);
  const [project] = await (
    await getDb()
  )
    .update(constructionProjects)
    .set(values)
    .where(and(eq(constructionProjects.id, id), eq(constructionProjects.userId, userId)))
    .returning({ id: constructionProjects.id });
  if (!project) throw new ApiError(404, "project_not_found", "Объект не найден");
  return project;
}

export async function assertProjectOwner(
  db: DbExecutor,
  projectId?: string,
  userId?: string | null,
) {
  if (!projectId) return;
  const [project] = userId
    ? await db
        .select({ id: constructionProjects.id })
        .from(constructionProjects)
        .where(and(eq(constructionProjects.id, projectId), eq(constructionProjects.userId, userId)))
        .limit(1)
    : [];
  if (!project) throw new ApiError(404, "project_not_found", "Объект не найден");
}

export async function getProject(userId: string, id: string) {
  if (!z.uuid().safeParse(id).success) return null;
  const db = await getDb();
  const [project] = await db
    .select()
    .from(constructionProjects)
    .where(and(eq(constructionProjects.id, id), eq(constructionProjects.userId, userId)))
    .limit(1);
  if (!project) return null;
  const ownerOrders = and(eq(orders.projectId, id), eq(customers.userId, userId));
  const [projectOrders, requests, [totals]] = await Promise.all([
    db
      .select({
        id: orders.id,
        number: orders.orderNumber,
        status: orders.status,
        total: orders.totalDirams,
      })
      .from(orders)
      .innerJoin(customers, eq(orders.customerId, customers.id))
      .where(ownerOrders)
      .orderBy(desc(orders.createdAt)),
    db
      .select({
        id: procurementRequests.id,
        number: procurementRequests.number,
        status: procurementRequests.status,
        quote: sql<
          string | null
        >`case when ${quotations.status} not in ('DRAFT', 'DECLINED') then ${quotations.number} end`,
      })
      .from(procurementRequests)
      .leftJoin(quotations, eq(quotations.requestId, procurementRequests.id))
      .where(and(eq(procurementRequests.projectId, id), eq(procurementRequests.userId, userId)))
      .orderBy(desc(procurementRequests.createdAt)),
    db
      .select({
        paid: sql<string>`coalesce(sum(case when ${orderPayments.kind} = 'PAYMENT' then ${orderPayments.amountDirams} when ${orderPayments.kind} = 'REFUND' then -${orderPayments.amountDirams} else 0 end), 0)::text`,
      })
      .from(orderPayments)
      .innerJoin(orders, eq(orders.id, orderPayments.orderId))
      .innerJoin(customers, eq(orders.customerId, customers.id))
      .where(ownerOrders),
  ]);
  const ordered = projectOrders.reduce(
    (sum, order) => (order.status === "CANCELLED" ? sum : sum + BigInt(order.total)),
    0n,
  );
  return {
    project,
    orders: projectOrders,
    requests,
    ordered: ordered.toString(),
    paid: totals.paid,
  };
}
