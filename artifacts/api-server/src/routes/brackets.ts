import { Router } from "express";
import { db } from "@workspace/db";
import {
  bracketsTable,
  bracketMatchesTable,
  groupsTable,
  standingsTable,
  pairsTable,
  categoriesTable,
} from "@workspace/db";
import { eq, asc } from "drizzle-orm";
import { GenerateBracketBody, SubmitBracketMatchResultBody } from "@workspace/api-zod";
import { determineMatchWinner, validateSets } from "../lib/standings";

const router = Router({ mergeParams: true });

async function getBracketData(bracketId: number) {
  const bracket = await db.select().from(bracketsTable).where(eq(bracketsTable.id, bracketId)).limit(1);
  if (bracket.length === 0) return null;

  const b = bracket[0];
  const matches = await db
    .select()
    .from(bracketMatchesTable)
    .where(eq(bracketMatchesTable.bracketId, bracketId))
    .orderBy(asc(bracketMatchesTable.round), asc(bracketMatchesTable.matchNumber));

  // Get all pair names
  const allPairIds = new Set<number>();
  for (const m of matches) {
    if (m.pair1Id) allPairIds.add(m.pair1Id);
    if (m.pair2Id) allPairIds.add(m.pair2Id);
  }
  if (b.championId) allPairIds.add(b.championId);

  const pairsMap: Record<number, string> = {};
  if (allPairIds.size > 0) {
    const { inArray } = await import("drizzle-orm");
    const pairs = await db.select().from(pairsTable).where(inArray(pairsTable.id, [...allPairIds]));
    for (const p of pairs) pairsMap[p.id] = p.name;
  }

  // Group matches by round
  const roundsMap: Record<number, { round: number; roundName: string; matches: typeof matches }> = {};
  for (const m of matches) {
    if (!roundsMap[m.round]) {
      roundsMap[m.round] = { round: m.round, roundName: m.roundName || `Ronda ${m.round}`, matches: [] };
    }
    roundsMap[m.round].matches.push(m);
  }

  const rounds = Object.values(roundsMap)
    .sort((a, b) => a.round - b.round)
    .map((r) => ({
      ...r,
      matches: r.matches.map((m) => ({
        ...m,
        pair1Name: m.pair1Id ? pairsMap[m.pair1Id] || "TBD" : "TBD",
        pair2Name: m.pair2Id ? pairsMap[m.pair2Id] || "TBD" : "TBD",
        sets: m.sets || [],
      })),
    }));

  let champion = null;
  if (b.championId && pairsMap[b.championId]) {
    const p = await db.select().from(pairsTable).where(eq(pairsTable.id, b.championId)).limit(1);
    if (p.length > 0) champion = { ...p[0], createdAt: p[0].createdAt.toISOString() };
  }

  return { id: b.id, categoryId: b.categoryId, status: b.status, rounds, champion };
}

router.get("/", async (req, res) => {
  const categoryId = parseInt(req.params.categoryId, 10);
  if (isNaN(categoryId)) return res.status(400).json({ error: "Invalid category ID" });

  const bracket = await db.select().from(bracketsTable).where(eq(bracketsTable.categoryId, categoryId)).limit(1);
  if (bracket.length === 0) return res.status(404).json({ error: "Bracket not found" });

  const data = await getBracketData(bracket[0].id);
  return res.json(data);
});

