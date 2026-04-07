import { Router } from "express";
import { db } from "@workspace/db";
import {
  tournamentsTable,
  categoriesTable,
  registrationRequestsTable,
  registrationPaymentProofsTable,
  pairsTable,
} from "@workspace/db";
import { eq, and, desc, asc, sql, inArray } from "drizzle-orm";
import { z } from "zod";
import { ObjectStorageService } from "../lib/objectStorage";
import { requireAuth } from "../middleware/auth";

const router = Router();
const storage = new ObjectStorageService();

// All admin routes require authentication
router.use(requireAuth);

// GET /api/admin/registration-requests
router.get("/", async (req, res) => {
  const { tournamentId, categoryId, status, paymentStatus } = req.query;

  const conditions: any[] = [];
  if (tournamentId) conditions.push(eq(registrationRequestsTable.tournamentId, parseInt(tournamentId as string)));
  if (categoryId) conditions.push(eq(registrationRequestsTable.categoryId, parseInt(categoryId as string)));
  if (status) conditions.push(eq(registrationRequestsTable.status, status as any));
  if (paymentStatus) conditions.push(eq(registrationRequestsTable.paymentStatus, paymentStatus as any));

  const requests = await db
    .select({
      request: registrationRequestsTable,
      tournament: {
        id: tournamentsTable.id,
        name: tournamentsTable.name,
        slug: tournamentsTable.slug,
      },
      category: {
        id: categoriesTable.id,
        name: categoriesTable.name,
      },
    })
    .from(registrationRequestsTable)
    .leftJoin(tournamentsTable, eq(registrationRequestsTable.tournamentId, tournamentsTable.id))
    .leftJoin(categoriesTable, eq(registrationRequestsTable.categoryId, categoriesTable.id))
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(registrationRequestsTable.createdAt));

  // Fetch proofs for each request
  const result = await Promise.all(
    requests.map(async (row) => {
      const proofs = await db
        .select()
        .from(registrationPaymentProofsTable)
        .where(eq(registrationPaymentProofsTable.registrationRequestId, row.request.id));

      return {
        ...row.request,
        createdAt: row.request.createdAt.toISOString(),
        updatedAt: row.request.updatedAt.toISOString(),
        paymentVerifiedAt: row.request.paymentVerifiedAt?.toISOString() ?? null,
        tournament: row.tournament,
        category: row.category,
        proofs: proofs.map((p) => ({
          ...p,
          uploadedAt: p.uploadedAt.toISOString(),
          reviewedAt: p.reviewedAt?.toISOString() ?? null,
          proofUrl: `/api/admin/registration-requests/proof-file?url=${encodeURIComponent(p.fileUrl)}`,
        })),
      };
    })
  );

  return res.json(result);
});

// GET /api/admin/registration-requests/proof-file?url=... — serve proof file
// NOTE: must be defined before /:id to avoid being captured by the parameterized route
router.get("/proof-file", async (req, res) => {
  const { url } = req.query;
  if (!url || typeof url !== "string") {
    return res.status(400).json({ error: "url parameter required" });
  }

  try {
    const objectPath = storage.normalizeObjectEntityPath(url);
    const file = await storage.getObjectEntityFile(objectPath);
    const response = await storage.downloadObject(file);
    const headers = Object.fromEntries(response.headers.entries());
    res.set(headers);
    const buffer = await response.arrayBuffer();
    return res.send(Buffer.from(buffer));
  } catch (err) {
    return res.status(404).json({ error: "Archivo no encontrado" });
  }
});

