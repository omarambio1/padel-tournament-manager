import { Router } from "express";
import { db } from "@workspace/db";
import { categoriesTable, pairsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { count } from "drizzle-orm";
import { z } from "zod";

const CategoryWriteBody = z.object({
  name: z.string().min(1).max(200).optional(),
  type: z.enum(["open","primera","segunda","tercera","cuarta","quinta","sexta","damas_a","damas_b","damas_c","mixto_a","mixto_b","mixto_c","custom"]).optional(),
  isEnabled: z.boolean().optional(),
  groupFormat: z.enum(["round_robin","short_cross"]).optional(),
  pairsPerGroup: z.number().int().optional(),
  qualifiersPerGroup: z.number().int().optional(),
  pointsWin: z.number().int().optional(),
  pointsLoss: z.number().int().optional(),
  pointsWalkover: z.number().int().optional(),
  hasBracket: z.boolean().optional(),
  allowManualFixture: z.boolean().optional(),
  status: z.enum(["pending","active","cancelled","finished"]).optional(),
  // Public registration
  isPublicRegistrationEnabled: z.boolean().optional(),
  maxPairs: z.number().int().positive().optional().nullable(),
  allowWaitlist: z.boolean().optional(),
  entryFee: z.number().nonnegative().optional().nullable(),
  registrationVisibleOrder: z.number().int().optional(),
});

const router = Router({ mergeParams: true });

router.get("/", async (req, res) => {
  const tournamentId = parseInt(req.params.tournamentId, 10);
  if (isNaN(tournamentId)) return res.status(400).json({ error: "Invalid tournament ID" });

  const includeDisabled = req.query.includeDisabled === "true";

  let cats;
  if (includeDisabled) {
    cats = await db.select().from(categoriesTable).where(eq(categoriesTable.tournamentId, tournamentId));
  } else {
    cats = await db.select().from(categoriesTable).where(and(eq(categoriesTable.tournamentId, tournamentId), eq(categoriesTable.isEnabled, true)));
  }

  const catsWithCount = await Promise.all(
    cats.map(async (cat) => {
      const pairCount = await db.select({ count: count() }).from(pairsTable).where(eq(pairsTable.categoryId, cat.id));
      return { ...cat, pairCount: pairCount[0].count, createdAt: cat.createdAt.toISOString() };
    })
  );

  return res.json(catsWithCount);
});

router.post("/", async (req, res) => {
  const tournamentId = parseInt(req.params.tournamentId, 10);
  if (isNaN(tournamentId)) return res.status(400).json({ error: "Invalid tournament ID" });

  const parsed = CategoryWriteBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request body", details: parsed.error.issues });
  }
  if (!parsed.data.name) return res.status(400).json({ error: "name is required" });

  const data = parsed.data;
  const [cat] = await db
    .insert(categoriesTable)
    .values({
      tournamentId,
      name: data.name,
      type: data.type ?? "custom",
      isEnabled: data.isEnabled ?? true,
      groupFormat: data.groupFormat ?? "round_robin",
      pairsPerGroup: data.pairsPerGroup ?? 4,
      qualifiersPerGroup: data.qualifiersPerGroup ?? 2,
      pointsWin: data.pointsWin ?? 2,
      pointsLoss: data.pointsLoss ?? 1,
      pointsWalkover: data.pointsWalkover ?? 0,
      hasBracket: data.hasBracket ?? true,
      allowManualFixture: data.allowManualFixture ?? false,
      status: "pending",
      isPublicRegistrationEnabled: data.isPublicRegistrationEnabled ?? false,
      maxPairs: data.maxPairs ?? null,
      allowWaitlist: data.allowWaitlist ?? false,
      entryFee: data.entryFee != null ? String(data.entryFee) : null,
      registrationVisibleOrder: data.registrationVisibleOrder ?? 0,
    })
    .returning();

  return res.status(201).json({ ...cat, pairCount: 0, entryFee: cat.entryFee ?? null, createdAt: cat.createdAt.toISOString(), updatedAt: cat.updatedAt.toISOString() });
});

