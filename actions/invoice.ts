"use server";

import mongoose from "mongoose";
import { z } from "zod";
import { AiConfigError, generateValidatedAiVisionJson } from "@/lib/ai-client";
import { getCachedUserObjectId } from "@/lib/auth-helpers";
import { connectDB } from "@/lib/db";
import {
  loadProjectInvoiceBundle,
  persistInvoiceSaveScopes,
  type InvoiceStudioDataDTO,
  type SavedCustomTemplateDTO,
} from "@/lib/invoice-resolver";
import { InvoiceTemplate } from "@/models/InvoiceTemplate";
import { Project } from "@/models/Project";
import {
  convertInvoiceImageSchema,
  createCustomInvoiceTemplateSchema,
  invoiceConfigPayloadSchema,
} from "@/schemas/invoice";
import type { ActionResult } from "@/types";

export async function getInvoiceStudioDataAction(
  projectId: string
): Promise<ActionResult<InvoiceStudioDataDTO>> {
  const userId = await getCachedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  try {
    const bundle = await loadProjectInvoiceBundle(userId, projectId);
    if (!bundle) {
      return { success: false, error: "Project not found." };
    }
    return { success: true, data: bundle };
  } catch (err) {
    console.error("getInvoiceStudioDataAction error:", err);
    return { success: false, error: "Could not load invoice studio settings." };
  }
}

export async function saveInvoicePreferencesAction(
  input: unknown
): Promise<ActionResult<{ savedScopes: string[] }>> {
  const userId = await getCachedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  const parsed = invoiceConfigPayloadSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid invoice configuration.",
    };
  }

  try {
    await connectDB();
    const projectObjectId = new mongoose.Types.ObjectId(parsed.data.projectId);
    const projectDoc = await Project.findOne({ _id: projectObjectId, userId })
      .select("clientId")
      .lean();
    if (!projectDoc) {
      return { success: false, error: "Project not found." };
    }

    await persistInvoiceSaveScopes({
      userId,
      clientId: projectDoc.clientId.toString(),
      payload: parsed.data,
    });

    const savedScopes: string[] = [];
    if (parsed.data.saveScopes.saveAsDefault) savedScopes.push("Default");
    if (parsed.data.saveScopes.saveForClient) savedScopes.push("Client");
    if (parsed.data.saveScopes.saveForProject) savedScopes.push("Project");

    return { success: true, data: { savedScopes } };
  } catch (err) {
    console.error("saveInvoicePreferencesAction error:", err);
    return { success: false, error: "Failed to save invoice settings." };
  }
}

export async function createCustomInvoiceTemplateAction(
  input: unknown
): Promise<ActionResult<SavedCustomTemplateDTO>> {
  const userId = await getCachedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  const parsed = createCustomInvoiceTemplateSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid custom template.",
    };
  }

  try {
    await connectDB();
    const existingCount = await InvoiceTemplate.countDocuments({ userId });
    if (existingCount >= 20) {
      return {
        success: false,
        error: "You can save up to 20 custom templates. Delete an older one first.",
      };
    }

    const created = await InvoiceTemplate.create({
      userId,
      name: parsed.data.name,
      style: parsed.data.style,
    });

    return {
      success: true,
      data: {
        id: created._id.toString(),
        name: created.name,
        style: parsed.data.style,
      },
    };
  } catch (err) {
    console.error("createCustomInvoiceTemplateAction error:", err);
    return { success: false, error: "Could not save custom template." };
  }
}

export async function deleteCustomInvoiceTemplateAction(
  templateId: string
): Promise<ActionResult<{ id: string }>> {
  const userId = await getCachedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  if (!mongoose.Types.ObjectId.isValid(templateId)) {
    return { success: false, error: "Invalid template ID." };
  }

  try {
    await connectDB();
    const res = await InvoiceTemplate.deleteOne({
      _id: new mongoose.Types.ObjectId(templateId),
      userId,
    });
    if (res.deletedCount === 0) {
      return { success: false, error: "Custom template not found." };
    }
    return { success: true, data: { id: templateId } };
  } catch (err) {
    console.error("deleteCustomInvoiceTemplateAction error:", err);
    return { success: false, error: "Could not delete custom template." };
  }
}

