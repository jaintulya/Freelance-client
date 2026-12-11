"use server";

import mongoose from "mongoose";
import { revalidatePath } from "next/cache";
import { getCachedUserObjectId } from "@/lib/auth-helpers";
import { connectDB } from "@/lib/db";
import { logProjectActivity, serializeActivity } from "@/lib/activity-logger";
import { serializeDeliverable } from "@/lib/deliverable-helpers";
import { serializePayment } from "@/lib/payment-helpers";
import { formatCurrency } from "@/lib/utils";
import { Activity } from "@/models/Activity";
import { Client } from "@/models/Client";
import { Deliverable } from "@/models/Deliverable";
import { Project } from "@/models/Project";
import { Task } from "@/models/Task";
import { Payment } from "@/models/Payment";
import { projectFormSchema, projectStatusSchema } from "@/schemas/project";
import type {
  ActionResult,
  ClientOptionDTO,
  ProjectListItemDTO,
  ProjectsPageDataDTO,
  ProjectWorkspaceDTO,
} from "@/types";

async function getAuthenticatedUserObjectId(): Promise<mongoose.Types.ObjectId | null> {
  return getCachedUserObjectId();
}

export async function listProjects(filters?: {
  search?: string;
  status?: string;
  clientId?: string;
  priority?: string;
}): Promise<ActionResult<ProjectsPageDataDTO>> {
  const userId = await getAuthenticatedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  try {
    await connectDB();

    const search = filters?.search?.trim() ?? "";
    const status = filters?.status?.trim() ?? "all";
    const clientId = filters?.clientId?.trim() ?? "all";
    const priority = filters?.priority?.trim() ?? "all";

    const query: Record<string, unknown> = { userId };
    if (status && status !== "all") {
      query.status = status;
    }
    if (priority && priority !== "all") {
      query.priority = priority;
    }
    if (
      clientId &&
      clientId !== "all" &&
      mongoose.Types.ObjectId.isValid(clientId)
    ) {
      query.clientId = new mongoose.Types.ObjectId(clientId);
    }
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "i");
      query.$or = [{ title: regex }, { description: regex }];
    }

    const [clientsDocs, allUserProjects, projects, paymentAgg] =
      await Promise.all([
        Client.find({ userId })
          .select("name company")
          .sort({ name: 1 })
          .lean(),
        Project.find({ userId }).select("status").lean(),
        Project.find(query)
          .populate("clientId", "name company")
          .sort({ deadline: 1, createdAt: -1 })
          .lean(),
        Payment.aggregate<{
          _id: mongoose.Types.ObjectId;
          paidAmount: number;
          discountAmount: number;
        }>([
          { $match: { userId } },
          {
            $group: {
              _id: "$projectId",
              paidAmount: { $sum: "$amount" },
              discountAmount: { $sum: { $ifNull: ["$discountAmount", 0] } },
            },
          },
        ]),
      ]);

    const counts = {
      total: allUserProjects.length,
      Planning: 0,
      "In Progress": 0,
      "On Hold": 0,
      Completed: 0,
      Cancelled: 0,
    };
    for (const p of allUserProjects) {
      counts[p.status] += 1;
    }

    const paidMap = new Map(
      paymentAgg.map((row) => [
        row._id.toString(),
        { paid: row.paidAmount, discount: row.discountAmount ?? 0 },
      ])
    );

    const projectItems: ProjectListItemDTO[] = projects.map((proj) => {
      const id = proj._id.toString();
      const clientObj =
        typeof proj.clientId === "object" &&
        proj.clientId !== null &&
        "name" in proj.clientId
          ? (proj.clientId as {
              _id: mongoose.Types.ObjectId;
              name: string;
              company?: string;
            })
          : null;
      const totals = paidMap.get(id) ?? { paid: 0, discount: 0 };
      const paidAmount = totals.paid;
      const outstandingAmount =
        proj.status === "Cancelled"
          ? 0
          : Math.max(0, proj.agreedAmount - (totals.paid + totals.discount));

      return {
        id,
        clientId: clientObj ? clientObj._id.toString() : String(proj.clientId),
        clientName: clientObj?.name ?? "Client",
        clientCompany: clientObj?.company ?? "",
        title: proj.title,
        description: proj.description ?? "",
        budget: proj.budget,
        agreedAmount: proj.agreedAmount,
        startDate: proj.startDate.toISOString(),
        deadline: proj.deadline.toISOString(),
        status: proj.status,
        priority: proj.priority,
        progress: proj.progress,
        paidAmount,
        outstandingAmount,
        createdAt: proj.createdAt.toISOString(),
        updatedAt: proj.updatedAt.toISOString(),
      };
    });

    const clients: ClientOptionDTO[] = clientsDocs.map((c) => ({
      id: c._id.toString(),
      name: c.name,
      company: c.company ?? "",
    }));

    return {
      success: true,
      data: { projects: projectItems, clients, counts },
    };
  } catch (err) {
    console.error("listProjects error:", err);
    return { success: false, error: "Failed to load projects." };
  }
}