router.get("/:id", async (req, res) => {
  const tournamentId = parseInt(req.params.tournamentId, 10);
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

  const cats = await db
    .select()
    .from(categoriesTable)
    .where(and(eq(categoriesTable.id, id), eq(categoriesTable.tournamentId, tournamentId)))
    .limit(1);

  if (cats.length === 0) return res.status(404).json({ error: "Category not found" });

  const cat = cats[0];
  const pairs = await db.select().from(pairsTable).where(eq(pairsTable.categoryId, id));

  const { groupsTable, groupPairsTable, matchesTable, standingsTable } = await import("@workspace/db");

  const groups = await db.select().from(groupsTable).where(eq(groupsTable.categoryId, id));

  const groupsWithData = await Promise.all(
    groups.map(async (group) => {
      const groupPairs = await db
        .select({ pairId: groupPairsTable.pairId })
        .from(groupPairsTable)
        .where(eq(groupPairsTable.groupId, group.id));

      const pairIdsInGroup = groupPairs.map((gp) => gp.pairId);
      const groupPairObjects = pairs.filter((p) => pairIdsInGroup.includes(p.id));

      const matches = await db.select().from(matchesTable).where(eq(matchesTable.groupId, group.id));

      const standings = await db.select().from(standingsTable).where(eq(standingsTable.groupId, group.id));

      return {
        ...group,
        pairs: groupPairObjects.map((p) => ({ ...p, createdAt: p.createdAt.toISOString() })),
        matches: matches.map((m) => ({ ...m, sets: m.sets || [], createdAt: m.createdAt.toISOString() })),
        standings,
      };
    })
  );

  return res.json({
    ...cat,
    pairCount: pairs.length,
    createdAt: cat.createdAt.toISOString(),
    pairs: pairs.map((p) => ({ ...p, createdAt: p.createdAt.toISOString() })),
    groups: groupsWithData,
  });
});

router.put("/:id", async (req, res) => {
  const tournamentId = parseInt(req.params.tournamentId, 10);
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

  const parsed = CategoryWriteBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request body", details: parsed.error.issues });
  }

  const data = parsed.data;
  const updateData: Record<string, unknown> = { updatedAt: new Date() };
  if (data.name !== undefined) updateData.name = data.name;
  if (data.type !== undefined) updateData.type = data.type;
  if (data.isEnabled !== undefined) updateData.isEnabled = data.isEnabled;
  if (data.groupFormat !== undefined) updateData.groupFormat = data.groupFormat;
  if (data.pairsPerGroup !== undefined) updateData.pairsPerGroup = data.pairsPerGroup;
  if (data.qualifiersPerGroup !== undefined) updateData.qualifiersPerGroup = data.qualifiersPerGroup;
  if (data.pointsWin !== undefined) updateData.pointsWin = data.pointsWin;
  if (data.pointsLoss !== undefined) updateData.pointsLoss = data.pointsLoss;
  if (data.pointsWalkover !== undefined) updateData.pointsWalkover = data.pointsWalkover;
  if (data.hasBracket !== undefined) updateData.hasBracket = data.hasBracket;
  if (data.allowManualFixture !== undefined) updateData.allowManualFixture = data.allowManualFixture;
  if (data.status !== undefined) updateData.status = data.status;
  if (data.isPublicRegistrationEnabled !== undefined) updateData.isPublicRegistrationEnabled = data.isPublicRegistrationEnabled;
  if (data.maxPairs !== undefined) updateData.maxPairs = data.maxPairs;
  if (data.allowWaitlist !== undefined) updateData.allowWaitlist = data.allowWaitlist;
  if (data.entryFee !== undefined) updateData.entryFee = data.entryFee != null ? String(data.entryFee) : null;
  if (data.registrationVisibleOrder !== undefined) updateData.registrationVisibleOrder = data.registrationVisibleOrder;

  const updated = await db
    .update(categoriesTable)
    .set(updateData)
    .where(and(eq(categoriesTable.id, id), eq(categoriesTable.tournamentId, tournamentId)))
    .returning();

  if (updated.length === 0) return res.status(404).json({ error: "Category not found" });

  const cat = updated[0];
  const pairCount = await db.select({ count: count() }).from(pairsTable).where(eq(pairsTable.categoryId, id));
  return res.json({ ...cat, entryFee: cat.entryFee ?? null, pairCount: pairCount[0].count, createdAt: cat.createdAt.toISOString(), updatedAt: cat.updatedAt.toISOString() });
});

router.delete("/:id", async (req, res) => {
  const tournamentId = parseInt(req.params.tournamentId, 10);
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

  await db.delete(categoriesTable).where(and(eq(categoriesTable.id, id), eq(categoriesTable.tournamentId, tournamentId)));
  return res.status(204).send();
});

export default router;
