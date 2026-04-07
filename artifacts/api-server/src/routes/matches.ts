import { Router } from "express";
import { db } from "@workspace/db";
import { matchesTable, pairsTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { SubmitMatchResultBody, ListMatchesQueryParams } from "@workspace/api-zod";
import { recalculateGroupStandings, determineMatchWinner, validateSets } from "../lib/standings";

const router = Router({ mergeParams: true });

router.get("/", async (req, res) => {
  const categoryId = parseInt(req.params.categoryId, 10);
  if (isNaN(categoryId)) return res.status(400).json({ error: "Invalid category ID" });

  const parsed = ListMatchesQueryParams.safeParse(req.query);
  const phase = parsed.success && parsed.data.phase ? parsed.data.phase : null;
  const status = parsed.success && parsed.data.status ? parsed.data.status : null;

  let matches = await db.select().from(matchesTable).where(eq(matchesTable.categoryId, categoryId)).orderBy(matchesTable.matchNumber);

  if (phase) {
    matches = matches.filter((m) => m.phase === phase);
  }
  if (status) {
    matches = matches.filter((m) => m.status === status);
  }

  const allPairIds = new Set<number>();
  for (const m of matches) {
    if (m.pair1Id) allPairIds.add(m.pair1Id);
    if (m.pair2Id) allPairIds.add(m.pair2Id);
  }

  const pairsMap: Record<number, string> = {};
  if (allPairIds.size > 0) {
    const { inArray } = await import("drizzle-orm");
    const pairs = await db.select().from(pairsTable).where(inArray(pairsTable.id, [...allPairIds]));
    for (const p of pairs) pairsMap[p.id] = p.name;
  }

  return res.json(
    matches.map((m) => ({
      ...m,
      pair1Name: m.pair1Id ? pairsMap[m.pair1Id] || "TBD" : "TBD",
      pair2Name: m.pair2Id ? pairsMap[m.pair2Id] || "TBD" : "TBD",
      sets: m.sets || [],
      createdAt: m.createdAt.toISOString(),
      playedAt: m.playedAt?.toISOString() || null,
      scheduledAt: m.scheduledAt?.toISOString() || null,
    }))
  );
});

router.put("/:matchId/result", async (req, res) => {
  const categoryId = parseInt(req.params.categoryId, 10);
  const matchId = parseInt(req.params.matchId, 10);
  if (isNaN(matchId)) return res.status(400).json({ error: "Invalid match ID" });

  const parsed = SubmitMatchResultBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request body", details: parsed.error.issues });
  }

  const { sets, isWalkover, walkoverWinnerId } = parsed.data;

  const existing = await db.select().from(matchesTable).where(eq(matchesTable.id, matchId)).limit(1);
  if (existing.length === 0) return res.status(404).json({ error: "Match not found" });

  const match = existing[0];

  if (isWalkover && walkoverWinnerId) {
    await db
      .update(matchesTable)
      .set({
        status: "walkover",
        winnerId: walkoverWinnerId,
        sets: [],
        score: "W/O",
        playedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(matchesTable.id, matchId));
  } else {
    const validation = validateSets(sets);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    const { winnerId, score } = determineMatchWinner(sets);
    let actualWinnerId: number | null = null;
    if (winnerId === "pair1") actualWinnerId = match.pair1Id;
    else if (winnerId === "pair2") actualWinnerId = match.pair2Id;

    await db
      .update(matchesTable)
      .set({
        status: "finished",
        winnerId: actualWinnerId,
        sets: sets as any,
        score,
        playedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(matchesTable.id, matchId));
  }

  // Recalculate standings for the group
  if (match.groupId) {
    await recalculateGroupStandings(match.groupId);
  }

  const updated = await db.select().from(matchesTable).where(eq(matchesTable.id, matchId)).limit(1);
  const m = updated[0];

  let pair1Name = "TBD";
  let pair2Name = "TBD";
  if (m.pair1Id) {
    const p = await db.select({ name: pairsTable.name }).from(pairsTable).where(eq(pairsTable.id, m.pair1Id)).limit(1);
    if (p.length > 0) pair1Name = p[0].name;
  }
  if (m.pair2Id) {
    const p = await db.select({ name: pairsTable.name }).from(pairsTable).where(eq(pairsTable.id, m.pair2Id)).limit(1);
    if (p.length > 0) pair2Name = p[0].name;
  }

  return res.json({ ...m, pair1Name, pair2Name, sets: m.sets || [], createdAt: m.createdAt.toISOString(), playedAt: m.playedAt?.toISOString() || null });
});

export default router;