export async function getProjectWorkspace(
  projectId: string
): Promise<ActionResult<ProjectWorkspaceDTO>> {
  const userId = await getAuthenticatedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  if (!mongoose.Types.ObjectId.isValid(projectId)) {
    return { success: false, error: "Invalid project identifier." };
  }

  try {
    await connectDB();
    const targetId = new mongoose.Types.ObjectId(projectId);

    const [
      project,
      clientsDocs,
      tasksDocs,
      deliverablesDocs,
      paymentDocs,
      activityDocs,
    ] = await Promise.all([
      Project.findOne({ _id: targetId, userId })
        .populate("clientId", "name company email phone")
        .lean(),
      Client.find({ userId })
        .select("name company")
        .sort({ name: 1 })
        .lean(),
      Task.find({ userId, projectId: targetId })
        .sort({ order: 1, createdAt: 1 })
        .lean(),
      Deliverable.find({ userId, projectId: targetId })
        .sort({ createdAt: -1 })
        .lean(),
      Payment.find({ userId, projectId: targetId })
        .sort({ date: -1, createdAt: -1 })
        .lean(),
      Activity.find({ userId, projectId: targetId })
        .sort({ createdAt: -1 })
        .lean(),
    ]);

    if (!project) {
      return { success: false, error: "Project not found." };
    }

    const clientObj =
      typeof project.clientId === "object" &&
      project.clientId !== null &&
      "name" in project.clientId
        ? (project.clientId as {
            _id: mongoose.Types.ObjectId;
            name: string;
            company?: string;
            email?: string;
            phone?: string;
          })
        : null;

    const paidAmount = paymentDocs.reduce((sum, p) => sum + p.amount, 0);
    const discountAmount = paymentDocs.reduce(
      (sum, p) => sum + (p.discountAmount ?? 0),
      0
    );
    const paymentsCount = paymentDocs.length;
    const outstandingAmount =
      project.status === "Cancelled"
        ? 0
        : Math.max(0, project.agreedAmount - (paidAmount + discountAmount));
    const fallbackClient = {
      name: clientObj?.name ?? "Client",
      company: clientObj?.company ?? "",
    };

    return {
      success: true,
      data: {
        project: {
          id: project._id.toString(),
          clientId: clientObj
            ? clientObj._id.toString()
            : String(project.clientId),
          clientName: clientObj?.name ?? "Client",
          clientCompany: clientObj?.company ?? "",
          clientEmail: clientObj?.email ?? "",
          clientPhone: clientObj?.phone ?? "",
          title: project.title,
          description: project.description ?? "",
          budget: project.budget,
          agreedAmount: project.agreedAmount,
          startDate: project.startDate.toISOString(),
          deadline: project.deadline.toISOString(),
          status: project.status,
          priority: project.priority,
          progress: project.progress,
          paidAmount,
          outstandingAmount,
          createdAt: project.createdAt.toISOString(),
          updatedAt: project.updatedAt.toISOString(),
        },
        clients: clientsDocs.map((c) => ({
          id: c._id.toString(),
          name: c.name,
          company: c.company ?? "",
        })),
        tasks: tasksDocs.map((t) => ({
          id: t._id.toString(),
          projectId: t.projectId.toString(),
          title: t.title,
          description: t.description ?? "",
          type: t.type,
          deadline: t.deadline.toISOString(),
          priority: t.priority,
          status: t.status,
          completedAt: t.completedAt ? t.completedAt.toISOString() : null,
          order: t.order,
          createdAt: t.createdAt.toISOString(),
          updatedAt: t.updatedAt.toISOString(),
        })),
        deliverables: deliverablesDocs.map((d) => serializeDeliverable(d)),
        payments: paymentDocs.map((p) =>
          serializePayment(p, project.title, fallbackClient)
        ),
        activities: activityDocs.map((a) => serializeActivity(a)),
        paymentsCount,
      },
    };
  } catch (err) {
    console.error("getProjectWorkspace error:", err);
    return { success: false, error: "Failed to load project workspace." };
  }
}

