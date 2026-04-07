import { Router } from "express";
import { db } from "@workspace/db";
import {
  tournamentsTable,
  categoriesTable,
  registrationRequestsTable,
  registrationPaymentProofsTable,
  adminPaymentSettingsTable,
} from "@workspace/db";
import { eq, and, sql } from "drizzle-orm";
import { z } from "zod";
import { ObjectStorageService } from "../lib/objectStorage";

interface ResolvedBankData {
  bankAccountEnabled: boolean;
  bankName: string | null;
  accountType: string | null;
  accountNumber: string | null;
  accountHolderName: string | null;
  accountHolderRut: string | null;
  transferEmail: string | null;
  transferPhone: string | null;
  transferInstructions: string | null;
  paymentConfigMode: string;
  // Set when tournament expects payment but no valid config found
  paymentConfigWarning: "no_global_config" | "global_disabled" | null;
}

// Helper: resolve effective bank account data for a tournament
async function resolveEffectiveBankData(t: typeof tournamentsTable.$inferSelect): Promise<ResolvedBankData> {
  if (t.paymentConfigMode === "default_admin_account") {
    const rows = await db.select().from(adminPaymentSettingsTable).where(eq(adminPaymentSettingsTable.id, 1)).limit(1);
    if (rows.length === 0) {
      // No global settings row at all
      return {
        bankAccountEnabled: false,
        bankName: null, accountType: null, accountNumber: null,
        accountHolderName: null, accountHolderRut: null,
        transferEmail: null, transferPhone: null, transferInstructions: null,
        paymentConfigMode: t.paymentConfigMode,
        paymentConfigWarning: "no_global_config",
      };
    }
    const g = rows[0];
    if (!g.bankAccountEnabled) {
      // Global settings exist but are disabled
      return {
        bankAccountEnabled: false,
        bankName: null, accountType: null, accountNumber: null,
        accountHolderName: null, accountHolderRut: null,
        transferEmail: null, transferPhone: null, transferInstructions: null,
        paymentConfigMode: t.paymentConfigMode,
        paymentConfigWarning: "global_disabled",
      };
    }
    return {
      bankAccountEnabled: g.bankAccountEnabled,
      bankName: g.bankName,
      accountType: g.accountType,
      accountNumber: g.accountNumber,
      accountHolderName: g.accountHolderName,
      accountHolderRut: g.accountHolderRut,
      transferEmail: g.transferEmail,
      transferPhone: g.transferPhone,
      transferInstructions: g.transferInstructions,
      paymentConfigMode: t.paymentConfigMode,
      paymentConfigWarning: null,
    };
  }
  // Use tournament's own settings
  return {
    bankAccountEnabled: t.bankAccountEnabled,
    bankName: t.bankName,
    accountType: t.accountType,
    accountNumber: t.accountNumber,
    accountHolderName: t.accountHolderName,
    accountHolderRut: t.accountHolderRut,
    transferEmail: t.transferEmail,
    transferPhone: t.transferPhone,
    transferInstructions: t.transferInstructions,
    paymentConfigMode: t.paymentConfigMode,
    paymentConfigWarning: null,
  };
}

const router = Router();
const storage = new ObjectStorageService();

// GET /api/public/tournaments — list tournaments with public registration enabled
router.get("/tournaments", async (req, res) => {
  const now = new Date();
  const tournaments = await db
    .select()
    .from(tournamentsTable)
    .where(eq(tournamentsTable.publicRegistrationEnabled, true));

  const result = await Promise.all(
    tournaments.map(async (t) => {
      const categories = await db
        .select()
        .from(categoriesTable)
        .where(
          and(
            eq(categoriesTable.tournamentId, t.id),
            eq(categoriesTable.isPublicRegistrationEnabled, true)
          )
        )
        .orderBy(categoriesTable.registrationVisibleOrder);

      // Count approved registrations per category
      const categoriesWithCount = await Promise.all(
        categories.map(async (cat) => {
          const [row] = await db
            .select({ count: sql<number>`count(*)::int` })
            .from(registrationRequestsTable)
            .where(
              and(
                eq(registrationRequestsTable.categoryId, cat.id),
                eq(registrationRequestsTable.status, "approved")
              )
            );
          const approvedCount = row?.count ?? 0;
          const spotsLeft = cat.maxPairs ? cat.maxPairs - approvedCount : null;
          return {
            ...cat,
            approvedCount,
            spotsLeft,
            entryFee: cat.entryFee ?? null,
            createdAt: cat.createdAt.toISOString(),
            updatedAt: cat.updatedAt.toISOString(),
          };
        })
      );

      const isRegistrationOpen =
        t.publicRegistrationEnabled &&
        (!t.registrationOpenAt || new Date(t.registrationOpenAt) <= now) &&
        (!t.registrationCloseAt || new Date(t.registrationCloseAt) >= now);

      const bankData = await resolveEffectiveBankData(t);

      return {
        ...t,
        ...bankData,
        createdAt: t.createdAt.toISOString(),
        updatedAt: t.updatedAt.toISOString(),
        registrationOpenAt: t.registrationOpenAt?.toISOString() ?? null,
        registrationCloseAt: t.registrationCloseAt?.toISOString() ?? null,
        isRegistrationOpen,
        categories: categoriesWithCount,
      };
    })
  );

  return res.json(result);
});

