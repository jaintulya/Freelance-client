"use server";

import mongoose from "mongoose";
import { revalidatePath } from "next/cache";
import { getCachedUserObjectId } from "@/lib/auth-helpers";
import { connectDB } from "@/lib/db";
import { Activity } from "@/models/Activity";
import { Client } from "@/models/Client";
import { Deliverable } from "@/models/Deliverable";
import { Project } from "@/models/Project";
import { Task } from "@/models/Task";
import { Payment } from "@/models/Payment";
import { clientFormSchema } from "@/schemas/client";
import type {
  ActionResult,
  ClientListItemDTO,
  ClientProfileDTO,
  ClientRecentProjectDTO,
  ProjectStatus,
} from "@/types";

async function getAuthenticatedUserObjectId(): Promise<mongoose.Types.ObjectId | null> {
  return getCachedUserObjectId();
}

export async function listClients(filters?: {
  search?: string;
  balance?: string;
}): Promise<ActionResult<ClientListItemDTO[]>> {
  const userId = await getAuthenticatedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  try {
    await connectDB();

    const search = filters?.search?.trim() ?? "";
    const balance = filters?.balance?.trim() ?? "all";

    const query: Record<string, unknown> = { userId };
    if (search) {
      const escaped = search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const regex = new RegExp(escaped, "i");
      query.$or = [
        { name: regex },
        { email: regex },
        { company: regex },
        { phone: regex },
        { notes: regex },
      ];
    }

    const paymentCollection = Payment.collection.name;
    const [clients, projectAgg, paymentAgg] = await Promise.all([
      Client.find(query).sort({ createdAt: -1 }).lean(),
      Project.aggregate([
        { $match: { userId } },
        {
          $lookup: {
            from: paymentCollection,
            let: { pid: "$_id", uid: "$userId" },
            pipeline: [
              {
                $match: {
                  $expr: {
                    $and: [
                      { $eq: ["$projectId", "$$pid"] },
                      { $eq: ["$userId", "$$uid"] },
                    ],
                  },
                },
              },
              {
                $group: {
                  _id: null,
                  total: { $sum: "$amount" },
                  discount: {
                    $sum: { $ifNull: ["$discountAmount", 0] },
                  },
                },
              },
            ],
            as: "paySum",
          },
        },
        {
          $addFields: {
            projectPaid: {
              $ifNull: [{ $arrayElemAt: ["$paySum.total", 0] }, 0],
            },
            projectSettled: {
              $add: [
                { $ifNull: [{ $arrayElemAt: ["$paySum.total", 0] }, 0] },
                { $ifNull: [{ $arrayElemAt: ["$paySum.discount", 0] }, 0] },
              ],
            },
          },
        },
        {
          $sort: { deadline: 1, createdAt: -1 },
        },
        {
          $group: {
            _id: "$clientId",
            projectCount: { $sum: 1 },
            activeProjectCount: {
              $sum: {
                $cond: [
                  {
                    $in: [
                      "$status",
                      ["Planning", "In Progress", "On Hold"],
                    ],
                  },
                  1,
                  0,
                ],
              },
            },
            billedTotal: {
              $sum: {
                $cond: [
                  { $ne: ["$status", "Cancelled"] },
                  "$agreedAmount",
                  0,
                ],
              },
            },
            outstandingTotal: {
              $sum: {
                $cond: [
                  { $eq: ["$status", "Cancelled"] },
                  0,
                  {
                    $max: [
                      0,
                      { $subtract: ["$agreedAmount", "$projectSettled"] },
                    ],
                  },
                ],
              },
            },
            recentProjects: {
              $push: {
                id: { $toString: "$_id" },
                title: "$title",
                status: "$status",
                agreedAmount: "$agreedAmount",
                paidAmount: "$projectPaid",
                settledAmount: "$projectSettled",
                deadline: "$deadline",
              },
            },
          },
        },
      ]),
      Payment.aggregate([
        { $match: { userId } },
        {
          $group: {
            _id: "$clientId",
            paidTotal: { $sum: "$amount" },
          },
        },
      ]),
    ]);

    const projectMap = new Map(
      projectAgg.map((row) => [row._id.toString(), row])
    );
    const paymentMap = new Map(
      paymentAgg.map((row) => [row._id.toString(), row.paidTotal as number])
    );

    let items: ClientListItemDTO[] = clients.map((client) => {
      const id = client._id.toString();
      const pStats = projectMap.get(id);
      const billedTotal = pStats?.billedTotal ?? 0;
      const paidTotal = paymentMap.get(id) ?? 0;
      const outstandingTotal = pStats?.outstandingTotal ?? 0;
      const rawProjects = Array.isArray(pStats?.recentProjects)
        ? (pStats.recentProjects as Array<{
            id: string;
            title: string;
            status: ProjectStatus;
            agreedAmount: number;
            paidAmount: number;
            settledAmount?: number;
            deadline: Date | string;
          }>)
        : [];
      const recentProjects: ClientRecentProjectDTO[] = rawProjects
        .slice(0, 4)
        .map((proj) => ({
          id: proj.id,
          title: proj.title,
          status: proj.status,
          agreedAmount: proj.agreedAmount,
          paidAmount: proj.paidAmount,
          outstandingAmount:
            proj.status === "Cancelled"
              ? 0
              : Math.max(
                  0,
                  proj.agreedAmount - (proj.settledAmount ?? proj.paidAmount)
                ),
          deadline: new Date(proj.deadline).toISOString(),
        }));

      return {
        id,
        name: client.name,
        email: client.email,
        phone: client.phone ?? "",
        company: client.company ?? "",
        notes: client.notes ?? "",
        createdAt: client.createdAt.toISOString(),
        updatedAt: client.updatedAt.toISOString(),
        projectCount: pStats?.projectCount ?? 0,
        activeProjectCount: pStats?.activeProjectCount ?? 0,
        billedTotal,
        paidTotal,
        outstandingTotal,
        recentProjects,
      };
    });

    if (balance === "outstanding") {
      items = items.filter((item) => item.outstandingTotal > 0);
    } else if (balance === "settled") {
      items = items.filter((item) => item.outstandingTotal === 0);
    }

    return { success: true, data: items };
  } catch (err) {
    console.error("listClients error:", err);
    return { success: false, error: "Failed to load clients." };
  }
}