router.post("/generate", async (req, res) => {
  const categoryId = parseInt(req.params.categoryId, 10);
  if (isNaN(categoryId)) return res.status(400).json({ error: "Invalid category ID" });

  const parsed = GenerateBracketBody.safeParse(req.body);
  const forceGenerate = parsed.success && parsed.data.forceGenerate;
  const includeThirdPlace = parsed.success && (parsed.data.includeThirdPlace || false);

  const category = await db.select().from(categoriesTable).where(eq(categoriesTable.id, categoryId)).limit(1);
  if (category.length === 0) return res.status(404).json({ error: "Category not found" });

  const qualifiersPerGroup = category[0].qualifiersPerGroup;

  // Get all groups for this category, sorted by order
  const groups = await db.select().from(groupsTable).where(eq(groupsTable.categoryId, categoryId)).orderBy(groupsTable.order);
  if (groups.length === 0) return res.status(400).json({ error: "No groups found for this category" });

  // Get qualifiers from each group
  const qualifiers: Array<{ pairId: number; groupPosition: number; groupOrder: number }> = [];
  for (const group of groups) {
    const standings = await db
      .select()
      .from(standingsTable)
      .where(eq(standingsTable.groupId, group.id))
      .orderBy(standingsTable.position);

    const topN = standings.slice(0, qualifiersPerGroup);
    for (const s of topN) {
      qualifiers.push({ pairId: s.pairId, groupPosition: s.position, groupOrder: group.order });
    }
  }

  if (qualifiers.length < 2) {
    return res.status(400).json({ error: "Not enough qualifiers to generate bracket" });
  }

  // Delete existing bracket for category
  await db.delete(bracketsTable).where(eq(bracketsTable.categoryId, categoryId));

  // Create bracket
  const inserted = await db
    .insert(bracketsTable)
    .values({ categoryId, status: "pending", includeThirdPlace })
    .returning();

  const bracketId = inserted[0].id;

  // Build bracket matches using standard seeding:
  // 1st Group A vs 2nd Group B, 1st Group B vs 2nd Group A, etc.
  const numParticipants = qualifiers.length;
  const bracketSize = Math.pow(2, Math.ceil(Math.log2(numParticipants)));
  const numRounds = Math.log2(bracketSize);

  // Seed the bracket - alternate group winners vs runners-up
  const seeds: (number | null)[] = [];
  const grouped: Record<number, Array<{ pairId: number; pos: number }>> = {};
  for (const q of qualifiers) {
    if (!grouped[q.groupOrder]) grouped[q.groupOrder] = [];
    grouped[q.groupOrder].push({ pairId: q.pairId, pos: q.groupPosition });
  }

  // Classic crossover: 1A vs 2B, 1B vs 2A (for 2 groups)
  const sortedGroups = Object.keys(grouped)
    .map(Number)
    .sort((a, b) => a - b);
  
  if (sortedGroups.length >= 2) {
    const firstQualifiers = sortedGroups.map((g) => grouped[g][0]?.pairId || null);
    const secondQualifiers = sortedGroups.map((g) => grouped[g][1]?.pairId || null);

    // Interleave: 1A, 2B, 1B, 2A, etc.
    for (let i = 0; i < Math.max(firstQualifiers.length, secondQualifiers.length); i++) {
      if (i < firstQualifiers.length) seeds.push(firstQualifiers[i]);
      const reverseIdx = secondQualifiers.length - 1 - i;
      if (reverseIdx >= 0) seeds.push(secondQualifiers[reverseIdx]);
    }
  } else {
    // Single group: just add qualifiers in order
    for (const q of qualifiers) seeds.push(q.pairId);
  }

  // Pad to bracket size
  while (seeds.length < bracketSize) seeds.push(null);

  // Create first round matches
  const firstRoundMatches: number[] = [];
  for (let i = 0; i < bracketSize / 2; i++) {
    const roundName = getRoundName(1, numRounds);
    const inserted = await db
      .insert(bracketMatchesTable)
      .values({
        bracketId,
        round: 1,
        matchNumber: i + 1,
        pair1Id: seeds[i * 2] || null,
        pair2Id: seeds[i * 2 + 1] || null,
        status: "pending",
        sets: [],
        roundName,
      })
      .returning();
    firstRoundMatches.push(inserted[0].id);
  }

  // Create subsequent rounds
  let prevRoundMatchIds = firstRoundMatches;
  for (let round = 2; round <= numRounds; round++) {
    const numMatchesInRound = bracketSize / Math.pow(2, round);
    const currentRoundIds: number[] = [];
    const roundName = getRoundName(round, numRounds);

    for (let i = 0; i < numMatchesInRound; i++) {
      const ins = await db
        .insert(bracketMatchesTable)
        .values({
          bracketId,
          round,
          matchNumber: i + 1,
          pair1Id: null,
          pair2Id: null,
          status: "pending",
          sets: [],
          roundName,
        })
        .returning();
      currentRoundIds.push(ins[0].id);

      // Link previous round matches to this one
      const prevMatch1 = prevRoundMatchIds[i * 2];
      const prevMatch2 = prevRoundMatchIds[i * 2 + 1];
      if (prevMatch1) {
        await db.update(bracketMatchesTable).set({ nextMatchId: ins[0].id }).where(eq(bracketMatchesTable.id, prevMatch1));
      }
      if (prevMatch2) {
        await db.update(bracketMatchesTable).set({ nextMatchId: ins[0].id }).where(eq(bracketMatchesTable.id, prevMatch2));
      }
    }
    prevRoundMatchIds = currentRoundIds;
  }

  // Handle byes: if a pair has no opponent in first round, auto-advance
  const firstRoundData = await db
    .select()
    .from(bracketMatchesTable)
    .where(eq(bracketMatchesTable.bracketId, bracketId))
    .orderBy(asc(bracketMatchesTable.round), asc(bracketMatchesTable.matchNumber));

  for (const m of firstRoundData.filter((x) => x.round === 1)) {
    if ((m.pair1Id && !m.pair2Id) || (!m.pair1Id && m.pair2Id)) {
      const winnerId = m.pair1Id || m.pair2Id;
      await db
        .update(bracketMatchesTable)
        .set({ status: "finished", winnerId, score: "BYE" })
        .where(eq(bracketMatchesTable.id, m.id));

      // Advance to next match
      if (m.nextMatchId && winnerId) {
        const nextMatch = await db
          .select()
          .from(bracketMatchesTable)
          .where(eq(bracketMatchesTable.id, m.nextMatchId))
          .limit(1);

        if (nextMatch.length > 0) {
          const nm = nextMatch[0];
          if (!nm.pair1Id) {
            await db.update(bracketMatchesTable).set({ pair1Id: winnerId }).where(eq(bracketMatchesTable.id, m.nextMatchId));
          } else if (!nm.pair2Id) {
            await db.update(bracketMatchesTable).set({ pair2Id: winnerId }).where(eq(bracketMatchesTable.id, m.nextMatchId));
          }
        }
      }
    }
  }

  await db.update(bracketsTable).set({ status: "in_progress" }).where(eq(bracketsTable.id, bracketId));

  const data = await getBracketData(bracketId);
  return res.json(data);
});