// GET /api/public/tournaments/:slug — tournament detail by slug
router.get("/tournaments/:slug", async (req, res) => {
  const { slug } = req.params;

  const tournaments = await db
    .select()
    .from(tournamentsTable)
    .where(eq(tournamentsTable.slug, slug))
    .limit(1);

  if (tournaments.length === 0) {
    return res.status(404).json({ error: "Torneo no encontrado" });
  }

  const t = tournaments[0];
  const now = new Date();

  if (!t.publicRegistrationEnabled) {
    return res.status(404).json({ error: "Torneo no disponible" });
  }

  const categories = await db
    .select()
    .from(categoriesTable)
    .where(
      and(
        eq(categoriesTable.tournamentId, t.id),
        eq(categoriesTable.isPublicRegistrationEnabled, true)
      )
    )
    .orderBy(categoriesTable.registrationVisibleOrder);

  const categoriesWithCount = await Promise.all(
    categories.map(async (cat) => {
      const [row] = await db
        .select({ count: sql<number>`count(*)::int` })
        .from(registrationRequestsTable)
        .where(
          and(
            eq(registrationRequestsTable.categoryId, cat.id),
            eq(registrationRequestsTable.status, "approved")
          )
        );
      const approvedCount = row?.count ?? 0;
      const spotsLeft = cat.maxPairs ? cat.maxPairs - approvedCount : null;
      const isFull = cat.maxPairs ? approvedCount >= cat.maxPairs : false;
      return {
        ...cat,
        approvedCount,
        spotsLeft,
        isFull,
        entryFee: cat.entryFee ?? null,
        createdAt: cat.createdAt.toISOString(),
        updatedAt: cat.updatedAt.toISOString(),
      };
    })
  );

  const isRegistrationOpen =
    t.publicRegistrationEnabled &&
    (!t.registrationOpenAt || new Date(t.registrationOpenAt) <= now) &&
    (!t.registrationCloseAt || new Date(t.registrationCloseAt) >= now);

  const bankData = await resolveEffectiveBankData(t);

  return res.json({
    ...t,
    ...bankData,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
    registrationOpenAt: t.registrationOpenAt?.toISOString() ?? null,
    registrationCloseAt: t.registrationCloseAt?.toISOString() ?? null,
    isRegistrationOpen,
    categories: categoriesWithCount,
  });
});

// POST /api/public/registration-requests — submit a registration
const PublicRegistrationBody = z.object({
  tournamentId: z.number().int().positive(),
  categoryId: z.number().int().positive(),
  pairName: z.string().max(200).optional(),
  player1Name: z.string().min(2).max(200),
  player1Phone: z.string().min(6).max(30),
  player1Email: z.string().email(),
  player2Name: z.string().min(2).max(200),
  player2Phone: z.string().min(6).max(30),
  player2Email: z.string().email(),
  notes: z.string().max(1000).optional(),
  paymentAmount: z.number().positive().optional(),
  proofFileUrl: z.string().optional(),
  proofFileName: z.string().optional(),
  proofFileType: z.string().optional(),
});