export async function createProjectAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  const userId = await getAuthenticatedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  const parsed = projectFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid project fields.",
    };
  }

  try {
    await connectDB();
    const clientObjectId = new mongoose.Types.ObjectId(parsed.data.clientId);

    const ownedClient = await Client.findOne({
      _id: clientObjectId,
      userId,
    })
      .select("_id")
      .lean();
    if (!ownedClient) {
      return { success: false, error: "Selected client was not found." };
    }

    const created = await Project.create({
      userId,
      clientId: clientObjectId,
      title: parsed.data.title,
      description: parsed.data.description,
      budget: parsed.data.budget,
      agreedAmount: parsed.data.agreedAmount,
      startDate: new Date(parsed.data.startDate),
      deadline: new Date(parsed.data.deadline),
      status: parsed.data.status,
      priority: parsed.data.priority,
      progress: parsed.data.status === "Completed" ? 100 : 0,
    });

    await logProjectActivity({
      userId,
      projectId: created._id,
      type: "project_created",
      message: `Created project "${parsed.data.title}" (${parsed.data.status}) with agreed fee ${formatCurrency(parsed.data.agreedAmount)}.`,
    });

    revalidatePath("/projects");
    revalidatePath("/clients");
    revalidatePath(`/clients/${parsed.data.clientId}`);
    revalidatePath("/payments");
    revalidatePath("/reports");
    revalidatePath("/dashboard");

    return { success: true, data: { id: created._id.toString() } };
  } catch (err) {
    console.error("createProjectAction error:", err);
    return { success: false, error: "Could not create project." };
  }
}

export async function updateProjectAction(
  projectId: string,
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  const userId = await getAuthenticatedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  if (!mongoose.Types.ObjectId.isValid(projectId)) {
    return { success: false, error: "Invalid project identifier." };
  }

  const parsed = projectFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid project fields.",
    };
  }

  try {
    await connectDB();
    const targetId = new mongoose.Types.ObjectId(projectId);
    const nextClientId = new mongoose.Types.ObjectId(parsed.data.clientId);

    const [existingProject, ownedClient] = await Promise.all([
      Project.findOne({ _id: targetId, userId }).lean(),
      Client.findOne({ _id: nextClientId, userId }).select("_id").lean(),
    ]);

    if (!existingProject) {
      return { success: false, error: "Project not found." };
    }
    if (!ownedClient) {
      return { success: false, error: "Selected client was not found." };
    }

    const previousClientId = existingProject.clientId.toString();

    await Project.updateOne(
      { _id: targetId, userId },
      {
        clientId: nextClientId,
        title: parsed.data.title,
        description: parsed.data.description,
        budget: parsed.data.budget,
        agreedAmount: parsed.data.agreedAmount,
        startDate: new Date(parsed.data.startDate),
        deadline: new Date(parsed.data.deadline),
        status: parsed.data.status,
        priority: parsed.data.priority,
      },
      { runValidators: true }
    );

    if (previousClientId !== parsed.data.clientId) {
      await Payment.updateMany(
        { userId, projectId: targetId },
        { clientId: nextClientId }
      );
      revalidatePath(`/clients/${previousClientId}`);
    }

    if (existingProject.status !== parsed.data.status) {
      await logProjectActivity({
        userId,
        projectId: targetId,
        type: "status_change",
        message: `Project status changed from "${existingProject.status}" to "${parsed.data.status}".`,
      });
    }

    revalidatePath("/projects");
    revalidatePath(`/projects/${projectId}`);
    revalidatePath("/clients");
    revalidatePath(`/clients/${parsed.data.clientId}`);
    revalidatePath("/payments");
    revalidatePath("/reports");
    revalidatePath("/dashboard");

    return { success: true, data: { id: projectId } };
  } catch (err) {
    console.error("updateProjectAction error:", err);
    return { success: false, error: "Could not update project." };
  }
}

