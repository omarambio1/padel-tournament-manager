import { Router } from "express";
import { db } from "@workspace/db";
import {
  tournamentsTable,
  categoriesTable,
} from "@workspace/db";
import { eq, inArray } from "drizzle-orm";
import {
  CreateTournamentBody,
  UpdateTournamentBody,
  ListTournamentsQueryParams,
} from "@workspace/api-zod";

const router = Router();

router.get("/", async (req, res) => {
  const parsed = ListTournamentsQueryParams.safeParse(req.query);
  const statusFilter = parsed.success && parsed.data.status ? parsed.data.status : null;

  let tournaments;
  if (statusFilter) {
    tournaments = await db.select().from(tournamentsTable).where(eq(tournamentsTable.status, statusFilter)).orderBy(tournamentsTable.createdAt);
  } else {
    tournaments = await db.select().from(tournamentsTable).orderBy(tournamentsTable.createdAt);
  }

  return res.json(
    tournaments.map((t) => ({
      ...t,
      createdAt: t.createdAt.toISOString(),
      updatedAt: t.updatedAt.toISOString(),
    }))
  );
});

router.post("/", async (req, res) => {
  const parsed = CreateTournamentBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request body", details: parsed.error.issues });
  }

  const data = parsed.data;
  const inserted = await db
    .insert(tournamentsTable)
    .values({
      name: data.name,
      venue: data.venue ?? null,
      startDate: data.startDate ?? null,
      endDate: data.endDate ?? null,
      description: data.description ?? null,
      status: data.status ?? "draft",
    })
    .returning();

  const t = inserted[0];
  return res.status(201).json({
    ...t,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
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
      return { ...cat, pairCount: pairCount[0].count, createdAt: cat.createdAt.toISOString() };
    })
  );

  return res.json({
    ...t,
    createdAt: t.createdAt.toISOString(),
    updatedAt: t.updatedAt.toISOString(),
    categories: catWithCount,
  });
});

router.put("/:id", async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

  const parsed = UpdateTournamentBody.safeParse(req.body);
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

  const updated = await db.update(tournamentsTable).set(updateData).where(eq(tournamentsTable.id, id)).returning();
  if (updated.length === 0) return res.status(404).json({ error: "Tournament not found" });

  const t = updated[0];
  return res.json({ ...t, createdAt: t.createdAt.toISOString(), updatedAt: t.updatedAt.toISOString() });
});

router.delete("/:id", async (req, res) => {
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

  await db.delete(tournamentsTable).where(eq(tournamentsTable.id, id));
  return res.status(204).send();
});

export default router;
