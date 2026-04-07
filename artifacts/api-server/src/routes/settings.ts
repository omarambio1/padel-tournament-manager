import { Router } from "express";
import { db } from "@workspace/db";
import { adminPaymentSettingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { requireAuth } from "../middleware/auth";

const router = Router();

const PaymentSettingsBody = z.object({
  bankAccountEnabled: z.boolean().optional(),
  bankName: z.string().max(200).optional().nullable(),
  accountType: z.string().max(100).optional().nullable(),
  accountNumber: z.string().max(100).optional().nullable(),
  accountHolderName: z.string().max(200).optional().nullable(),
  accountHolderRut: z.string().max(50).optional().nullable(),
  transferEmail: z.string().max(200).optional().nullable(),
  transferPhone: z.string().max(50).optional().nullable(),
  transferInstructions: z.string().optional().nullable(),
});

// GET /api/admin/settings/payment
router.get("/payment", requireAuth, async (req, res) => {
  const rows = await db.select().from(adminPaymentSettingsTable).where(eq(adminPaymentSettingsTable.id, 1)).limit(1);
  if (rows.length === 0) {
    // Should not happen (singleton row seeded at startup), but just in case
    return res.json({
      id: 1,
      bankAccountEnabled: false,
      bankName: null,
      accountType: null,
      accountNumber: null,
      accountHolderName: null,
      accountHolderRut: null,
      transferEmail: null,
      transferPhone: null,
      transferInstructions: null,
    });
  }
  const s = rows[0];
  return res.json({
    ...s,
    updatedAt: s.updatedAt.toISOString(),
  });
});

// PUT /api/admin/settings/payment
router.put("/payment", requireAuth, async (req, res) => {
  const parsed = PaymentSettingsBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Datos inválidos", details: parsed.error.issues });
  }

  const data = parsed.data;
  const updateData: Record<string, unknown> = { updatedAt: new Date() };

  if (data.bankAccountEnabled !== undefined) updateData.bankAccountEnabled = data.bankAccountEnabled;
  if (data.bankName !== undefined) updateData.bankName = data.bankName;
  if (data.accountType !== undefined) updateData.accountType = data.accountType;
  if (data.accountNumber !== undefined) updateData.accountNumber = data.accountNumber;
  if (data.accountHolderName !== undefined) updateData.accountHolderName = data.accountHolderName;
  if (data.accountHolderRut !== undefined) updateData.accountHolderRut = data.accountHolderRut;
  if (data.transferEmail !== undefined) updateData.transferEmail = data.transferEmail;
  if (data.transferPhone !== undefined) updateData.transferPhone = data.transferPhone;
  if (data.transferInstructions !== undefined) updateData.transferInstructions = data.transferInstructions;

  // Upsert the singleton row
  const existing = await db.select({ id: adminPaymentSettingsTable.id }).from(adminPaymentSettingsTable).where(eq(adminPaymentSettingsTable.id, 1)).limit(1);

  if (existing.length === 0) {
    await db.insert(adminPaymentSettingsTable).values({ id: 1, ...updateData as any });
  } else {
    await db.update(adminPaymentSettingsTable).set(updateData).where(eq(adminPaymentSettingsTable.id, 1));
  }

  const rows = await db.select().from(adminPaymentSettingsTable).where(eq(adminPaymentSettingsTable.id, 1)).limit(1);
  const s = rows[0];
  return res.json({
    ...s,
    updatedAt: s.updatedAt.toISOString(),
  });
});

export default router;