export async function updateProjectStatusAction(
  projectId: string,
  status: unknown
): Promise<ActionResult<{ id: string }>> {
  const userId = await getAuthenticatedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  if (!mongoose.Types.ObjectId.isValid(projectId)) {
    return { success: false, error: "Invalid project identifier." };
  }

  const parsedStatus = projectStatusSchema.safeParse(status);
  if (!parsedStatus.success) {
    return { success: false, error: "Invalid project status." };
  }

  try {
    await connectDB();
    const targetId = new mongoose.Types.ObjectId(projectId);
    const previous = await Project.findOneAndUpdate(
      { _id: targetId, userId },
      { status: parsedStatus.data },
      { new: false }
    ).lean();

    if (!previous) {
      return { success: false, error: "Project not found." };
    }

    if (previous.status !== parsedStatus.data) {
      await logProjectActivity({
        userId,
        projectId: targetId,
        type: "status_change",
        message: `Project status changed from "${previous.status}" to "${parsedStatus.data}".`,
      });
    }

    revalidatePath("/projects");
    revalidatePath(`/projects/${projectId}`);
    revalidatePath("/clients");
    revalidatePath(`/clients/${previous.clientId.toString()}`);
    revalidatePath("/payments");
    revalidatePath("/reports");
    revalidatePath("/dashboard");

    return { success: true, data: { id: projectId } };
  } catch (err) {
    console.error("updateProjectStatusAction error:", err);
    return { success: false, error: "Could not update project status." };
  }
}

export async function deleteProjectAction(
  projectId: string
): Promise<ActionResult<{ deletedPayments: number }>> {
  const userId = await getAuthenticatedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  if (!mongoose.Types.ObjectId.isValid(projectId)) {
    return { success: false, error: "Invalid project identifier." };
  }

  try {
    await connectDB();
    const targetId = new mongoose.Types.ObjectId(projectId);

    const existing = await Project.findOne({ _id: targetId, userId }).lean();
    if (!existing) {
      return { success: false, error: "Project not found." };
    }

    const [paymentDeleteRes] = await Promise.all([
      Payment.deleteMany({ userId, projectId: targetId }),
      Task.deleteMany({ userId, projectId: targetId }),
      Deliverable.deleteMany({ userId, projectId: targetId }),
      Activity.deleteMany({ userId, projectId: targetId }),
    ]);
    await Project.deleteOne({ _id: targetId, userId });

    revalidatePath("/projects");
    revalidatePath("/clients");
    revalidatePath(`/clients/${existing.clientId.toString()}`);
    revalidatePath("/payments");
    revalidatePath("/reports");
    revalidatePath("/dashboard");

    return {
      success: true,
      data: { deletedPayments: paymentDeleteRes.deletedCount ?? 0 },
    };
  } catch (err) {
    console.error("deleteProjectAction error:", err);
    return { success: false, error: "Could not delete project." };
  }
}
