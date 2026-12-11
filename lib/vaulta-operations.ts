import mongoose from "mongoose";
import { logProjectActivity } from "@/lib/activity-logger";
import { buildOverpaymentWarning } from "@/lib/payment-helpers";
import { recomputeProjectProgress } from "@/lib/task-helpers";
import { formatDate } from "@/lib/utils";
import { Activity } from "@/models/Activity";
import { Client } from "@/models/Client";
import { Deliverable } from "@/models/Deliverable";
import { Payment } from "@/models/Payment";
import { Project } from "@/models/Project";
import { Task } from "@/models/Task";
import type {
  VaultaOperation,
  VaultaPendingActionItem,
  VaultaViewRecord,
} from "@/schemas/vaulta";

export interface VaultaClientDoc {
  _id: mongoose.Types.ObjectId;
  name: string;
  email?: string;
  phone?: string;
  company?: string;
  notes?: string;
}

export interface VaultaProjectDoc {
  _id: mongoose.Types.ObjectId;
  clientId: mongoose.Types.ObjectId;
  title: string;
  description?: string;
  agreedAmount: number;
  budget: number;
  status: string;
  priority: string;
  deadline?: Date;
}

export interface VaultaTaskDoc {
  _id: mongoose.Types.ObjectId;
  projectId: mongoose.Types.ObjectId;
  title: string;
  description?: string;
  type: string;
  status: string;
  priority: string;
  deadline: Date;
}

export interface VaultaDeliverableDoc {
  _id: mongoose.Types.ObjectId;
  projectId: mongoose.Types.ObjectId;
  title?: string;
  description: string;
  side: string;
  status: string;
}

export interface VaultaPaymentDoc {
  _id: mongoose.Types.ObjectId;
  projectId: mongoose.Types.ObjectId;
  clientId: mongoose.Types.ObjectId;
  amount: number;
  discountAmount?: number;
  type: string;
  method: string;
  date: Date;
  note?: string;
}

function parseDateOrDefault(
  raw: string | undefined,
  fallbackDaysOffset: number
): Date {
  if (raw && raw.trim() !== "") {
    const parsed = new Date(raw.trim());
    if (!Number.isNaN(parsed.getTime())) {
      return parsed;
    }
  }
  const d = new Date();
  d.setDate(d.getDate() + fallbackDaysOffset);
  return d;
}

function resolveDocDetailed<
  T extends {
    _id: mongoose.Types.ObjectId;
    name?: string;
    title?: string;
    company?: string;
    description?: string;
  },
>(
  docs: T[],
  idCandidate: string | undefined,
  nameCandidate: string | undefined,
  scopeFilter?: (d: T) => boolean
): { doc: T | null; candidates: T[] } {
  if (idCandidate && mongoose.Types.ObjectId.isValid(idCandidate)) {
    const byId = docs.find((d) => d._id.toString() === idCandidate);
    if (byId) return { doc: byId, candidates: [byId] };
  }

  const scoped = scopeFilter ? docs.filter(scopeFilter) : docs;
  const pool = scoped.length > 0 ? scoped : docs;
  const needle = (nameCandidate ?? "").trim().toLowerCase();

  if (!needle) {
    if (scopeFilter && scoped.length === 1) {
      return { doc: scoped[0], candidates: scoped };
    }
    return { doc: null, candidates: scoped.slice(0, 5) };
  }

  const exactMatches = pool.filter((d) => {
    const label = (d.name ?? d.title ?? "").trim().toLowerCase();
    const comp = (d.company ?? "").trim().toLowerCase();
    return label === needle || (comp !== "" && comp === needle);
  });
  if (exactMatches.length === 1) {
    return { doc: exactMatches[0], candidates: exactMatches };
  }
  if (exactMatches.length > 1) {
    return { doc: null, candidates: exactMatches.slice(0, 5) };
  }

  const partialMatches = pool.filter((d) => {
    const label = (d.name ?? d.title ?? d.description ?? "").trim().toLowerCase();
    const comp = (d.company ?? "").trim().toLowerCase();
    return label.includes(needle) || (comp !== "" && comp.includes(needle));
  });
  if (partialMatches.length === 1) {
    return { doc: partialMatches[0], candidates: partialMatches };
  }
  return { doc: null, candidates: partialMatches.slice(0, 5) };
}

export async function buildVaultaConfirmationPlan(params: {
  userId: mongoose.Types.ObjectId;
  operations: VaultaOperation[];
  clientsDocs: VaultaClientDoc[];
  projectsDocs: VaultaProjectDoc[];
  tasksDocs: VaultaTaskDoc[];
  deliverablesDocs: VaultaDeliverableDoc[];
  paymentsDocs: VaultaPaymentDoc[];
  formatAmt: (val: number) => string;
}): Promise<
  | {
      ok: true;
      operations: VaultaOperation[];
      pendingActions: VaultaPendingActionItem[];
    }
  | {
      ok: false;
      clarificationAnswer: string;
      followUps: string[];
    }
