"use server";

import mongoose from "mongoose";
import { getCachedSession } from "@/lib/auth-helpers";
import { connectDB } from "@/lib/db";
import { Client } from "@/models/Client";
import { Payment } from "@/models/Payment";
import { Project } from "@/models/Project";
import type {
  ActionResult,
  ClientOptionDTO,
  ProjectPaymentOptionDTO,
  ProjectStatus,
} from "@/types";

export interface CommandPaletteClientItem {
  id: string;
  name: string;
  company: string;
  email: string;
}

export interface CommandPaletteData {
  clients: CommandPaletteClientItem[];
  clientOptions: ClientOptionDTO[];
  paymentOptions: ProjectPaymentOptionDTO[];
}

export async function getCommandPaletteDataAction(): Promise<
  ActionResult<CommandPaletteData>
> {
  const session = await getCachedSession();
  const rawId = session?.user?.id;
  if (!rawId || !mongoose.Types.ObjectId.isValid(rawId)) {
    return { success: false, error: "Unauthorized." };
  }

  const userId = new mongoose.Types.ObjectId(rawId);

  try {
    await connectDB();

    const clientCollection = Client.collection.name;
    const paymentCollection = Payment.collection.name;

    const [clientDocs, projectAgg] = await Promise.all([
      Client.find({ userId })
        .select("name company email")
        .sort({ updatedAt: -1 })
        .limit(40)
        .lean(),
      Project.aggregate<{
        _id: mongoose.Types.ObjectId;
        title: string;
        status: ProjectStatus;
        agreedAmount: number;
        clientId: mongoose.Types.ObjectId;
        clientName: string;
        clientCompany: string;
        paidAmount: number;
        discountAmount: number;
      }>([
        { $match: { userId } },
        { $sort: { updatedAt: -1 } },
        { $limit: 40 },
        {
          $lookup: {
            from: clientCollection,
            localField: "clientId",
            foreignField: "_id",
            as: "clientDoc",
          },
        },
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
                  discount: { $sum: { $ifNull: ["$discountAmount", 0] } },
                },
              },
            ],
            as: "paySum",
          },
        },
        {
          $project: {
            title: 1,
            status: 1,
            agreedAmount: 1,
            clientId: 1,
            clientName: {
              $ifNull: [{ $arrayElemAt: ["$clientDoc.name", 0] }, "Client"],
            },
            clientCompany: {
              $ifNull: [{ $arrayElemAt: ["$clientDoc.company", 0] }, ""],
            },
            paidAmount: {
              $ifNull: [{ $arrayElemAt: ["$paySum.total", 0] }, 0],
            },
            discountAmount: {
              $ifNull: [{ $arrayElemAt: ["$paySum.discount", 0] }, 0],
            },
          },
        },
      ]),
    ]);

    const clients: CommandPaletteClientItem[] = clientDocs.map((c) => ({
      id: c._id.toString(),
      name: c.name,
      company: c.company ?? "",
      email: c.email,
    }));

    const clientOptions: ClientOptionDTO[] = clients.map((c) => ({
      id: c.id,
      name: c.name,
      company: c.company,
    }));

    const paymentOptions: ProjectPaymentOptionDTO[] = projectAgg.map((p) => {
      const pending =
        p.status === "Cancelled"
          ? 0
          : Math.max(0, p.agreedAmount - (p.paidAmount + (p.discountAmount ?? 0)));
      return {
        id: p._id.toString(),
        title: p.title,
        clientId: p.clientId.toString(),
        clientName: p.clientName,
        clientCompany: p.clientCompany,
        agreedAmount: p.agreedAmount,
        paidAmount: p.paidAmount,
        discountAmount: p.discountAmount ?? 0,
        outstandingAmount: pending,
        status: p.status,
      };
    });

    return {
      success: true,
      data: {
        clients,
        clientOptions,
        paymentOptions,
      },
    };
  } catch (err) {
    console.error("getCommandPaletteDataAction error:", err);
    return { success: false, error: "Unable to load command search." };
  }
}