const visionTemplateResultSchema = z.object({
  templateName: z.string().trim().min(2).max(60).catch("Imported Design"),
  accentColor: z
    .string()
    .trim()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .catch("#B88E3D"),
  html: z.string().min(40).max(65000),
});

export async function convertInvoiceImageToTemplateAction(
  input: unknown
): Promise<
  ActionResult<{ templateName: string; accentColor: string; html: string }>
> {
  const userId = await getCachedUserObjectId();
  if (!userId) {
    return { success: false, error: "Unauthorized. Please sign in again." };
  }

  const parsed = convertInvoiceImageSchema.safeParse(input);
  if (!parsed.success) {
    return {
      success: false,
      error: "Please upload a valid PNG, JPG, or WEBP invoice screenshot.",
    };
  }

  const cleanBase64 = parsed.data.imageBase64.replace(
    /^data:image\/[a-z+]+;base64,/i,
    ""
  );

  const systemPrompt = [
    "You convert an uploaded invoice image/screenshot into a pixel-faithful, responsive A4 HTML+Inline CSS template for FreelanceFlow.",
    "STRICT LAYOUT RULES SO TEXT NEVER CLIPS OR LEAVES EMPTY GAPS:",
    "1. Outer container MUST be `<div style=\"width:794px;box-sizing:border-box;background:#ffffff;color:#17140D;font-family:Arial,Helvetica,sans-serif;padding:38px;display:flex;flex-direction:column;gap:16px;\">...</div>`.",
    "2. Do NOT use fixed pixel `height` on variable text blocks — use natural flow or `min-height` with `word-break:break-word;overflow-wrap:anywhere;` so long names, addresses, and notes never overlap.",
    "3. Match the exact colors, header style (dark banner / ivory / clean white), accent stripes, card borders, and typography from the image.",
    "4. Replace sample data strictly with FreelanceFlow placeholders:",
    "   - Meta: {{invoiceNumber}}, {{issuedDate}}, {{dueDate}}",
    "   - From: {{fromName}}, {{fromRole}}, {{fromEmail}}, {{fromPhone}}, {{fromAddress}}, {{fromTaxId}}",
    "   - Bill To: {{toName}}, {{toCompany}}, {{toEmail}}, {{toPhone}}, {{toAddress}}, {{toTaxId}}",
    "   - Project & Totals: {{projectTitle}}, {{projectDescription}}, {{agreedAmount}}, {{paidAmount}}, {{discountAmount}}, {{outstandingAmount}}, {{statusLabel}}",
    "   - Conditional Payment History (NO extra empty wrapper outside #if): {{#if showPaymentHistory}}{{paymentHistoryTable}}{{/if}}",
    "   - Conditional Payment Method: {{#if showPaymentMethod}}{{paymentMethodHtml}}{{/if}}",
    "   - Notes: {{termsNote}}",
    '5. Output ONLY valid JSON: { "templateName": "...", "accentColor": "#HEX6", "html": "<div ...>...</div>" }',
  ].join("\n");

  try {
    const result = await generateValidatedAiVisionJson({
      systemPrompt,
      userPrompt:
        "Inspect this invoice template design and faithfully reproduce its visual hierarchy, palette, and proportions as a clean responsive A4 flow template.",
      imageBase64: cleanBase64,
      mimeType: parsed.data.mimeType,
      schema: visionTemplateResultSchema,
    });

    return { success: true, data: result };
  } catch (err) {
    if (err instanceof AiConfigError) {
      return { success: false, error: err.message };
    }
    console.error("convertInvoiceImageToTemplateAction error:", err);
    return {
      success: false,
      error:
        err instanceof Error
          ? err.message
          : "AI could not convert this image right now (free AI limit may be busy). You can also upload a clean blank design as a Letterhead Background!",
    };
  }
}
