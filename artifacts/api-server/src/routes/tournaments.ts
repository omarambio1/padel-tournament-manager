import { Router } from "express";
import { db } from "@workspace/db";
import {
  tournamentsTable,
  categoriesTable,
} from "@workspace/db";
import { eq } from "drizzle-orm";
import { z } from "zod";

const router = Router();

router.get("/", async (req, res) => {
  const { status } = req.query;

  let tournaments;
  if (status && typeof status === "string") {
    tournaments = await db.select().from(tournamentsTable).where(eq(tournamentsTable.status, status as any)).orderBy(tournamentsTable.createdAt);
  } else {
    tournaments = await db.select().from(tournamentsTable).orderBy(tournamentsTable.createdAt);
  }

  return res.json(
    tournaments.map((t) => ({
      ...t,
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
      registrationOpenAt: t.registrationOpenAt?.toISOString() ?? null,
      registrationCloseAt: t.registrationCloseAt?.toISOString() ?? null,
    }))
  );
});

const TournamentWriteBody = z.object({
  name: z.string().min(1).max(300).optional(),
  venue: z.string().max(300).optional().nullable(),
  startDate: z.string().optional().nullable(),
  endDate: z.string().optional().nullable(),
  description: z.string().optional().nullable(),
  status: z.enum(["draft", "registration", "in_progress", "finished"]).optional(),
  slug: z.string().max(200).optional().nullable(),
  publicRegistrationEnabled: z.boolean().optional(),
  registrationOpenAt: z.string().optional().nullable(),
  registrationCloseAt: z.string().optional().nullable(),
  registrationInstructions: z.string().optional().nullable(),
  paymentConfigMode: z.enum(["default_admin_account", "custom_tournament_account"]).optional(),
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

router.post("/", async (req, res) => {
  const parsed = TournamentWriteBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request body", details: parsed.error.issues });
  }
  if (!parsed.data.name) {
    return res.status(400).json({ error: "name is required" });
  }

  const data = parsed.data;
  const [inserted] = await db
    .insert(tournamentsTable)
    .values({
      name: data.name,
      venue: data.venue ?? null,
      startDate: data.startDate ?? null,
      endDate: data.endDate ?? null,
      description: data.description ?? null,
      status: data.status ?? "draft",
      slug: data.slug ?? null,
      publicRegistrationEnabled: data.publicRegistrationEnabled ?? false,
      registrationOpenAt: data.registrationOpenAt ? new Date(data.registrationOpenAt) : null,
      registrationCloseAt: data.registrationCloseAt ? new Date(data.registrationCloseAt) : null,
      registrationInstructions: data.registrationInstructions ?? null,
      paymentConfigMode: data.paymentConfigMode ?? "custom_tournament_account",
      bankAccountEnabled: data.bankAccountEnabled ?? false,
      bankName: data.bankName ?? null,
      accountType: data.accountType ?? null,
      accountNumber: data.accountNumber ?? null,
      accountHolderName: data.accountHolderName ?? null,
      accountHolderRut: data.accountHolderRut ?? null,
      transferEmail: data.transferEmail ?? null,
      transferPhone: data.transferPhone ?? null,
      transferInstructions: data.transferInstructions ?? null,
    })
    .returning();

  return res.status(201).json({
    ...inserted,
    createdAt: inserted.createdAt.toISOString(),
    updatedAt: inserted.updatedAt.toISOString(),
    registrationOpenAt: inserted.registrationOpenAt?.toISOString() ?? null,
    registrationCloseAt: inserted.registrationCloseAt?.toISOString() ?? null,
  });
});

router.get("/:id", async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

  const tournaments = await db.select().from(tournamentsTable).where(eq(tournamentsTable.id, id)).limit(1);
  if (tournaments.length === 0) return res.status(404).json({ error: "Tournament not found" });

  const t = tournaments[0];
  const categories = await db.select().from(categoriesTable).where(eq(categoriesTable.tournamentId, id));

  const catWithCount = await Promise.all(
    categories.map(async (cat) => {
      const { pairsTable } = await import("@workspace/db");
      const { count } = await import("drizzle-orm");
      const pairCount = await db.select({ count: count() }).from(pairsTable).where(eq(pairsTable.categoryId, cat.id));
      return {
        ...cat,
        pairCount: pairCount[0].count,
        entryFee: cat.entryFee ?? null,
        createdAt: cat.createdAt.toISOString(),
        updatedAt: cat.updatedAt.toISOString(),
      };
    })
  );

  return res.json({
    ...t,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
    registrationOpenAt: t.registrationOpenAt?.toISOString() ?? null,
    registrationCloseAt: t.registrationCloseAt?.toISOString() ?? null,
    categories: catWithCount,
  });
});

router.put("/:id", async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

  const parsed = TournamentWriteBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request body", details: parsed.error.issues });
  }

  const data = parsed.data;
  const updateData: Record<string, unknown> = { updatedAt: new Date() };

  if (data.name !== undefined) updateData.name = data.name;
  if (data.venue !== undefined) updateData.venue = data.venue;
  if (data.startDate !== undefined) updateData.startDate = data.startDate;
  if (data.endDate !== undefined) updateData.endDate = data.endDate;
  if (data.description !== undefined) updateData.description = data.description;
  if (data.status !== undefined) updateData.status = data.status;
  if (data.slug !== undefined) updateData.slug = data.slug;
  if (data.publicRegistrationEnabled !== undefined) updateData.publicRegistrationEnabled = data.publicRegistrationEnabled;
  if (data.registrationOpenAt !== undefined) updateData.registrationOpenAt = data.registrationOpenAt ? new Date(data.registrationOpenAt) : null;
  if (data.registrationCloseAt !== undefined) updateData.registrationCloseAt = data.registrationCloseAt ? new Date(data.registrationCloseAt) : null;
  if (data.registrationInstructions !== undefined) updateData.registrationInstructions = data.registrationInstructions;
  if (data.paymentConfigMode !== undefined) updateData.paymentConfigMode = data.paymentConfigMode;
  if (data.bankAccountEnabled !== undefined) updateData.bankAccountEnabled = data.bankAccountEnabled;
  if (data.bankName !== undefined) updateData.bankName = data.bankName;
  if (data.accountType !== undefined) updateData.accountType = data.accountType;
  if (data.accountNumber !== undefined) updateData.accountNumber = data.accountNumber;
  if (data.accountHolderName !== undefined) updateData.accountHolderName = data.accountHolderName;
  if (data.accountHolderRut !== undefined) updateData.accountHolderRut = data.accountHolderRut;
  if (data.transferEmail !== undefined) updateData.transferEmail = data.transferEmail;
  if (data.transferPhone !== undefined) updateData.transferPhone = data.transferPhone;
  if (data.transferInstructions !== undefined) updateData.transferInstructions = data.transferInstructions;

  const updated = await db.update(tournamentsTable).set(updateData).where(eq(tournamentsTable.id, id)).returning();
  if (updated.length === 0) return res.status(404).json({ error: "Tournament not found" });

  const t = updated[0];
  return res.json({
    ...t,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
    registrationOpenAt: t.registrationOpenAt?.toISOString() ?? null,
    registrationCloseAt: t.registrationCloseAt?.toISOString() ?? null,
  });
});

router.delete("/:id", async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

  await db.delete(tournamentsTable).where(eq(tournamentsTable.id, id));
  return res.status(204).send();
});

export default router;