> {
  const virtualClients = [...params.clientsDocs];
  const virtualClientNames = new Map<string, string>(
    virtualClients.map((c) => [c._id.toString(), c.name])
  );
  const virtualProjects = [...params.projectsDocs];
  const projectMap = new Map(
    virtualProjects.map((p) => [p._id.toString(), p])
  );

  // Track virtual new client/project names planned earlier in this same batch
  const pendingNewClientNames = new Set<string>();
  const pendingNewProjectTitles = new Set<string>();

  const resolvedOps: VaultaOperation[] = [];
  const pendingActions: VaultaPendingActionItem[] = [];

  for (const op of params.operations) {
    if (op.op === "create_client") {
      pendingNewClientNames.add(op.name.trim().toLowerCase());
      const changes = [`Name: ${op.name.trim()}`];
      if (op.company) changes.push(`Company: ${op.company}`);
      if (op.email) changes.push(`Email: ${op.email}`);
      if (op.phone) changes.push(`Phone: ${op.phone}`);
      if (op.notes) changes.push(`Notes: ${op.notes}`);

      resolvedOps.push(op);
      pendingActions.push({
        op: op.op,
        actionKind: "create",
        entity: "Client",
        title: `Create Client: ${op.name.trim()}`,
        changes,
      });
      continue;
    }

    if (op.op === "update_client") {
      const match = resolveDocDetailed(
        virtualClients,
        op.clientId,
        op.clientName || op.name
      );
      if (!match.doc) {
        const names = match.candidates.map((c) => c.name);
        return {
          ok: false,
          clarificationAnswer:
            names.length > 1
              ? `Multiple clients matched (${names.join(", ")}). Please specify which exact client you want to update.`
              : `Could not find existing client "${op.clientName || op.name || ""}". Please confirm the exact client name.`,
          followUps: names.slice(0, 3).map((n) => `Update client "${n}"`),
        };
      }

      const c = match.doc;
      const changes: string[] = [];
      if (op.name && op.name.trim() !== c.name) {
        changes.push(`Name: "${c.name}" -> "${op.name.trim()}"`);
      }
      if (op.email !== undefined && op.email.trim() !== (c.email ?? "")) {
        changes.push(`Email: "${c.email || "(empty)"}" -> "${op.email.trim()}"`);
      }
      if (op.phone !== undefined && op.phone.trim() !== (c.phone ?? "")) {
        changes.push(`Phone: "${c.phone || "(empty)"}" -> "${op.phone.trim()}"`);
      }
      if (op.company !== undefined && op.company.trim() !== (c.company ?? "")) {
        changes.push(
          `Company: "${c.company || "(empty)"}" -> "${op.company.trim()}"`
        );
      }
      if (op.notes !== undefined) {
        changes.push(`Notes updated`);
      } else if (op.appendNote) {
        changes.push(`Append note: "${op.appendNote}"`);
      }

      if (changes.length === 0) {
        return {
          ok: false,
          clarificationAnswer: `What field would you like to change on client "${c.name}" (e.g. phone, email, company, notes)?`,
          followUps: [`Update phone for ${c.name}`, `Update email for ${c.name}`],
        };
      }

      resolvedOps.push({ ...op, clientId: c._id.toString(), clientName: c.name });
      pendingActions.push({
        op: op.op,
        actionKind: "update",
        entity: "Client",
        title: `Update Client: ${c.name}`,
        changes,
      });
      continue;
    }

    if (op.op === "delete_client") {
      const match = resolveDocDetailed(
        virtualClients,
        op.clientId,
        op.clientName
      );
      if (!match.doc) {
        const names = match.candidates.map((c) => c.name);
        return {
          ok: false,
          clarificationAnswer:
            names.length > 1
              ? `Multiple clients matched (${names.join(", ")}). Which client should I delete?`
              : `Could not find client "${op.clientName || ""}" to delete. Please provide the exact client name.`,
          followUps: names.slice(0, 3).map((n) => `Delete client "${n}"`),
        };
      }

      const c = match.doc;
      const linkedProjCount = await Project.countDocuments({
        userId: params.userId,
        clientId: c._id,
      });
      const linkedPayCount = await Payment.countDocuments({
        userId: params.userId,
        clientId: c._id,
      });

      resolvedOps.push({ ...op, clientId: c._id.toString(), clientName: c.name });
      pendingActions.push({
        op: op.op,
        actionKind: "delete",
        entity: "Client",
        title: `Delete Client: ${c.name}`,
        changes: [
          `Client: ${c.name}${c.company ? ` (${c.company})` : ""}`,
          `Linked projects to delete: ${linkedProjCount}`,
          `Linked payments to delete: ${linkedPayCount}`,
        ],
        warning:
          linkedProjCount > 0 || linkedPayCount > 0
            ? `Permanent delete! This will also delete ${linkedProjCount} project(s), tasks, deliverables, and ${linkedPayCount} payment(s).`
            : "Permanent delete! This action cannot be undone.",
      });
      continue;
    }

    if (op.op === "create_project") {
      const clientMatch = resolveDocDetailed(
        virtualClients,
        op.clientId,
        op.clientName
      );
      const cleanClientName = (op.clientName ?? "").trim();
      const willCreateClient =
        !clientMatch.doc &&
        cleanClientName.length >= 2 &&
        !pendingNewClientNames.has(cleanClientName.toLowerCase());

      if (!clientMatch.doc && !cleanClientName) {
        return {
          ok: false,
          clarificationAnswer: `Project "${op.title}" kis client ke liye banana hai? Existing client ka naam batayein ya naya client name dein.`,
          followUps: virtualClients
            .slice(0, 3)
            .map((c) => `Create project "${op.title}" for ${c.name}`),
        };
      }

      const fee = Math.max(0, op.agreedAmount ?? op.budget ?? 0);
      const changes = [
        `Project: ${op.title.trim()}`,
        `Client: ${
          clientMatch.doc
            ? clientMatch.doc.name
            : `${cleanClientName}${willCreateClient ? " (new client will also be created)" : ""}`
        }`,
        `Agreed Fee: ${params.formatAmt(fee)}`,
        `Status: ${op.status ?? "Planning"} | Priority: ${op.priority ?? "Medium"}`,
        `Deadline: ${formatDate(parseDateOrDefault(op.deadline, 30))}`,
      ];
      pendingNewProjectTitles.add(op.title.trim().toLowerCase());
      if (willCreateClient) {
        pendingNewClientNames.add(cleanClientName.toLowerCase());
      }

      resolvedOps.push({
        ...op,
        clientId: clientMatch.doc ? clientMatch.doc._id.toString() : "",
        clientName: clientMatch.doc ? clientMatch.doc.name : cleanClientName,
      });
      pendingActions.push({
        op: op.op,
        actionKind: "create",
        entity: "Project",
        title: `Create Project: ${op.title.trim()}`,
        changes,
      });
      continue;
    }

    if (op.op === "update_project") {
      const match = resolveDocDetailed(
        virtualProjects,
        op.projectId,
        op.projectTitle
      );
      if (!match.doc) {
        const titles = match.candidates.map((p) => p.title);
        return {
          ok: false,
          clarificationAnswer:
            titles.length > 1
              ? `Multiple projects matched (${titles.join(", ")}). Which project do you want to update?`
              : `Could not find project "${op.projectTitle || ""}" to update. Please specify the project title.`,
          followUps: titles.slice(0, 3).map((t) => `Update project "${t}"`),
        };
      }

      const p = match.doc;
      const changes: string[] = [];
      if (op.title && op.title.trim() !== p.title) {
        changes.push(`Title: "${p.title}" -> "${op.title.trim()}"`);
      }
      if (
        op.agreedAmount !== undefined &&
        op.agreedAmount !== p.agreedAmount
      ) {
        changes.push(
          `Agreed Fee: ${params.formatAmt(p.agreedAmount)} -> ${params.formatAmt(op.agreedAmount)}`
        );
      }
      if (op.budget !== undefined && op.budget !== p.budget) {
        changes.push(
          `Budget: ${params.formatAmt(p.budget)} -> ${params.formatAmt(op.budget)}`
        );
      }
      if (op.status && op.status !== p.status) {
        changes.push(`Status: ${p.status} -> ${op.status}`);
      }
      if (op.priority && op.priority !== p.priority) {
        changes.push(`Priority: ${p.priority} -> ${op.priority}`);
      }
      if (op.deadline) {
        changes.push(`Deadline -> ${formatDate(parseDateOrDefault(op.deadline, 0))}`);
      }
      if (op.description !== undefined) {
        changes.push(`Description updated`);
      }

      if (changes.length === 0) {
        return {
          ok: false,
          clarificationAnswer: `What change should I make on project "${p.title}" (status, agreed fee, deadline, or priority)?`,
          followUps: [
            `Mark "${p.title}" Completed`,
            `Change agreed fee for "${p.title}"`,
          ],
        };
      }

      resolvedOps.push({
        ...op,
        projectId: p._id.toString(),
        projectTitle: p.title,
      });
      pendingActions.push({
        op: op.op,
        actionKind: "update",
        entity: "Project",
        title: `Update Project: ${p.title}`,
        changes,
      });
      continue;
    }

    if (op.op === "delete_project") {
      const match = resolveDocDetailed(
        virtualProjects,
        op.projectId,
        op.projectTitle
      );
      if (!match.doc) {
        const titles = match.candidates.map((p) => p.title);
        return {
          ok: false,
          clarificationAnswer:
            titles.length > 1
              ? `Multiple projects matched (${titles.join(", ")}). Which project do you want to delete?`
              : `Could not find project "${op.projectTitle || ""}" to delete.`,
          followUps: titles.slice(0, 3).map((t) => `Delete project "${t}"`),
        };
      }

      const p = match.doc;
      const [taskCount, delivCount, payCount] = await Promise.all([
        Task.countDocuments({ userId: params.userId, projectId: p._id }),
        Deliverable.countDocuments({ userId: params.userId, projectId: p._id }),
        Payment.countDocuments({ userId: params.userId, projectId: p._id }),
      ]);

      resolvedOps.push({
        ...op,
        projectId: p._id.toString(),
        projectTitle: p.title,
      });
      pendingActions.push({
        op: op.op,
        actionKind: "delete",
        entity: "Project",
        title: `Delete Project: ${p.title}`,
        changes: [
          `Project: ${p.title}`,
          `Removes ${taskCount} task(s), ${delivCount} deliverable(s), and ${payCount} payment(s)`,
        ],
        warning:
          "Permanent delete! This removes the project and all its tasks, deliverables, activity & payment history.",
      });
      continue;
    }

    if (op.op === "add_task") {
      const projTitleLower = (op.projectTitle ?? "").trim().toLowerCase();
      const isPendingNewProj = pendingNewProjectTitles.has(projTitleLower);
      const match = resolveDocDetailed(
        virtualProjects,
        op.projectId,
        op.projectTitle
      );

      if (!match.doc && !isPendingNewProj) {
        const titles = match.candidates.map((p) => p.title);
        return {
          ok: false,
          clarificationAnswer:
            titles.length > 1
              ? `Multiple projects matched (${titles.join(", ")}). Which project should I add task "${op.title}" to?`
              : `Task "${op.title}" kis project me add karna hai? Please specify an existing project name.`,
          followUps: virtualProjects
            .slice(0, 3)
            .map((p) => `Add task "${op.title}" to ${p.title}`),
        };
      }

      const projName = match.doc ? match.doc.title : op.projectTitle;
      resolvedOps.push({
        ...op,
        projectId: match.doc ? match.doc._id.toString() : "",
        projectTitle: projName,
      });
      pendingActions.push({
        op: op.op,
        actionKind: "create",
        entity: "Task",
        title: `Add ${op.type === "milestone" ? "Milestone" : "Task"}: ${op.title}`,
        changes: [
          `Project: ${projName}`,
          `Title: ${op.title}`,
          `Priority: ${op.priority ?? "Medium"} | Status: ${op.status ?? "To Do"}`,
          `Deadline: ${formatDate(parseDateOrDefault(op.deadline, 7))}`,
        ],
      });
      continue;
    }

    if (op.op === "update_task") {
      const projMatch =
        op.projectId || op.projectTitle
          ? resolveDocDetailed(virtualProjects, op.projectId, op.projectTitle).doc
          : null;

      const taskMatch = resolveDocDetailed(
        params.tasksDocs,
        op.taskId,
        op.taskTitle,
        projMatch
          ? (t) => t.projectId.toString() === projMatch._id.toString()
          : undefined
      );

      if (!taskMatch.doc) {
        const labels = taskMatch.candidates.map((t) => {
          const pTitle = projectMap.get(t.projectId.toString())?.title;
          return pTitle ? `${t.title} (${pTitle})` : t.title;
        });
        return {
          ok: false,
          clarificationAnswer:
            labels.length > 1
              ? `Multiple tasks matched: ${labels.join(", ")}. Please confirm which exact task to update.`
              : `Could not find task "${op.taskTitle || ""}" to update. Please share the exact task name or project.`,
          followUps: taskMatch.candidates
            .slice(0, 3)
            .map((t) => `Update task "${t.title}"`),
        };
      }

      const t = taskMatch.doc;
      const pTitle = projectMap.get(t.projectId.toString())?.title ?? "Project";
      const changes: string[] = [];
      if (op.title && op.title.trim() !== t.title) {
        changes.push(`Title: "${t.title}" -> "${op.title.trim()}"`);
      }
      if (op.status && op.status !== t.status) {
        changes.push(`Status: ${t.status} -> ${op.status}`);
      }
      if (op.priority && op.priority !== t.priority) {
        changes.push(`Priority: ${t.priority} -> ${op.priority}`);
      }
      if (op.type && op.type !== t.type) {
        changes.push(`Type: ${t.type} -> ${op.type}`);
      }
      if (op.deadline) {
        changes.push(`Deadline -> ${formatDate(parseDateOrDefault(op.deadline, 0))}`);
      }
      if (op.description !== undefined) {
        changes.push(`Description updated`);
      }

      if (changes.length === 0) {
        return {
          ok: false,
          clarificationAnswer: `What should I change on task "${t.title}" (status To Do / In Progress / Completed, priority, or deadline)?`,
          followUps: [
            `Mark "${t.title}" Completed`,
            `Set "${t.title}" priority to High`,
          ],
        };
      }

      resolvedOps.push({
        ...op,
        taskId: t._id.toString(),
        taskTitle: t.title,
        projectId: t.projectId.toString(),
        projectTitle: pTitle,
      });
      pendingActions.push({
        op: op.op,
        actionKind: "update",
        entity: "Task",
        title: `Update Task: ${t.title}`,
        changes: [`Project: ${pTitle}`, ...changes],
      });
      continue;
    }

    if (op.op === "delete_task") {
      const projMatch =
        op.projectId || op.projectTitle
          ? resolveDocDetailed(virtualProjects, op.projectId, op.projectTitle).doc
          : null;

      const taskMatch = resolveDocDetailed(
        params.tasksDocs,
        op.taskId,
        op.taskTitle,
        projMatch
          ? (t) => t.projectId.toString() === projMatch._id.toString()
          : undefined
      );

      if (!taskMatch.doc) {
        const labels = taskMatch.candidates.map((t) => {
          const pTitle = projectMap.get(t.projectId.toString())?.title;
          return pTitle ? `${t.title} (${pTitle})` : t.title;
        });
        return {
          ok: false,
          clarificationAnswer:
            labels.length > 1
              ? `Multiple tasks matched: ${labels.join(", ")}. Which one should I delete?`
              : `Could not find task "${op.taskTitle || ""}" to delete.`,
          followUps: taskMatch.candidates
            .slice(0, 3)
            .map((t) => `Delete task "${t.title}"`),
        };
      }

      const t = taskMatch.doc;
      const pTitle = projectMap.get(t.projectId.toString())?.title ?? "Project";

      resolvedOps.push({
        ...op,
        taskId: t._id.toString(),
        taskTitle: t.title,
        projectId: t.projectId.toString(),
        projectTitle: pTitle,
      });
      pendingActions.push({
        op: op.op,
        actionKind: "delete",
        entity: "Task",
        title: `Delete Task: ${t.title}`,
        changes: [`Project: ${pTitle}`, `Status: ${t.status}`],
        warning:
          "Permanent delete! Project completion progress % will also recalculate.",
      });
      continue;
    }

    if (op.op === "add_deliverable") {
      const projTitleLower = (op.projectTitle ?? "").trim().toLowerCase();
      const isPendingNewProj = pendingNewProjectTitles.has(projTitleLower);
      const match = resolveDocDetailed(
        virtualProjects,
        op.projectId,
        op.projectTitle
      );

      if (!match.doc && !isPendingNewProj) {
        const titles = match.candidates.map((p) => p.title);
        return {
          ok: false,
          clarificationAnswer:
            titles.length > 1
              ? `Multiple projects matched (${titles.join(", ")}). Which project should I add this deliverable to?`
              : `Deliverable kis project me add karna hai? Please specify a project name.`,
          followUps: virtualProjects
            .slice(0, 3)
            .map((p) => `Add deliverable to ${p.title}`),
        };
      }

      const projName = match.doc ? match.doc.title : op.projectTitle;
      const sideLabel =
        op.side === "from_client" ? "From Client (requested from client)" : "My Side (your delivery)";

      resolvedOps.push({
        ...op,
        projectId: match.doc ? match.doc._id.toString() : "",
        projectTitle: projName,
      });
      pendingActions.push({
        op: op.op,
        actionKind: "create",
        entity: "Deliverable",
        title: `Add Deliverable: ${op.title || op.description.slice(0, 48)}`,
        changes: [
          `Project: ${projName}`,
          `Side: ${sideLabel}`,
          `Item: ${op.description}`,
          `Status: ${op.status ?? "Pending"}`,
        ],
      });
      continue;
    }

    if (op.op === "update_deliverable") {
      const projMatch =
        op.projectId || op.projectTitle
          ? resolveDocDetailed(virtualProjects, op.projectId, op.projectTitle).doc
          : null;

      const delivMatch = resolveDocDetailed(
        params.deliverablesDocs,
        op.deliverableId,
        op.deliverableTitle,
        projMatch
          ? (d) => d.projectId.toString() === projMatch._id.toString()
          : undefined
      );

      if (!delivMatch.doc) {
        const labels = delivMatch.candidates.map((d) => {
          const label = d.title || d.description.slice(0, 40);
          const pTitle = projectMap.get(d.projectId.toString())?.title;
          return pTitle ? `${label} (${pTitle})` : label;
        });
        return {
          ok: false,
          clarificationAnswer:
            labels.length > 1
              ? `Multiple deliverables matched: ${labels.join(", ")}. Which one should I update?`
              : `Could not find deliverable "${op.deliverableTitle || ""}" to update.`,
          followUps: delivMatch.candidates
            .slice(0, 3)
            .map(
              (d) =>
                `Mark deliverable "${d.title || d.description.slice(0, 30)}" Approved`
            ),
        };
      }

      const d = delivMatch.doc;
      const pTitle = projectMap.get(d.projectId.toString())?.title ?? "Project";
      const label = d.title || d.description.slice(0, 45);
      const changes: string[] = [];
      if (op.status && op.status !== d.status) {
        changes.push(`Status: ${d.status} -> ${op.status}`);
      }
      if (op.side && op.side !== d.side) {
        changes.push(
          `Side: ${d.side === "from_client" ? "From Client" : "My Side"} -> ${
            op.side === "from_client" ? "From Client" : "My Side"
          }`
        );
      }
      if (op.title && op.title.trim() !== (d.title ?? "")) {
        changes.push(`Title -> "${op.title.trim()}"`);
      }
      if (op.description && op.description.trim() !== d.description) {
        changes.push(`Description updated`);
      }
      if (op.note) {
        changes.push(`History note: "${op.note}"`);
      }

      if (changes.length === 0) {
        return {
          ok: false,
          clarificationAnswer: `What change should I apply to deliverable "${label}" (e.g. Submitted, Approved, Revision Required, or My Side / From Client)?`,
          followUps: [
            `Mark "${label}" Submitted`,
            `Mark "${label}" Approved`,
          ],
        };
      }

      resolvedOps.push({
        ...op,
        deliverableId: d._id.toString(),
        deliverableTitle: label,
        projectId: d.projectId.toString(),
        projectTitle: pTitle,
      });
      pendingActions.push({
        op: op.op,
        actionKind: "update",
        entity: "Deliverable",
        title: `Update Deliverable: ${label}`,
        changes: [`Project: ${pTitle}`, ...changes],
      });
      continue;
    }

    if (op.op === "delete_deliverable") {
      const projMatch =
        op.projectId || op.projectTitle
          ? resolveDocDetailed(virtualProjects, op.projectId, op.projectTitle).doc
          : null;

      const delivMatch = resolveDocDetailed(
        params.deliverablesDocs,
        op.deliverableId,
        op.deliverableTitle,
        projMatch
          ? (d) => d.projectId.toString() === projMatch._id.toString()
          : undefined
      );

      if (!delivMatch.doc) {
        const labels = delivMatch.candidates.map(
          (d) => d.title || d.description.slice(0, 40)
        );
        return {
          ok: false,
          clarificationAnswer:
            labels.length > 1
              ? `Multiple deliverables matched: ${labels.join(", ")}. Which one should I delete?`
              : `Could not find deliverable "${op.deliverableTitle || ""}" to delete.`,
          followUps: labels.slice(0, 3).map((l) => `Delete deliverable "${l}"`),
        };
      }

      const d = delivMatch.doc;
      const pTitle = projectMap.get(d.projectId.toString())?.title ?? "Project";
      const label = d.title || d.description.slice(0, 45);

      resolvedOps.push({
        ...op,
        deliverableId: d._id.toString(),
        deliverableTitle: label,
        projectId: d.projectId.toString(),
        projectTitle: pTitle,
      });
      pendingActions.push({
        op: op.op,
        actionKind: "delete",
        entity: "Deliverable",
        title: `Delete Deliverable: ${label}`,
        changes: [
          `Project: ${pTitle}`,
          `Side: ${d.side === "from_client" ? "From Client" : "My Side"} · ${d.status}`,
        ],
        warning: "Permanent delete! This deliverable item will be removed.",
      });
      continue;
    }

    if (op.op === "record_payment") {
      const projTitleLower = (op.projectTitle ?? "").trim().toLowerCase();
      const isPendingNewProj = pendingNewProjectTitles.has(projTitleLower);
      const clientFilter = (op.clientName ?? "").trim().toLowerCase();
      const match = resolveDocDetailed(
        virtualProjects,
        op.projectId,
        op.projectTitle,
        clientFilter
          ? (p) => {
              const cName =
                virtualClientNames.get(p.clientId.toString()) ?? "";
              return cName.toLowerCase().includes(clientFilter);
            }
          : undefined
      );

      if (!match.doc && !isPendingNewProj) {
        const titles = match.candidates.map((p) => p.title);
        return {
          ok: false,
          clarificationAnswer:
            titles.length > 1
              ? `Multiple projects matched (${titles.join(", ")}). Which project should I record this payment under?`
              : `Payment kis project ke liye record karni hai? Please confirm the project title.`,
          followUps: virtualProjects
            .slice(0, 3)
            .map((p) => `Record payment for "${p.title}"`),
        };
      }

      const cashAmt = Math.max(0, op.amount ?? 0);
      const discAmt = Math.max(0, op.discountAmount ?? 0);
      if (cashAmt <= 0 && discAmt <= 0) {
        return {
          ok: false,
          clarificationAnswer: `Kitna amount (ya discount) record karna hai? Please specify payment amount.`,
          followUps: ["Record INR 5,000 via UPI", "Settle full balance"],
        };
      }

      const projName = match.doc ? match.doc.title : op.projectTitle;
      const changes = [
        `Project: ${projName}`,
        `Cash Amount: ${params.formatAmt(cashAmt)}`,
        ...(discAmt > 0 ? [`Discount: ${params.formatAmt(discAmt)}`] : []),
        `Type: ${op.type ?? "milestone"} | Method: ${op.method ?? "Bank Transfer"}`,
      ];

      let warning: string | undefined;
      if (match.doc) {
        const existingPaid = params.paymentsDocs
          .filter((p) => p.projectId.toString() === match.doc!._id.toString())
          .reduce((acc, p) => acc + p.amount, 0);
        const existingDisc = params.paymentsDocs
          .filter((p) => p.projectId.toString() === match.doc!._id.toString())
          .reduce((acc, p) => acc + (p.discountAmount ?? 0), 0);
        const over = buildOverpaymentWarning(
          match.doc.agreedAmount,
          existingPaid + cashAmt,
          existingDisc + discAmt
        );
        if (over) warning = over;
      }

      resolvedOps.push({
        ...op,
        projectId: match.doc ? match.doc._id.toString() : "",
        projectTitle: projName,
      });
      pendingActions.push({
        op: op.op,
        actionKind: "create",
        entity: "Payment",
        title: `Record Payment: ${params.formatAmt(cashAmt)}${
          discAmt > 0 ? ` + ${params.formatAmt(discAmt)} discount` : ""
        }`,
        changes,
        warning,
      });
      continue;
    }

    if (op.op === "update_payment") {
      const projMatch =
        op.projectId || op.projectTitle
          ? resolveDocDetailed(virtualProjects, op.projectId, op.projectTitle).doc
          : null;

      let targetPay =
        op.paymentId && mongoose.Types.ObjectId.isValid(op.paymentId)
          ? params.paymentsDocs.find(
              (p) => p._id.toString() === op.paymentId
            ) ?? null
          : null;

      if (!targetPay && projMatch) {
        const inProj = params.paymentsDocs.filter(
          (p) => p.projectId.toString() === projMatch._id.toString()
        );
        if (inProj.length === 1) {
          targetPay = inProj[0];
        } else if (inProj.length > 1) {
          return {
            ok: false,
            clarificationAnswer: `Project "${projMatch.title}" me ${inProj.length} payments hain:\n${inProj
              .slice(0, 4)
              .map(
                (p, i) =>
                  `${i + 1}. ${params.formatAmt(p.amount)} (${p.method}, ${formatDate(p.date)})`
              )
              .join("\n")}\nKaunsa payment update karna hai? Date ya amount batayein.`,
            followUps: inProj
              .slice(0, 2)
              .map(
                (p) =>
                  `Update ${params.formatAmt(p.amount)} payment (${formatDate(p.date)})`
              ),
          };
        }
      }

      if (!targetPay) {
        return {
          ok: false,
          clarificationAnswer: `Kaunsa payment entry update karna hai? Project ka naam aur payment date/amount batayein.`,
          followUps: ["Show recent payments"],
        };
      }

      const pTitle =
        projectMap.get(targetPay.projectId.toString())?.title ?? "Project";
      const changes: string[] = [`Project: ${pTitle}`];
      if (op.amount !== undefined && op.amount !== targetPay.amount) {
        changes.push(
          `Amount: ${params.formatAmt(targetPay.amount)} -> ${params.formatAmt(op.amount)}`
        );
      }
      if (
        op.discountAmount !== undefined &&
        op.discountAmount !== (targetPay.discountAmount ?? 0)
      ) {
        changes.push(
          `Discount: ${params.formatAmt(targetPay.discountAmount ?? 0)} -> ${params.formatAmt(op.discountAmount)}`
        );
      }
      if (op.method && op.method !== targetPay.method) {
        changes.push(`Method: ${targetPay.method} -> ${op.method}`);
      }
      if (op.type && op.type !== targetPay.type) {
        changes.push(`Type: ${targetPay.type} -> ${op.type}`);
      }
      if (op.date) {
        changes.push(`Date -> ${formatDate(parseDateOrDefault(op.date, 0))}`);
      }
      if (op.note !== undefined) {
        changes.push(`Note updated`);
      }

      resolvedOps.push({
        ...op,
        paymentId: targetPay._id.toString(),
        projectId: targetPay.projectId.toString(),
        projectTitle: pTitle,
      });
      pendingActions.push({
        op: op.op,
        actionKind: "update",
        entity: "Payment",
        title: `Update Payment on ${pTitle}`,
        changes,
      });
      continue;
    }

    if (op.op === "delete_payment") {
      const projMatch =
        op.projectId || op.projectTitle
          ? resolveDocDetailed(virtualProjects, op.projectId, op.projectTitle).doc
          : null;

      let targetPay =
        op.paymentId && mongoose.Types.ObjectId.isValid(op.paymentId)
          ? params.paymentsDocs.find(
              (p) => p._id.toString() === op.paymentId
            ) ?? null
          : null;

      if (!targetPay && projMatch) {
        const inProj = params.paymentsDocs.filter(
          (p) => p.projectId.toString() === projMatch._id.toString()
        );
        if (inProj.length === 1) {
          targetPay = inProj[0];
        } else if (op.amountHint !== undefined) {
          const byAmt = inProj.filter((p) => p.amount === op.amountHint);
          if (byAmt.length === 1) targetPay = byAmt[0];
        }
        if (!targetPay && inProj.length > 1) {
          return {
            ok: false,
            clarificationAnswer: `Project "${projMatch.title}" me ${inProj.length} payments hain:\n${inProj
              .slice(0, 4)
              .map(
                (p, i) =>
                  `${i + 1}. ${params.formatAmt(p.amount)} (${p.method}, ${formatDate(p.date)})`
              )
              .join("\n")}\nKaunsa payment delete karna hai?`,
            followUps: inProj
              .slice(0, 2)
              .map(
                (p) =>
                  `Delete ${params.formatAmt(p.amount)} payment (${formatDate(p.date)})`
              ),
          };
        }
      }

      if (!targetPay) {
        return {
          ok: false,
          clarificationAnswer: `Kaunsa payment delete karna hai? Project name aur payment amount/date batayein.`,
          followUps: ["Show recent payments"],
        };
      }

      const pTitle =
        projectMap.get(targetPay.projectId.toString())?.title ?? "Project";

      resolvedOps.push({
        ...op,
        paymentId: targetPay._id.toString(),
        projectId: targetPay.projectId.toString(),
        projectTitle: pTitle,
      });
      pendingActions.push({
        op: op.op,
        actionKind: "delete",
        entity: "Payment",
        title: `Delete Payment: ${params.formatAmt(targetPay.amount)}`,
        changes: [
          `Project: ${pTitle}`,
          `Amount: ${params.formatAmt(targetPay.amount)}${
            (targetPay.discountAmount ?? 0) > 0
              ? ` + ${params.formatAmt(targetPay.discountAmount ?? 0)} discount`
              : ""
          }`,
          `Date: ${formatDate(targetPay.date)} · ${targetPay.method}`,
        ],
        warning:
          "Permanent delete! This payment entry will be removed and due balance will update.",
      });
    }
  }

  return { ok: true, operations: resolvedOps, pendingActions };
}