router.post("/registration-requests", async (req, res) => {
  const parsed = PublicRegistrationBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Datos inválidos", details: parsed.error.issues });
  }

  const data = parsed.data;
  const now = new Date();

  // Validate tournament exists and registration is open
  const [tournament] = await db
    .select()
    .from(tournamentsTable)
    .where(eq(tournamentsTable.id, data.tournamentId))
    .limit(1);

  if (!tournament || !tournament.publicRegistrationEnabled) {
    return res.status(400).json({ error: "El torneo no tiene inscripción pública habilitada" });
  }

  if (tournament.registrationOpenAt && new Date(tournament.registrationOpenAt) > now) {
    return res.status(400).json({ error: "La inscripción aún no ha abierto" });
  }
  if (tournament.registrationCloseAt && new Date(tournament.registrationCloseAt) < now) {
    return res.status(400).json({ error: "El período de inscripción ha cerrado" });
  }

  // Validate category
  const [category] = await db
    .select()
    .from(categoriesTable)
    .where(
      and(
        eq(categoriesTable.id, data.categoryId),
        eq(categoriesTable.tournamentId, data.tournamentId)
      )
    )
    .limit(1);

  if (!category || !category.isPublicRegistrationEnabled) {
    return res.status(400).json({ error: "Categoría no disponible para inscripción pública" });
  }

  // Check capacity
  if (category.maxPairs) {
    const [countRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(registrationRequestsTable)
      .where(
        and(
          eq(registrationRequestsTable.categoryId, data.categoryId),
          eq(registrationRequestsTable.status, "approved")
        )
      );
    const approvedCount = countRow?.count ?? 0;
    if (approvedCount >= category.maxPairs) {
      if (!category.allowWaitlist) {
        return res.status(400).json({ error: "No hay cupos disponibles en esta categoría" });
      }
    }
  }

  // Check for duplicate registration (same email in same category)
  const existing = await db
    .select()
    .from(registrationRequestsTable)
    .where(
      and(
        eq(registrationRequestsTable.categoryId, data.categoryId),
        sql`(player1_email = ${data.player1Email} OR player2_email = ${data.player1Email} OR player1_email = ${data.player2Email} OR player2_email = ${data.player2Email})`
      )
    )
    .limit(1);

  const activeStatuses = ["pending", "approved", "waitlist"];
  const activeExisting = existing.filter((r) => activeStatuses.includes(r.status));
  if (activeExisting.length > 0) {
    return res.status(400).json({ error: "Ya existe una solicitud de inscripción activa para uno de los jugadores en esta categoría" });
  }

  // Resolve effective bank settings (tournament-specific or global admin)
  const effectiveBank = await resolveEffectiveBankData(tournament);

  // Validate payment proof if bank transfer is enabled
  if (effectiveBank.bankAccountEnabled && !data.proofFileUrl) {
    return res.status(400).json({ error: "Se requiere comprobante de transferencia" });
  }

  // Determine initial status
  let initialStatus: "pending" | "waitlist" = "pending";
  if (category.maxPairs) {
    const [countRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(registrationRequestsTable)
      .where(
        and(
          eq(registrationRequestsTable.categoryId, data.categoryId),
          eq(registrationRequestsTable.status, "approved")
        )
      );
    const approvedCount = countRow?.count ?? 0;
    if (approvedCount >= category.maxPairs && category.allowWaitlist) {
      initialStatus = "waitlist";
    }
  }

  const paymentStatus = effectiveBank.bankAccountEnabled
    ? "under_review"
    : "not_required";

  // Create registration request
  const [newRequest] = await db
    .insert(registrationRequestsTable)
    .values({
      tournamentId: data.tournamentId,
      categoryId: data.categoryId,
      pairName: data.pairName ?? null,
      player1Name: data.player1Name,
      player1Phone: data.player1Phone,
      player1Email: data.player1Email,
      player2Name: data.player2Name,
      player2Phone: data.player2Phone,
      player2Email: data.player2Email,
      notes: data.notes ?? null,
      status: initialStatus,
      paymentStatus: paymentStatus as any,
      paymentAmount: data.paymentAmount ? String(data.paymentAmount) : null,
    })
    .returning();

  // Save payment proof if provided
  if (data.proofFileUrl && data.proofFileName && data.proofFileType) {
    await db.insert(registrationPaymentProofsTable).values({
      registrationRequestId: newRequest.id,
      fileUrl: data.proofFileUrl,
      fileName: data.proofFileName,
      fileType: data.proofFileType,
      reviewStatus: "pending",
    });
  }

  return res.status(201).json({
    id: newRequest.id,
    status: newRequest.status,
    paymentStatus: newRequest.paymentStatus,
    message:
      "Tu solicitud fue enviada correctamente. Tu inscripción quedará sujeta a validación del pago y aprobación del organizador.",
  });
});

// GET /api/public/storage/upload-url — get a presigned upload URL for payment proofs
router.post("/storage/upload-url", async (req, res) => {
  const { name, contentType } = req.body as { name?: string; contentType?: string };
  if (!name || !contentType) {
    return res.status(400).json({ error: "name and contentType required" });
  }

  const allowedTypes = ["application/pdf", "image/jpeg", "image/jpg", "image/png"];
  if (!allowedTypes.includes(contentType)) {
    return res.status(400).json({ error: "Tipo de archivo no permitido. Use PDF, JPG o PNG." });
  }

  try {
    const uploadURL = await storage.getObjectEntityUploadURL();
    const objectPath = storage.normalizeObjectEntityPath(uploadURL);
    return res.json({ uploadURL, objectPath });
  } catch (err) {
    req.log?.error(err, "Failed to generate upload URL");
    return res.status(500).json({ error: "No se pudo generar la URL de subida" });
  }
});

export default router;