router.put("/matches/:matchId/result", async (req, res) => {
  const matchId = parseInt(req.params.matchId, 10);
  if (isNaN(matchId)) return res.status(400).json({ error: "Invalid match ID" });

  const parsed = SubmitBracketMatchResultBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request body", details: parsed.error.issues });
  }

  const { sets, isWalkover, walkoverWinnerId } = parsed.data;

  const existing = await db.select().from(bracketMatchesTable).where(eq(bracketMatchesTable.id, matchId)).limit(1);
  if (existing.length === 0) return res.status(404).json({ error: "Match not found" });

  const match = existing[0];
  let winnerId: number | null = null;

  if (isWalkover && walkoverWinnerId) {
    await db
      .update(bracketMatchesTable)
      .set({ status: "walkover", winnerId: walkoverWinnerId, sets: [], score: "W/O", updatedAt: new Date() })
      .where(eq(bracketMatchesTable.id, matchId));
    winnerId = walkoverWinnerId;
  } else {
    const validation = validateSets(sets);
    if (!validation.valid) {
      return res.status(400).json({ error: validation.error });
    }

    const { winnerId: wId, score } = determineMatchWinner(sets);
    if (wId === "pair1") winnerId = match.pair1Id;
    else if (wId === "pair2") winnerId = match.pair2Id;

    await db
      .update(bracketMatchesTable)
      .set({ status: "finished", winnerId, sets: sets as any, score, updatedAt: new Date() })
      .where(eq(bracketMatchesTable.id, matchId));
  }

  // Advance winner to next match
  if (match.nextMatchId && winnerId) {
    const nextMatch = await db
      .select()
      .from(bracketMatchesTable)
      .where(eq(bracketMatchesTable.id, match.nextMatchId))
      .limit(1);

    if (nextMatch.length > 0) {
      const nm = nextMatch[0];
      if (!nm.pair1Id) {
        await db.update(bracketMatchesTable).set({ pair1Id: winnerId }).where(eq(bracketMatchesTable.id, match.nextMatchId));
      } else if (!nm.pair2Id) {
        await db.update(bracketMatchesTable).set({ pair2Id: winnerId }).where(eq(bracketMatchesTable.id, match.nextMatchId));
      }
    }
  }

  // Check if bracket is complete (final match finished)
  const bracketId = match.bracketId;
  const allMatches = await db.select().from(bracketMatchesTable).where(eq(bracketMatchesTable.bracketId, bracketId));
  const maxRound = Math.max(...allMatches.map((m) => m.round));
  const finalMatch = allMatches.find((m) => m.round === maxRound && !m.nextMatchId);

  if (finalMatch && finalMatch.status === "finished" && finalMatch.winnerId) {
    await db
      .update(bracketsTable)
      .set({ status: "finished", championId: finalMatch.winnerId, updatedAt: new Date() })
      .where(eq(bracketsTable.id, bracketId));
  }

  const updated = await db.select().from(bracketMatchesTable).where(eq(bracketMatchesTable.id, matchId)).limit(1);
  const m = updated[0];

  return res.json({
    ...m,
    pair1Name: "TBD",
    pair2Name: "TBD",
    sets: m.sets || [],
  });
});

function getRoundName(round: number, totalRounds: number): string {
  const remaining = totalRounds - round + 1;
  if (remaining === 1) return "Final";
  if (remaining === 2) return "Semifinal";
  if (remaining === 3) return "Cuartos de Final";
  if (remaining === 4) return "Octavos de Final";
  return `Ronda ${round}`;
}

export default router;