// GET /api/admin/registration-requests/promotable-alerts
// Returns categories that have waitlist+verified registrations AND available spots
// NOTE: must be defined before /:id
router.get("/promotable-alerts", async (req, res) => {
  // Find all categories that have at least one waitlist+verified registration
  const waitlistVerified = await db
    .select({
      categoryId: registrationRequestsTable.categoryId,
      count: sql<number>`count(*)::int`,
    })
    .from(registrationRequestsTable)
    .where(
      and(
        eq(registrationRequestsTable.status, "waitlist"),
        eq(registrationRequestsTable.paymentStatus, "verified")
      )
    )
    .groupBy(registrationRequestsTable.categoryId);

  if (waitlistVerified.length === 0) return res.json([]);

  const categoryIds = waitlistVerified.map((r) => r.categoryId);

  // Count approved registrations per relevant category
  const approvedCounts = await db
    .select({
      categoryId: registrationRequestsTable.categoryId,
      count: sql<number>`count(*)::int`,
    })
    .from(registrationRequestsTable)
    .where(
      and(
        inArray(registrationRequestsTable.categoryId, categoryIds),
        eq(registrationRequestsTable.status, "approved")
      )
    )
    .groupBy(registrationRequestsTable.categoryId);

  // Fetch category + tournament info
  const categories = await db
    .select({
      id: categoriesTable.id,
      name: categoriesTable.name,
      maxPairs: categoriesTable.maxPairs,
      tournamentId: categoriesTable.tournamentId,
    })
    .from(categoriesTable)
    .where(inArray(categoriesTable.id, categoryIds));

  const tournamentIds = [...new Set(categories.map((c) => c.tournamentId))];
  const tournaments = await db
    .select({ id: tournamentsTable.id, name: tournamentsTable.name })
    .from(tournamentsTable)
    .where(inArray(tournamentsTable.id, tournamentIds));

  const approvedMap = Object.fromEntries(approvedCounts.map((r) => [r.categoryId, r.count]));
  const tournamentMap = Object.fromEntries(tournaments.map((t) => [t.id, t.name]));
  const waitlistMap = Object.fromEntries(waitlistVerified.map((r) => [r.categoryId, r.count]));

  const alerts = categories
    .map((cat) => {
      const approved = approvedMap[cat.id] ?? 0;
      const spotsLeft = cat.maxPairs != null ? Math.max(0, cat.maxPairs - approved) : null;
      const promotableCount = waitlistMap[cat.id] ?? 0;
      const hasSpots = spotsLeft === null || spotsLeft > 0;
      return { categoryId: cat.id, categoryName: cat.name, tournamentId: cat.tournamentId, tournamentName: tournamentMap[cat.tournamentId] ?? "", promotableCount, spotsLeft, hasSpots };
    })
    .filter((a) => a.hasSpots && a.promotableCount > 0);

  return res.json(alerts);
});

// GET /api/admin/registration-requests/:id — detail
router.get("/:id", async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

  const [row] = await db
    .select({
      request: registrationRequestsTable,
      tournament: tournamentsTable,
      category: categoriesTable,
    })
    .from(registrationRequestsTable)
    .leftJoin(tournamentsTable, eq(registrationRequestsTable.tournamentId, tournamentsTable.id))
    .leftJoin(categoriesTable, eq(registrationRequestsTable.categoryId, categoriesTable.id))
    .where(eq(registrationRequestsTable.id, id))
    .limit(1);

  if (!row) return res.status(404).json({ error: "Solicitud no encontrada" });

  const proofs = await db
    .select()
    .from(registrationPaymentProofsTable)
    .where(eq(registrationPaymentProofsTable.registrationRequestId, id));

  return res.json({
    ...row.request,
    createdAt: row.request.createdAt.toISOString(),
    updatedAt: row.request.updatedAt.toISOString(),
    paymentVerifiedAt: row.request.paymentVerifiedAt?.toISOString() ?? null,
    tournament: row.tournament
      ? {
          ...row.tournament,
          createdAt: row.tournament.createdAt.toISOString(),
          updatedAt: row.tournament.updatedAt.toISOString(),
          registrationOpenAt: row.tournament.registrationOpenAt?.toISOString() ?? null,
          registrationCloseAt: row.tournament.registrationCloseAt?.toISOString() ?? null,
        }
      : null,
    category: row.category
      ? {
          ...row.category,
          createdAt: row.category.createdAt.toISOString(),
          updatedAt: row.category.updatedAt.toISOString(),
        }
      : null,
    proofs: proofs.map((p) => ({
      ...p,
      uploadedAt: p.uploadedAt.toISOString(),
      reviewedAt: p.reviewedAt?.toISOString() ?? null,
      proofUrl: `/api/admin/registration-requests/proof-file?url=${encodeURIComponent(p.fileUrl)}`,
    })),
  });
});

// PATCH /api/admin/registration-requests/:id/payment/verify
router.patch("/:id/payment/verify", async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

  const session = (req as any).session;
  const userId = session?.userId;

  const [updated] = await db
    .update(registrationRequestsTable)
    .set({
      paymentStatus: "verified",
      paymentVerifiedAt: new Date(),
      paymentVerifiedBy: userId ?? null,
      updatedAt: new Date(),
    })
    .where(eq(registrationRequestsTable.id, id))
    .returning();

  if (!updated) return res.status(404).json({ error: "Solicitud no encontrada" });

  // Also update proof status
  await db
    .update(registrationPaymentProofsTable)
    .set({ reviewStatus: "accepted", reviewedAt: new Date(), reviewedBy: userId ?? null })
    .where(eq(registrationPaymentProofsTable.registrationRequestId, id));

  return res.json({ ...updated, updatedAt: updated.updatedAt.toISOString() });
});