export async function getClientProfile(
  clientId: string
): Promise<ActionResult<ClientProfileDTO>> {
  const userId = await getAuthenticatedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  if (!mongoose.Types.ObjectId.isValid(clientId)) {
    return { success: false, error: "Invalid client identifier." };
  }

  try {
    await connectDB();

    const client = await Client.findOne({
      _id: new mongoose.Types.ObjectId(clientId),
      userId,
    }).lean();

    if (!client) {
      return { success: false, error: "Client not found." };
    }

    const clientObjectId = client._id;

    const [projects, payments] = await Promise.all([
      Project.find({ userId, clientId: clientObjectId })
        .sort({ deadline: 1, createdAt: -1 })
        .lean(),
      Payment.find({ userId, clientId: clientObjectId })
        .populate("projectId", "title")
        .sort({ date: -1, createdAt: -1 })
        .lean(),
    ]);

    const paidByProject = new Map<string, number>();
    const settledByProject = new Map<string, number>();
    for (const p of payments) {
      const pid =
        typeof p.projectId === "object" &&
        p.projectId !== null &&
        "_id" in p.projectId
          ? String(p.projectId._id)
          : String(p.projectId);
      paidByProject.set(pid, (paidByProject.get(pid) ?? 0) + p.amount);
      settledByProject.set(
        pid,
        (settledByProject.get(pid) ?? 0) +
          p.amount +
          (p.discountAmount ?? 0)
      );
    }

    const projectSummaries = projects.map((proj) => {
      const pid = proj._id.toString();
      const paidAmount = paidByProject.get(pid) ?? 0;
      const settledAmount = settledByProject.get(pid) ?? 0;
      const outstandingAmount =
        proj.status === "Cancelled"
          ? 0
          : Math.max(0, proj.agreedAmount - settledAmount);

      return {
        id: pid,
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
      };
    });

    const billedTotal = projects
      .filter((p) => p.status !== "Cancelled")
      .reduce((sum, p) => sum + p.agreedAmount, 0);
    const paidTotal = payments.reduce((sum, p) => sum + p.amount, 0);
    const outstandingTotal = projectSummaries.reduce(
      (sum, p) => sum + p.outstandingAmount,
      0
    );

    const paymentSummaries = payments.map((p) => {
      const projObj =
        typeof p.projectId === "object" &&
        p.projectId !== null &&
        "title" in p.projectId
          ? (p.projectId as { _id: mongoose.Types.ObjectId; title: string })
          : null;
      return {
        id: p._id.toString(),
        projectId: projObj ? projObj._id.toString() : String(p.projectId),
        projectTitle: projObj?.title ?? "Project",
        amount: p.amount,
        discountAmount: p.discountAmount ?? 0,
        type: p.type,
        date: p.date.toISOString(),
        method: p.method,
        note: p.note ?? "",
      };
    });

    return {
      success: true,
      data: {
        client: {
          id: client._id.toString(),
          name: client.name,
          email: client.email,
          phone: client.phone ?? "",
          company: client.company ?? "",
          notes: client.notes ?? "",
          createdAt: client.createdAt.toISOString(),
          updatedAt: client.updatedAt.toISOString(),
          projectCount: projectSummaries.length,
          activeProjectCount: projectSummaries.filter((p) =>
            ["Planning", "In Progress", "On Hold"].includes(p.status)
          ).length,
          billedTotal,
          paidTotal,
          outstandingTotal,
        },
        projects: projectSummaries,
        payments: paymentSummaries,
      },
    };
  } catch (err) {
    console.error("getClientProfile error:", err);
    return { success: false, error: "Failed to load client profile." };
  }
}

