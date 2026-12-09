import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { Resend } from "resend";
import { connectDB } from "@/lib/db";
import { formatDate } from "@/lib/utils";
import { Project } from "@/models/Project";
import { Task } from "@/models/Task";
import { User } from "@/models/User";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function timingSafeMatches(provided: string, expected: string): boolean {
  const a = Buffer.from(provided, "utf8");
  const b = Buffer.from(expected, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function extractProvidedSecret(request: NextRequest): string | null {
  const authHeader = request.headers.get("authorization");
  if (authHeader && authHeader.toLowerCase().startsWith("bearer ")) {
    return authHeader.slice(7).trim();
  }
  const explicit =
    request.headers.get("x-cron-secret") ?? request.headers.get("cron-secret");
  return explicit ? explicit.trim() : null;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

interface DueTaskGroup {
  userId: string;
  userName: string;
  userEmail: string;
  tasks: Array<{
    title: string;
    type: string;
    priority: string;
    deadline: Date;
    projectTitle: string;
  }>;
}

export async function GET(request: NextRequest) {
  const expectedSecret = process.env.CRON_SECRET?.trim();
  if (!expectedSecret) {
    return NextResponse.json(
      { error: "CRON_SECRET is not configured on the server." },
      { status: 500 }
    );
  }

  const provided = extractProvidedSecret(request);
  if (!provided || !timingSafeMatches(provided, expectedSecret)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    await connectDB();

    const now = new Date();
    const startOfToday = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      0,
      0,
      0,
      0
    );
    const endInTwoDays = new Date(startOfToday);
    endInTwoDays.setDate(endInTwoDays.getDate() + 2);
    endInTwoDays.setHours(23, 59, 59, 999);

    const dueTasks = await Task.find({
      status: { $ne: "Completed" },
      deadline: { $gte: startOfToday, $lte: endInTwoDays },
    })
      .sort({ deadline: 1 })
      .lean();

    if (dueTasks.length === 0) {
      return NextResponse.json({
        ok: true,
        checkedAt: now.toISOString(),
        tasksFound: 0,
        usersNotified: 0,
        message: "No incomplete tasks due within the next 2 days.",
      });
    }

    const userIds = Array.from(
      new Set(dueTasks.map((t) => t.userId.toString()))
    );
    const projectIds = Array.from(
      new Set(dueTasks.map((t) => t.projectId.toString()))
    );

    const [users, projects] = await Promise.all([
      User.find({ _id: { $in: userIds } }).select("name email").lean(),
      Project.find({ _id: { $in: projectIds } })
        .select("title status")
        .lean(),
    ]);

    const userMap = new Map(users.map((u) => [u._id.toString(), u]));
    const projectMap = new Map(projects.map((p) => [p._id.toString(), p]));

    const grouped = new Map<string, DueTaskGroup>();

    for (const task of dueTasks) {
      const uid = task.userId.toString();
      const pid = task.projectId.toString();
      const userDoc = userMap.get(uid);
      const projDoc = projectMap.get(pid);

      if (!userDoc?.email || !projDoc || projDoc.status === "Cancelled") {
        continue;
      }

      if (!grouped.has(uid)) {
        grouped.set(uid, {
          userId: uid,
          userName: userDoc.name,
          userEmail: userDoc.email,
          tasks: [],
        });
      }

      grouped.get(uid)!.tasks.push({
        title: task.title,
        type: task.type,
        priority: task.priority,
        deadline: task.deadline,
        projectTitle: projDoc.title,
      });
    }

    const totalEligibleTasks = Array.from(grouped.values()).reduce(
      (sum, g) => sum + g.tasks.length,
      0
    );

    if (totalEligibleTasks === 0) {
      return NextResponse.json({
        ok: true,
        checkedAt: now.toISOString(),
        tasksFound: 0,
        usersNotified: 0,
        message: "No active project tasks due within the next 2 days.",
      });
    }

    const resendApiKey = process.env.RESEND_API_KEY?.trim();
    if (!resendApiKey) {
      return NextResponse.json(
        {
          error: "RESEND_API_KEY is not configured.",
          tasksFound: totalEligibleTasks,
        },
        { status: 500 }
      );
    }

    const resend = new Resend(resendApiKey);
    const fromEmail =
      process.env.RESEND_FROM_EMAIL?.trim() ||
      "FreelanceFlow <onboarding@resend.dev>";

    const results: Array<{
      userId: string;
      email: string;
      taskCount: number;
      sent: boolean;
      error?: string;
    }> = [];

    for (const group of grouped.values()) {
      const textLines = group.tasks
        .map(
          (t) =>
            `- [${t.priority}] ${t.title} (${t.projectTitle}) — Due ${formatDate(
              t.deadline
            )}`
        )
        .join("\n");

      const htmlItems = group.tasks
        .map(
          (t) =>
            `<li style="margin-bottom:8px;"><strong>${escapeHtml(
              t.title
            )}</strong> (${escapeHtml(t.projectTitle)}) — <span style="color:#B72E0C;font-weight:600;">${escapeHtml(
              t.priority
            )}</span> · Due ${escapeHtml(formatDate(t.deadline))}</li>`
        )
        .join("");

      const sendRes = await resend.emails.send({
        from: fromEmail,
        to: group.userEmail,
        subject: `FreelanceFlow Reminder: ${group.tasks.length} task${
          group.tasks.length === 1 ? "" : "s"
        } due within 2 days`,
        text: `Hi ${group.userName},\n\nYou have ${group.tasks.length} task(s) due within the next 2 days:\n\n${textLines}\n\n— FreelanceFlow`,
        html: `<div style="font-family:sans-serif;color:#121412;max-width:600px;">
          <h2 style="margin-bottom:8px;">Upcoming Task Reminders</h2>
          <p>Hi ${escapeHtml(group.userName)}, you have <strong>${
          group.tasks.length
        }</strong> task${
          group.tasks.length === 1 ? "" : "s"
        } due within the next 2 days:</p>
          <ul style="padding-left:18px;">${htmlItems}</ul>
          <p style="font-size:12px;color:#5A5F56;margin-top:20px;">Sent by FreelanceFlow Cron Reminder</p>
        </div>`,
      });

      results.push({
        userId: group.userId,
        email: group.userEmail,
        taskCount: group.tasks.length,
        sent: !sendRes.error,
        error: sendRes.error?.message,
      });
    }

    return NextResponse.json({
      ok: true,
      checkedAt: now.toISOString(),
      tasksFound: totalEligibleTasks,
      usersNotified: results.filter((r) => r.sent).length,
      results,
    });
  } catch (err) {
    console.error("Cron reminders error:", err);
    return NextResponse.json(
      { error: "Failed to process reminder job." },
      { status: 500 }
    );
  }
}