// PATCH /api/admin/registration-requests/:id/payment/reject
router.patch("/:id/payment/reject", async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

  const { notes } = req.body as { notes?: string };
  const session = (req as any).session;
  const userId = session?.userId;

  const [updated] = await db
    .update(registrationRequestsTable)
    .set({
      paymentStatus: "rejected",
      adminNotes: notes ?? null,
      updatedAt: new Date(),
    })
    .where(eq(registrationRequestsTable.id, id))
    .returning();

  if (!updated) return res.status(404).json({ error: "Solicitud no encontrada" });

  await db
    .update(registrationPaymentProofsTable)
    .set({
      reviewStatus: "rejected",
      reviewNotes: notes ?? null,
      reviewedAt: new Date(),
      reviewedBy: userId ?? null,
    })
    .where(eq(registrationPaymentProofsTable.registrationRequestId, id));

  return res.json({ ...updated, updatedAt: updated.updatedAt.toISOString() });
});

// PATCH /api/admin/registration-requests/:id/approve
router.patch("/:id/approve", async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

  const [row] = await db
    .select({
      request: registrationRequestsTable,
      category: categoriesTable,
      tournament: tournamentsTable,
    })
    .from(registrationRequestsTable)
    .leftJoin(categoriesTable, eq(registrationRequestsTable.categoryId, categoriesTable.id))
    .leftJoin(tournamentsTable, eq(registrationRequestsTable.tournamentId, tournamentsTable.id))
    .where(eq(registrationRequestsTable.id, id))
    .limit(1);

  if (!row) return res.status(404).json({ error: "Solicitud no encontrada" });

  const { request, category, tournament } = row;

  // Validate payment unless tournament is free (no bank account enabled)
  if (tournament?.bankAccountEnabled && request.paymentStatus !== "verified") {
    return res.status(400).json({ error: "No se puede aprobar: el pago aún no ha sido verificado" });
  }

  // Check capacity
  if (category?.maxPairs) {
    const [countRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(registrationRequestsTable)
      .where(
        and(
          eq(registrationRequestsTable.categoryId, request.categoryId),
          eq(registrationRequestsTable.status, "approved")
        )
      );
    if ((countRow?.count ?? 0) >= category.maxPairs) {
      if (category.allowWaitlist) {
        return res.status(400).json({ error: "No hay cupos. Pase la solicitud a lista de espera en su lugar." });
      }
      return res.status(400).json({ error: "No hay cupos disponibles en esta categoría" });
    }
  }

  // Create pair in the pairs table
  const pairName = request.pairName || `${request.player1Name} / ${request.player2Name}`;
  const [newPair] = await db
    .insert(pairsTable)
    .values({
      categoryId: request.categoryId,
      name: pairName,
      player1Name: request.player1Name,
      player2Name: request.player2Name,
      phone: request.player1Phone,
      email: request.player1Email,
      notes: request.notes ?? null,
      registrationStatus: "confirmed",
    })
    .returning();

  // Update request status
  const [updated] = await db
    .update(registrationRequestsTable)
    .set({
      status: "approved",
      approvedPairId: newPair.id,
      updatedAt: new Date(),
    })
    .where(eq(registrationRequestsTable.id, id))
    .returning();

  return res.json({
    ...updated,
    createdAt: updated.createdAt.toISOString(),
    updatedAt: updated.updatedAt.toISOString(),
    approvedPairId: newPair.id,
  });
});

// PATCH /api/admin/registration-requests/:id/reject
router.patch("/:id/reject", async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

  const body = z.object({ adminNotes: z.string().min(1) }).safeParse(req.body);
  if (!body.success) {
    return res.status(400).json({ error: "Se requiere una nota de rechazo (adminNotes)" });
  }

  const [updated] = await db
    .update(registrationRequestsTable)
    .set({
      status: "rejected",
      adminNotes: body.data.adminNotes,
      updatedAt: new Date(),
    })
    .where(eq(registrationRequestsTable.id, id))
    .returning();

  if (!updated) return res.status(404).json({ error: "Solicitud no encontrada" });

  return res.json({ ...updated, updatedAt: updated.updatedAt.toISOString() });
});

// PATCH /api/admin/registration-requests/:id/mark-waitlist
router.patch("/:id/mark-waitlist", async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

  const [updated] = await db
    .update(registrationRequestsTable)
    .set({
      status: "waitlist",
      updatedAt: new Date(),
    })
    .where(eq(registrationRequestsTable.id, id))
    .returning();

  if (!updated) return res.status(404).json({ error: "Solicitud no encontrada" });

  return res.json({ ...updated, updatedAt: updated.updatedAt.toISOString() });
});