export async function executeVaultaOperations(params: {
  userId: mongoose.Types.ObjectId;
  operations: VaultaOperation[];
  clientsDocs: VaultaClientDoc[];
  projectsDocs: VaultaProjectDoc[];
  tasksDocs: VaultaTaskDoc[];
  deliverablesDocs: VaultaDeliverableDoc[];
  paymentsDocs: VaultaPaymentDoc[];
  formatAmt: (val: number) => string;
}): Promise<{
  executedActions: string[];
  createdRecords: VaultaViewRecord[];
  mutated: boolean;
  didRecordPayment: boolean;
  touchedClientIds: Set<string>;
  touchedProjectIds: Set<string>;
}> {
  const executedActions: string[] = [];
  const createdRecords: VaultaViewRecord[] = [];
  const touchedClientIds = new Set<string>();
  const touchedProjectIds = new Set<string>();
  let mutated = false;
  let didRecordPayment = false;

  const runtimeClients = [...params.clientsDocs];
  const clientNameLookup = new Map<string, string>(
    runtimeClients.map((c) => [c._id.toString(), c.name.toLowerCase()])
  );
  const runtimeProjects = params.projectsDocs.map((p) => ({
    ...p,
    _clientNameLower: clientNameLookup.get(p.clientId.toString()) ?? "",
  }));

  for (const op of params.operations) {
    try {
      // --- CLIENT OPS ---
      if (op.op === "create_client") {
        const cleanEmail = (op.email ?? "").trim().toLowerCase();
        if (cleanEmail) {
          const dup = await Client.findOne({
            userId: params.userId,
            email: cleanEmail,
          })
            .select("_id name")
            .lean();
          if (dup) {
            executedActions.push(
              `Skipped create: client "${dup.name}" already uses email ${cleanEmail}.`
            );
            continue;
          }
        }

        const created = await Client.create({
          userId: params.userId,
          name: op.name.trim(),
          email: cleanEmail,
          phone: (op.phone ?? "").trim(),
          company: (op.company ?? "").trim(),
          notes: (op.notes ?? "").trim(),
        });

        const cid = created._id.toString();
        runtimeClients.unshift({
          _id: created._id,
          name: created.name,
          email: created.email,
          phone: created.phone,
          company: created.company,
          notes: created.notes,
        });
        clientNameLookup.set(cid, created.name.toLowerCase());
        mutated = true;
        touchedClientIds.add(cid);
        executedActions.push(`Added client "${created.name}".`);
        createdRecords.push({
          kind: "client",
          title: created.company
            ? `${created.name} (${created.company})`
            : created.name,
          subtitle: "New client added",
          metric: "Client",
          href: `/clients/${cid}`,
        });
        continue;
      }

      if (op.op === "update_client") {
        const target = resolveDocDetailed(
          runtimeClients,
          op.clientId,
          op.clientName || op.name
        ).doc;
        if (!target) {
          executedActions.push(
            `Could not find client "${op.clientName || op.clientId || ""}".`
          );
          continue;
        }
        const doc = await Client.findOne({
          _id: target._id,
          userId: params.userId,
        });
        if (!doc) continue;

        const changed: string[] = [];
        if (op.name && op.name.trim().length >= 2) {
          doc.name = op.name.trim();
          changed.push("name");
        }
        if (op.email !== undefined) {
          const cleanEmail = op.email.trim().toLowerCase();
          if (cleanEmail && cleanEmail !== doc.email) {
            const dup = await Client.findOne({
              userId: params.userId,
              email: cleanEmail,
              _id: { $ne: doc._id },
            })
              .select("_id name")
              .lean();
            if (dup) {
              executedActions.push(
                `Skipped email update: "${dup.name}" already uses ${cleanEmail}.`
              );
              continue;
            }
          }
          doc.email = cleanEmail;
          changed.push("email");
        }
        if (op.phone !== undefined) {
          doc.phone = op.phone.trim();
          changed.push("phone");
        }
        if (op.company !== undefined) {
          doc.company = op.company.trim();
          changed.push("company");
        }
        if (op.notes !== undefined) {
          doc.notes = op.notes.trim();
          changed.push("notes");
        } else if (op.appendNote && op.appendNote.trim()) {
          doc.notes = doc.notes
            ? `${doc.notes}\n${op.appendNote.trim()}`
            : op.appendNote.trim();
          changed.push("note added");
        }

        if (changed.length === 0) continue;
        await doc.save();
        const cid = doc._id.toString();
        mutated = true;
        touchedClientIds.add(cid);
        executedActions.push(
          `Updated client "${doc.name}" (${changed.join(", ")}).`
        );
        createdRecords.push({
          kind: "client",
          title: doc.name,
          subtitle: `Updated: ${changed.join(", ")}`,
          metric: "Updated",
          href: `/clients/${cid}`,
        });
        continue;
      }

      if (op.op === "delete_client") {
        const target = resolveDocDetailed(
          runtimeClients,
          op.clientId,
          op.clientName
        ).doc;
        if (!target) {
          executedActions.push(
            `Could not find client "${op.clientName || op.clientId || ""}" to delete.`
          );
          continue;
        }
        const linkedProjects = await Project.find({
          userId: params.userId,
          clientId: target._id,
        })
          .select("_id")
          .lean();
        const projIds = linkedProjects.map((p) => p._id);

        await Promise.all([
          ...(projIds.length > 0
            ? [
                Task.deleteMany({
                  userId: params.userId,
                  projectId: { $in: projIds },
                }),
                Deliverable.deleteMany({
                  userId: params.userId,
                  projectId: { $in: projIds },
                }),
                Activity.deleteMany({
                  userId: params.userId,
                  projectId: { $in: projIds },
                }),
              ]
            : []),
          Payment.deleteMany({ userId: params.userId, clientId: target._id }),
          Project.deleteMany({ userId: params.userId, clientId: target._id }),
          Client.deleteOne({ _id: target._id, userId: params.userId }),
        ]);

        mutated = true;
        executedActions.push(
          `Deleted client "${target.name}"${
            projIds.length > 0
              ? ` and ${projIds.length} linked project(s)`
              : ""
          }.`
        );
        continue;
      }

      // --- PROJECT OPS ---
      if (op.op === "create_project") {
        let targetClient = resolveDocDetailed(
          runtimeClients,
          op.clientId,
          op.clientName
        ).doc;

        if (!targetClient && op.clientName && op.clientName.trim().length >= 2) {
          const createdClient = await Client.create({
            userId: params.userId,
            name: op.clientName.trim(),
            email: "",
            phone: "",
            company: "",
            notes: "",
          });
          const cid = createdClient._id.toString();
          targetClient = {
            _id: createdClient._id,
            name: createdClient.name,
            email: "",
            phone: "",
            company: "",
            notes: "",
          };
          runtimeClients.unshift(targetClient);
          clientNameLookup.set(cid, createdClient.name.toLowerCase());
          touchedClientIds.add(cid);
          executedActions.push(`Added client "${createdClient.name}".`);
        }

        if (!targetClient) {
          executedActions.push(
            `Could not create project "${op.title}": specify a client.`
          );
          continue;
        }

        const startDate = parseDateOrDefault(op.startDate, 0);
        let deadline = parseDateOrDefault(op.deadline, 30);
        if (deadline < startDate) {
          deadline = new Date(startDate);
          deadline.setDate(deadline.getDate() + 30);
        }

        const agreed = Math.max(0, op.agreedAmount ?? op.budget ?? 0);
        const budget = Math.max(0, op.budget ?? agreed);

        const createdProject = await Project.create({
          userId: params.userId,
          clientId: targetClient._id,
          title: op.title.trim(),
          description: (op.description ?? "").trim(),
          budget,
          agreedAmount: agreed,
          startDate,
          deadline,
          status: op.status ?? "Planning",
          priority: op.priority ?? "Medium",
          progress: 0,
        });

        await logProjectActivity({
          userId: params.userId,
          projectId: createdProject._id,
          type: "project_created",
          message: `Project "${createdProject.title}" created via Vaulta AI with agreed fee ${params.formatAmt(agreed)}.`,
        });

        const pid = createdProject._id.toString();
        const cid = targetClient._id.toString();
        runtimeProjects.unshift({
          _id: createdProject._id,
          clientId: targetClient._id,
          title: createdProject.title,
          agreedAmount: createdProject.agreedAmount,
          budget: createdProject.budget,
          status: createdProject.status,
          priority: createdProject.priority,
          _clientNameLower: targetClient.name.toLowerCase(),
        });

        mutated = true;
        touchedProjectIds.add(pid);
        touchedClientIds.add(cid);
        executedActions.push(
          `Created project "${createdProject.title}" for ${targetClient.name} (${params.formatAmt(agreed)}).`
        );
        createdRecords.push({
          kind: "project",
          title: createdProject.title,
          subtitle: `${targetClient.name} · ${createdProject.status}`,
          metric: params.formatAmt(agreed),
          href: `/projects/${pid}`,
        });
        continue;
      }

      if (op.op === "update_project") {
        const targetProj = resolveDocDetailed(
          runtimeProjects,
          op.projectId,
          op.projectTitle
        ).doc;
        if (!targetProj) {
          executedActions.push(
            `Could not find project "${op.projectTitle || op.projectId || ""}".`
          );
          continue;
        }
        const doc = await Project.findOne({
          _id: targetProj._id,
          userId: params.userId,
        });
        if (!doc) continue;

        const prevStatus = doc.status;
        const changed: string[] = [];
        if (op.title && op.title.trim().length >= 2) {
          doc.title = op.title.trim();
          changed.push("title");
        }
        if (op.description !== undefined) {
          doc.description = op.description.trim();
          changed.push("description");
        }
        if (op.budget !== undefined) {
          doc.budget = Math.max(0, op.budget);
          changed.push("budget");
        }
        if (op.agreedAmount !== undefined) {
          doc.agreedAmount = Math.max(0, op.agreedAmount);
          changed.push("agreed fee");
        }
        if (op.deadline) {
          const parsedDeadline = new Date(op.deadline);
          if (!Number.isNaN(parsedDeadline.getTime())) {
            doc.deadline = parsedDeadline;
            changed.push("deadline");
          }
        }
        if (op.status) {
          doc.status = op.status;
          changed.push(`status -> ${op.status}`);
        }
        if (op.priority) {
          doc.priority = op.priority;
          changed.push(`priority -> ${op.priority}`);
        }

        if (changed.length === 0) continue;
        await doc.save();

        if (op.status && op.status !== prevStatus) {
          await logProjectActivity({
            userId: params.userId,
            projectId: doc._id,
            type: "status_change",
            message: `Project status changed from "${prevStatus}" to "${op.status}" (via Vaulta AI).`,
          });
        }

        const pid = doc._id.toString();
        mutated = true;
        touchedProjectIds.add(pid);
        touchedClientIds.add(doc.clientId.toString());
        executedActions.push(
          `Updated project "${doc.title}" (${changed.join(", ")}).`
        );
        createdRecords.push({
          kind: "project",
          title: doc.title,
          subtitle: `Updated: ${changed.join(", ")}`,
          metric: params.formatAmt(doc.agreedAmount),
          href: `/projects/${pid}`,
        });
        continue;
      }

      if (op.op === "delete_project") {
        const targetProj = resolveDocDetailed(
          runtimeProjects,
          op.projectId,
          op.projectTitle
        ).doc;
        if (!targetProj) {
          executedActions.push(
            `Could not find project "${op.projectTitle || op.projectId || ""}" to delete.`
          );
          continue;
        }
        await Promise.all([
          Payment.deleteMany({ userId: params.userId, projectId: targetProj._id }),
          Task.deleteMany({ userId: params.userId, projectId: targetProj._id }),
          Deliverable.deleteMany({
            userId: params.userId,
            projectId: targetProj._id,
          }),
          Activity.deleteMany({ userId: params.userId, projectId: targetProj._id }),
          Project.deleteOne({ _id: targetProj._id, userId: params.userId }),
        ]);

        mutated = true;
        touchedClientIds.add(targetProj.clientId.toString());
        executedActions.push(`Deleted project "${targetProj.title}".`);
        continue;
      }

      // --- TASK OPS ---
      if (op.op === "add_task") {
        const targetProj = resolveDocDetailed(
          runtimeProjects,
          op.projectId,
          op.projectTitle
        ).doc;
        if (!targetProj) {
          executedActions.push(
            `Could not find project "${op.projectTitle || op.projectId || ""}" for task.`
          );
          continue;
        }
        const count = await Task.countDocuments({
          userId: params.userId,
          projectId: targetProj._id,
          status: op.status ?? "To Do",
        });

        await Task.create({
          userId: params.userId,
          projectId: targetProj._id,
          title: op.title.trim(),
          description: (op.description ?? "").trim(),
          type: op.type ?? "task",
          deadline: parseDateOrDefault(op.deadline, 7),
          priority: op.priority ?? "Medium",
          status: op.status ?? "To Do",
          completedAt: op.status === "Completed" ? new Date() : null,
          order: count,
        });

        await recomputeProjectProgress(params.userId, targetProj._id);
        const pid = targetProj._id.toString();
        mutated = true;
        touchedProjectIds.add(pid);
        executedActions.push(
          `Added ${op.type ?? "task"} "${op.title}" to "${targetProj.title}".`
        );
        createdRecords.push({
          kind: "task",
          title: op.title,
          subtitle: `${targetProj.title} · ${op.status ?? "To Do"}`,
          metric: op.priority ?? "Medium",
          href: `/projects/${pid}?tab=tasks`,
        });
        continue;
      }

      if (op.op === "update_task") {
        const targetTask = resolveDocDetailed(
          params.tasksDocs,
          op.taskId,
          op.taskTitle
        ).doc;
        if (!targetTask) {
          executedActions.push(
            `Could not find task "${op.taskTitle || op.taskId || ""}".`
          );
          continue;
        }
        const doc = await Task.findOne({
          _id: targetTask._id,
          userId: params.userId,
        });
        if (!doc) continue;

        const changed: string[] = [];
        if (op.title && op.title.trim().length >= 2) {
          doc.title = op.title.trim();
          changed.push("title");
        }
        if (op.description !== undefined) {
          doc.description = op.description.trim();
          changed.push("description");
        }
        if (op.type) {
          doc.type = op.type;
          changed.push(`type -> ${op.type}`);
        }
        if (op.priority) {
          doc.priority = op.priority;
          changed.push(`priority -> ${op.priority}`);
        }
        if (op.deadline) {
          const parsedD = new Date(op.deadline);
          if (!Number.isNaN(parsedD.getTime())) {
            doc.deadline = parsedD;
            changed.push("deadline");
          }
        }
        if (op.status && op.status !== doc.status) {
          doc.status = op.status;
          doc.completedAt = op.status === "Completed" ? new Date() : null;
          changed.push(`status -> ${op.status}`);
        }

        if (changed.length === 0) continue;
        await doc.save();
        await recomputeProjectProgress(params.userId, doc.projectId);

        const pid = doc.projectId.toString();
        mutated = true;
        touchedProjectIds.add(pid);
        executedActions.push(
          `Updated task "${doc.title}" (${changed.join(", ")}).`
        );
        createdRecords.push({
          kind: "task",
          title: doc.title,
          subtitle: `Updated: ${changed.join(", ")}`,
          metric: doc.status,
          href: `/projects/${pid}?tab=tasks`,
        });
        continue;
      }

      if (op.op === "delete_task") {
        const targetTask = resolveDocDetailed(
          params.tasksDocs,
          op.taskId,
          op.taskTitle
        ).doc;
        if (!targetTask) {
          executedActions.push(
            `Could not find task "${op.taskTitle || op.taskId || ""}" to delete.`
          );
          continue;
        }
        const deleted = await Task.findOneAndDelete({
          _id: targetTask._id,
          userId: params.userId,
        }).lean();
        if (!deleted) continue;

        await recomputeProjectProgress(params.userId, deleted.projectId);
        mutated = true;
        touchedProjectIds.add(deleted.projectId.toString());
        executedActions.push(`Deleted task "${deleted.title}".`);
        continue;
      }

      // --- DELIVERABLE OPS ---
      if (op.op === "add_deliverable") {
        const targetProj = resolveDocDetailed(
          runtimeProjects,
          op.projectId,
          op.projectTitle
        ).doc;
        if (!targetProj) {
          executedActions.push(
            `Could not find project "${op.projectTitle || op.projectId || ""}" for deliverable.`
          );
          continue;
        }

        const now = new Date();
        const side = op.side === "from_client" ? "from_client" : "my_side";
        const status = op.status ?? "Pending";

        await Deliverable.create({
          userId: params.userId,
          projectId: targetProj._id,
          title: (op.title ?? "").trim(),
          description: op.description.trim(),
          side,
          submissionDate: status === "Submitted" ? now : null,
          attachments: [],
          status,
          statusHistory: [
            {
              status,
              note: "Added via Vaulta AI",
              changedAt: now,
            },
          ],
        });

        const pid = targetProj._id.toString();
        const sideLabel = side === "from_client" ? "From Client" : "My Side";
        await logProjectActivity({
          userId: params.userId,
          projectId: targetProj._id,
          type: "deliverable_added",
          message: `Added ${sideLabel} deliverable "${op.title || op.description.slice(0, 60)}" via Vaulta AI.`,
        });

        mutated = true;
        touchedProjectIds.add(pid);
        executedActions.push(
          `Added ${sideLabel} deliverable to "${targetProj.title}".`
        );
        createdRecords.push({
          kind: "deliverable",
          title: op.title || op.description.slice(0, 40),
          subtitle: `${targetProj.title} · ${sideLabel}`,
          metric: status,
          href: `/projects/${pid}?tab=deliverables`,
        });
        continue;
      }

      if (op.op === "update_deliverable") {
        const targetDeliv = resolveDocDetailed(
          params.deliverablesDocs,
          op.deliverableId,
          op.deliverableTitle
        ).doc;
        if (!targetDeliv) {
          executedActions.push(
            `Could not find deliverable "${op.deliverableTitle || op.deliverableId || ""}".`
          );
          continue;
        }
        const doc = await Deliverable.findOne({
          _id: targetDeliv._id,
          userId: params.userId,
        });
        if (!doc) continue;

        const now = new Date();
        const changed: string[] = [];
        const statusChanged = op.status && op.status !== doc.status;
        if (op.title !== undefined) {
          doc.title = op.title.trim();
          changed.push("title");
        }
        if (op.description && op.description.trim().length >= 2) {
          doc.description = op.description.trim();
          changed.push("description");
        }
        if (op.side) {
          doc.side = op.side;
          changed.push(
            `side -> ${op.side === "from_client" ? "From Client" : "My Side"}`
          );
        }
        if (op.status) {
          if (op.status === "Submitted" && !doc.submissionDate) {
            doc.submissionDate = now;
          }
          if (statusChanged) {
            changed.push(`status -> ${op.status}`);
          }
          doc.status = op.status;
        }

        if (statusChanged || op.note) {
          doc.statusHistory.push({
            _id: new mongoose.Types.ObjectId(),
            status: doc.status,
            note: op.note?.trim() || "Updated via Vaulta AI",
            changedAt: now,
          });
        }

        if (changed.length === 0 && !op.note) continue;
        await doc.save();

        const label = doc.title.trim() || doc.description.slice(0, 50);
        if (statusChanged) {
          await logProjectActivity({
            userId: params.userId,
            projectId: doc.projectId,
            type: "deliverable_status",
            message: `Deliverable "${label}" marked "${doc.status}" via Vaulta AI.`,
          });
        }

        const pid = doc.projectId.toString();
        mutated = true;
        touchedProjectIds.add(pid);
        executedActions.push(
          `Updated deliverable "${label}" (${changed.join(", ")}).`
        );
        createdRecords.push({
          kind: "deliverable",
          title: label,
          subtitle: `Updated: ${changed.join(", ")}`,
          metric: doc.status,
          href: `/projects/${pid}?tab=deliverables`,
        });
        continue;
      }

      if (op.op === "delete_deliverable") {
        const targetDeliv = resolveDocDetailed(
          params.deliverablesDocs,
          op.deliverableId,
          op.deliverableTitle
        ).doc;
        if (!targetDeliv) {
          executedActions.push(
            `Could not find deliverable "${op.deliverableTitle || op.deliverableId || ""}" to delete.`
          );
          continue;
        }
        const deleted = await Deliverable.findOneAndDelete({
          _id: targetDeliv._id,
          userId: params.userId,
        }).lean();
        if (!deleted) continue;

        mutated = true;
        touchedProjectIds.add(deleted.projectId.toString());
        executedActions.push(
          `Deleted deliverable "${deleted.title || deleted.description.slice(0, 40)}".`
        );
        continue;
      }

      // --- PAYMENT OPS ---
      if (op.op === "record_payment") {
        const targetProj = resolveDocDetailed(
          runtimeProjects,
          op.projectId,
          op.projectTitle,
          op.clientName
            ? (p) =>
                p._clientNameLower.includes(
                  (op.clientName ?? "").trim().toLowerCase()
                )
            : undefined
        ).doc;

        if (!targetProj) {
          executedActions.push(
            `Could not find project "${op.projectTitle || op.projectId || ""}" for payment.`
          );
          continue;
        }

        const cashAmt = Math.max(0, op.amount ?? 0);
        const discAmt = Math.max(0, op.discountAmount ?? 0);
        if (cashAmt <= 0 && discAmt <= 0) {
          executedActions.push(
            `Skipped payment for "${targetProj.title}": amount and discount cannot both be 0.`
          );
          continue;
        }

        await Payment.create({
          userId: params.userId,
          projectId: targetProj._id,
          clientId: targetProj.clientId,
          amount: cashAmt,
          discountAmount: discAmt,
          type: op.type ?? "milestone",
          date: parseDateOrDefault(op.date, 0),
          method: (op.method ?? "Bank Transfer").trim() || "Bank Transfer",
          note: (op.note ?? "").trim(),
        });

        const totalsAgg = await Payment.aggregate([
          { $match: { userId: params.userId, projectId: targetProj._id } },
          {
            $group: {
              _id: "$projectId",
              totalPaid: { $sum: "$amount" },
              totalDiscount: { $sum: { $ifNull: ["$discountAmount", 0] } },
            },
          },
        ]);
        const totalPaid = (totalsAgg[0]?.totalPaid as number) ?? 0;
        const totalDiscount = (totalsAgg[0]?.totalDiscount as number) ?? 0;
        const overWarn = buildOverpaymentWarning(
          targetProj.agreedAmount,
          totalPaid,
          totalDiscount
        );
        const remaining = Math.max(
          0,
          targetProj.agreedAmount - (totalPaid + totalDiscount)
        );

        await logProjectActivity({
          userId: params.userId,
          projectId: targetProj._id,
          type: "payment_added",
          message: `Recorded ${op.type ?? "milestone"} payment of ${params.formatAmt(cashAmt)}${
            discAmt > 0 ? ` + ${params.formatAmt(discAmt)} discount` : ""
          } via ${op.method ?? "Bank Transfer"} (via Vaulta AI).`,
        });

        const pid = targetProj._id.toString();
        const cid = targetProj.clientId.toString();
        mutated = true;
        didRecordPayment = true;
        touchedProjectIds.add(pid);
        touchedClientIds.add(cid);

        executedActions.push(
          `Recorded ${params.formatAmt(cashAmt)}${
            discAmt > 0 ? ` + ${params.formatAmt(discAmt)} discount` : ""
          } on "${targetProj.title}"${
            remaining === 0 && !overWarn
              ? " — Payment Done!"
              : overWarn
                ? ` (${overWarn})`
                : ` · Remaining ${params.formatAmt(remaining)}`
          }`
        );
        createdRecords.push({
          kind: "payment",
          title: `Payment: ${targetProj.title}`,
          subtitle: `${op.method ?? "Bank Transfer"} · ${
            remaining === 0 && !overWarn
              ? "Payment Done"
              : `Due ${params.formatAmt(remaining)}`
          }`,
          metric: params.formatAmt(cashAmt),
          href: `/projects/${pid}?tab=payments`,
        });
        continue;
      }

      if (op.op === "update_payment") {
        if (!op.paymentId || !mongoose.Types.ObjectId.isValid(op.paymentId)) {
          executedActions.push("Skipped payment update: missing valid payment ID.");
          continue;
        }
        const doc = await Payment.findOne({
          _id: new mongoose.Types.ObjectId(op.paymentId),
          userId: params.userId,
        });
        if (!doc) continue;

        const changed: string[] = [];
        if (op.amount !== undefined) {
          doc.amount = Math.max(0, op.amount);
          changed.push(`amount -> ${params.formatAmt(doc.amount)}`);
        }
        if (op.discountAmount !== undefined) {
          doc.discountAmount = Math.max(0, op.discountAmount);
          changed.push(`discount -> ${params.formatAmt(doc.discountAmount)}`);
        }
        if (op.type) {
          doc.type = op.type;
          changed.push(`type -> ${op.type}`);
        }
        if (op.method) {
          doc.method = op.method.trim();
          changed.push(`method -> ${doc.method}`);
        }
        if (op.date) {
          doc.date = parseDateOrDefault(op.date, 0);
          changed.push("date");
        }
        if (op.note !== undefined) {
          doc.note = op.note.trim();
          changed.push("note");
        }

        if (changed.length === 0) continue;
        await doc.save();

        await logProjectActivity({
          userId: params.userId,
          projectId: doc.projectId,
          type: "payment_updated",
          message: `Updated payment to ${params.formatAmt(doc.amount)} (${changed.join(", ")}) via Vaulta AI.`,
        });

        const pid = doc.projectId.toString();
        mutated = true;
        touchedProjectIds.add(pid);
        touchedClientIds.add(doc.clientId.toString());
        executedActions.push(`Updated payment (${changed.join(", ")}).`);
        createdRecords.push({
          kind: "payment",
          title: `Updated Payment`,
          subtitle: changed.join(", "),
          metric: params.formatAmt(doc.amount),
          href: `/projects/${pid}?tab=payments`,
        });
        continue;
      }

      if (op.op === "delete_payment") {
        if (!op.paymentId || !mongoose.Types.ObjectId.isValid(op.paymentId)) {
          executedActions.push("Skipped payment delete: missing valid payment ID.");
          continue;
        }
        const deleted = await Payment.findOneAndDelete({
          _id: new mongoose.Types.ObjectId(op.paymentId),
          userId: params.userId,
        }).lean();
        if (!deleted) continue;

        await logProjectActivity({
          userId: params.userId,
          projectId: deleted.projectId,
          type: "payment_deleted",
          message: `Removed payment of ${params.formatAmt(deleted.amount)} (${deleted.method}) via Vaulta AI.`,
        });

        mutated = true;
        touchedProjectIds.add(deleted.projectId.toString());
        touchedClientIds.add(deleted.clientId.toString());
        executedActions.push(
          `Deleted payment of ${params.formatAmt(deleted.amount)} (${deleted.method}).`
        );
      }
    } catch (opErr) {
      console.error("Vaulta operation failed:", op.op, opErr);
      executedActions.push(
        `Action "${op.op}" failed: ${
          opErr instanceof Error ? opErr.message : "unknown error"
        }`
      );
    }
  }

  return {
    executedActions,
    createdRecords,
    mutated,
    didRecordPayment,
    touchedClientIds,
    touchedProjectIds,
  };
}