export async function createClientAction(
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  const userId = await getAuthenticatedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  const parsed = clientFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid client fields.",
    };
  }

  try {
    await connectDB();
    const email = parsed.data.email.trim().toLowerCase();

    if (email !== "") {
      const duplicate = await Client.findOne({ userId, email })
        .select("_id name")
        .lean();
      if (duplicate) {
        return {
          success: false,
          error: `A client with email "${email}" already exists (${duplicate.name}).`,
        };
      }
    }

    const created = await Client.create({
      userId,
      name: parsed.data.name,
      email,
      phone: parsed.data.phone,
      company: parsed.data.company,
      notes: parsed.data.notes,
    });

    revalidatePath("/clients");
    revalidatePath("/projects");
    revalidatePath("/payments");
    revalidatePath("/reports");
    revalidatePath("/dashboard");

    return { success: true, data: { id: created._id.toString() } };
  } catch (err) {
    console.error("createClientAction error:", err);
    return { success: false, error: "Could not create client." };
  }
}

export async function updateClientAction(
  clientId: string,
  input: unknown
): Promise<ActionResult<{ id: string }>> {
  const userId = await getAuthenticatedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  if (!mongoose.Types.ObjectId.isValid(clientId)) {
    return { success: false, error: "Invalid client identifier." };
  }

  const parsed = clientFormSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid client fields.",
    };
  }

  try {
    await connectDB();
    const targetId = new mongoose.Types.ObjectId(clientId);
    const email = parsed.data.email.trim().toLowerCase();

    if (email !== "") {
      const duplicate = await Client.findOne({
        userId,
        email,
        _id: { $ne: targetId },
      })
        .select("_id name")
        .lean();
      if (duplicate) {
        return {
          success: false,
          error: `Another client already uses "${email}" (${duplicate.name}).`,
        };
      }
    }

    const updated = await Client.findOneAndUpdate(
      { _id: targetId, userId },
      {
        name: parsed.data.name,
        email,
        phone: parsed.data.phone,
        company: parsed.data.company,
        notes: parsed.data.notes,
      },
      { new: true, runValidators: true }
    ).lean();

    if (!updated) {
      return { success: false, error: "Client not found." };
    }

    revalidatePath("/clients");
    revalidatePath(`/clients/${clientId}`);
    revalidatePath("/projects");
    revalidatePath("/payments");
    revalidatePath("/reports");
    revalidatePath("/dashboard");

    return { success: true, data: { id: updated._id.toString() } };
  } catch (err) {
    console.error("updateClientAction error:", err);
    return { success: false, error: "Could not update client." };
  }
}

export async function deleteClientAction(
  clientId: string,
  options?: { cascade?: boolean }
): Promise<ActionResult<{ deletedProjects: number }>> {
  const userId = await getAuthenticatedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  if (!mongoose.Types.ObjectId.isValid(clientId)) {
    return { success: false, error: "Invalid client identifier." };
  }

  try {
    await connectDB();
    const targetId = new mongoose.Types.ObjectId(clientId);

    const existing = await Client.findOne({ _id: targetId, userId }).lean();
    if (!existing) {
      return { success: false, error: "Client not found." };
    }

    const linkedProjects = await Project.find({
      userId,
      clientId: targetId,
    })
      .select("_id")
      .lean();

    if (linkedProjects.length > 0 && !options?.cascade) {
      return {
        success: false,
        error: `${existing.name} has ${linkedProjects.length} linked project(s). Confirm cascade deletion to remove them too.`,
      };
    }

    if (linkedProjects.length > 0) {
      const projectIds = linkedProjects.map((p) => p._id);
      await Promise.all([
        Task.deleteMany({ userId, projectId: { $in: projectIds } }),
        Deliverable.deleteMany({ userId, projectId: { $in: projectIds } }),
        Activity.deleteMany({ userId, projectId: { $in: projectIds } }),
        Payment.deleteMany({ userId, clientId: targetId }),
        Project.deleteMany({ userId, clientId: targetId }),
      ]);
    } else {
      await Payment.deleteMany({ userId, clientId: targetId });
    }

    await Client.deleteOne({ _id: targetId, userId });

    revalidatePath("/clients");
    revalidatePath("/projects");
    revalidatePath("/payments");
    revalidatePath("/reports");
    revalidatePath("/dashboard");

    return {
      success: true,
      data: { deletedProjects: linkedProjects.length },
    };
  } catch (err) {
    console.error("deleteClientAction error:", err);
    return { success: false, error: "Could not delete client." };
  }
}