// PATCH /api/admin/registration-requests/:id/promote
// Promotes a waitlist registration to approved if there is capacity and payment is valid
router.patch("/:id/promote", async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

  const [row] = await db
    .select({
      request: registrationRequestsTable,
      category: categoriesTable,
      tournament: tournamentsTable,
    })
    .from(registrationRequestsTable)
    .leftJoin(categoriesTable, eq(registrationRequestsTable.categoryId, categoriesTable.id))
    .leftJoin(tournamentsTable, eq(registrationRequestsTable.tournamentId, tournamentsTable.id))
    .where(eq(registrationRequestsTable.id, id))
    .limit(1);

  if (!row) return res.status(404).json({ error: "Solicitud no encontrada" });

  const { request, category, tournament } = row;

  // Must be in waitlist to promote
  if (request.status !== "waitlist") {
    return res.status(400).json({
      error: `Solo se puede promover solicitudes en lista de espera. Estado actual: ${request.status}`,
    });
  }

  // Validate payment unless tournament is free
  if (tournament?.bankAccountEnabled && request.paymentStatus !== "verified") {
    return res.status(400).json({
      error: "No se puede promover: el pago aún no ha sido verificado. Verifica el comprobante antes de promover.",
    });
  }

  // Check available capacity — only count approved registrations (not waitlist/rejected/cancelled)
  if (category?.maxPairs) {
    const [countRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(registrationRequestsTable)
      .where(
        and(
          eq(registrationRequestsTable.categoryId, request.categoryId),
          eq(registrationRequestsTable.status, "approved")
        )
      );
    const approvedCount = countRow?.count ?? 0;
    if (approvedCount >= category.maxPairs) {
      return res.status(400).json({
        error: `No hay cupos disponibles. La categoría tiene ${approvedCount}/${category.maxPairs} inscripciones aprobadas.`,
        approvedCount,
        maxPairs: category.maxPairs,
      });
    }
  }

  // Create pair in the pairs table
  const pairName = request.pairName || `${request.player1Name} / ${request.player2Name}`;
  const [newPair] = await db
    .insert(pairsTable)
    .values({
      categoryId: request.categoryId,
      name: pairName,
      player1Name: request.player1Name,
      player2Name: request.player2Name,
      phone: request.player1Phone,
      email: request.player1Email,
      notes: request.notes ?? null,
      registrationStatus: "confirmed",
    })
    .returning();

  // Update request status to approved
  const [updated] = await db
    .update(registrationRequestsTable)
    .set({
      status: "approved",
      approvedPairId: newPair.id,
      updatedAt: new Date(),
    })
    .where(eq(registrationRequestsTable.id, id))
    .returning();

  return res.json({
    ...updated,
    createdAt: updated.createdAt.toISOString(),
    updatedAt: updated.updatedAt.toISOString(),
    approvedPairId: newPair.id,
    message: "La pareja fue promovida desde lista de espera y quedó inscrita oficialmente.",
  });
});

// GET /api/admin/registration-requests/category-stats/:categoryId
// Returns capacity stats for a category
router.get("/category-stats/:categoryId", async (req, res) => {
  const categoryId = parseInt(req.params.categoryId, 10);
  if (isNaN(categoryId)) return res.status(400).json({ error: "Invalid category ID" });

  const [category] = await db
    .select()
    .from(categoriesTable)
    .where(eq(categoriesTable.id, categoryId))
    .limit(1);

  if (!category) return res.status(404).json({ error: "Categoría no encontrada" });

  const counts = await db
    .select({
      status: registrationRequestsTable.status,
      count: sql<number>`count(*)::int`,
    })
    .from(registrationRequestsTable)
    .where(eq(registrationRequestsTable.categoryId, categoryId))
    .groupBy(registrationRequestsTable.status);

  const byStatus = Object.fromEntries(counts.map((c) => [c.status, c.count]));
  const approvedCount = byStatus["approved"] ?? 0;
  const waitlistCount = byStatus["waitlist"] ?? 0;
  const spotsLeft = category.maxPairs ? Math.max(0, category.maxPairs - approvedCount) : null;

  return res.json({
    categoryId,
    categoryName: category.name,
    maxPairs: category.maxPairs,
    approvedCount,
    waitlistCount,
    spotsLeft,
    allowWaitlist: category.allowWaitlist,
  });
});

export default router;
