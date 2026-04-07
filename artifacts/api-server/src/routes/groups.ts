import { Router } from "express";
import { db } from "@workspace/db";
import {
  groupsTable,
  groupPairsTable,
  pairsTable,
  matchesTable,
  standingsTable,
  categoriesTable,
} from "@workspace/db";
import { eq, and, inArray } from "drizzle-orm";
import { GenerateGroupsBody } from "@workspace/api-zod";
import { recalculateGroupStandings } from "../lib/standings";

const router = Router({ mergeParams: true });

async function getGroupWithData(groupId: number) {
  const group = await db.select().from(groupsTable).where(eq(groupsTable.id, groupId)).limit(1);
  if (group.length === 0) return null;

  const groupPairsRows = await db
    .select({ pairId: groupPairsTable.pairId })
    .from(groupPairsTable)
    .where(eq(groupPairsTable.groupId, groupId))
    .orderBy(groupPairsTable.order);

  const pairIds = groupPairsRows.map((gp) => gp.pairId);
  const pairs =
    pairIds.length > 0 ? await db.select().from(pairsTable).where(inArray(pairsTable.id, pairIds)) : [];

  const matches = await db.select().from(matchesTable).where(eq(matchesTable.groupId, groupId));
  const standings = await db.select().from(standingsTable).where(eq(standingsTable.groupId, groupId)).orderBy(standingsTable.position);

  const standingsWithNames = await Promise.all(
    standings.map(async (s) => {
      const pair = pairs.find((p) => p.id === s.pairId);
      return { ...s, pairName: pair?.name || "Unknown" };
    })
  );

  const matchesWithNames = await Promise.all(
    matches.map(async (m) => {
      let pair1Name = "TBD";
      let pair2Name = "TBD";
      if (m.pair1Id) {
        const p = pairs.find((p) => p.id === m.pair1Id);
        pair1Name = p?.name || "TBD";
      }
      if (m.pair2Id) {
        const p = pairs.find((p) => p.id === m.pair2Id);
        pair2Name = p?.name || "TBD";
      }
      return { ...m, pair1Name, pair2Name, sets: m.sets || [], createdAt: m.createdAt.toISOString() };
    })
  );

  return {
    ...group[0],
    pairs: pairs.map((p) => ({ ...p, createdAt: p.createdAt.toISOString() })),
    matches: matchesWithNames,
    standings: standingsWithNames,
  };
}

router.get("/", async (req, res) => {
  const categoryId = parseInt(req.params.categoryId, 10);
  if (isNaN(categoryId)) return res.status(400).json({ error: "Invalid category ID" });

  const groups = await db.select().from(groupsTable).where(eq(groupsTable.categoryId, categoryId)).orderBy(groupsTable.order);

  const groupsWithData = await Promise.all(groups.map((g) => getGroupWithData(g.id)));
  return res.json(groupsWithData.filter(Boolean));
});

router.post("/generate", async (req, res) => {
  const categoryId = parseInt(req.params.categoryId, 10);
  if (isNaN(categoryId)) return res.status(400).json({ error: "Invalid category ID" });

  const parsed = GenerateGroupsBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request body", details: parsed.error.issues });
  }

  const { pairsPerGroup, randomize } = parsed.data;

  // Get all confirmed pairs for this category
  const allPairs = await db
    .select()
    .from(pairsTable)
    .where(and(eq(pairsTable.categoryId, categoryId), eq(pairsTable.registrationStatus, "confirmed")));

  if (allPairs.length < 3) {
    return res.status(400).json({ error: "Need at least 3 confirmed pairs to generate groups" });
  }

  // Delete existing groups (cascades to group_pairs, matches, standings)
  await db.delete(groupsTable).where(eq(groupsTable.categoryId, categoryId));

  // Shuffle or sort by seed
  let pairs = [...allPairs];
  if (randomize) {
    for (let i = pairs.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [pairs[i], pairs[j]] = [pairs[j], pairs[i]];
    }
  } else {
    pairs.sort((a, b) => (a.seed || 999) - (b.seed || 999));
  }

  // Distribute pairs into groups
  const numGroups = Math.ceil(pairs.length / pairsPerGroup);
  const groupNames = ["A", "B", "C", "D", "E", "F", "G", "H"];

  const createdGroups: number[] = [];

  for (let i = 0; i < numGroups; i++) {
    const groupName = `Grupo ${groupNames[i] || i + 1}`;
    const inserted = await db
      .insert(groupsTable)
      .values({ categoryId, name: groupName, order: i + 1 })
      .returning();

    createdGroups.push(inserted[0].id);
  }

  // Assign pairs to groups (snake/round-robin distribution)
  for (let i = 0; i < pairs.length; i++) {
    const groupIndex = i % numGroups;
    const groupId = createdGroups[groupIndex];
    const order = Math.floor(i / numGroups) + 1;

    await db.insert(groupPairsTable).values({ groupId, pairId: pairs[i].id, order });

    // Initialize standings
    await db.insert(standingsTable).values({ groupId, pairId: pairs[i].id, position: 0 });
  }

  // Update category status
  await db.update(categoriesTable).set({ status: "active", updatedAt: new Date() }).where(eq(categoriesTable.id, categoryId));

  const groupsWithData = await Promise.all(createdGroups.map((id) => getGroupWithData(id)));
  return res.json(groupsWithData.filter(Boolean));
});

router.post("/:groupId/matches/generate", async (req, res) => {
  const categoryId = parseInt(req.params.categoryId, 10);
  const groupId = parseInt(req.params.groupId, 10);
  if (isNaN(groupId)) return res.status(400).json({ error: "Invalid group ID" });

  const category = await db.select().from(categoriesTable).where(eq(categoriesTable.id, categoryId)).limit(1);
  if (category.length === 0) return res.status(404).json({ error: "Category not found" });

  const groupFormat = category[0].groupFormat;

  // Delete existing matches for this group
  await db.delete(matchesTable).where(eq(matchesTable.groupId, groupId));

  const groupPairsRows = await db
    .select({ pairId: groupPairsTable.pairId, order: groupPairsTable.order })
    .from(groupPairsTable)
    .where(eq(groupPairsTable.groupId, groupId))
    .orderBy(groupPairsTable.order);

  const pairIds = groupPairsRows.map((gp) => gp.pairId);
  if (pairIds.length < 2) {
    return res.status(400).json({ error: "Need at least 2 pairs to generate matches" });
  }

  const matchesToCreate: Array<{
    categoryId: number;
    groupId: number;
    phase: "group";
    pair1Id: number;
    pair2Id: number;
    round: number;
    matchNumber: number;
  }> = [];

  if (groupFormat === "round_robin" || pairIds.length === 3) {
    // All vs all
    let matchNum = 1;
    let round = 1;
    const n = pairIds.length;

    // Standard round-robin scheduling
    const schedule = generateRoundRobin(pairIds);
    for (const roundMatches of schedule) {
      for (const [p1, p2] of roundMatches) {
        matchesToCreate.push({ categoryId, groupId, phase: "group", pair1Id: p1, pair2Id: p2, round, matchNumber: matchNum++ });
      }
      round++;
    }
  } else if (groupFormat === "short_cross" && pairIds.length === 4) {
    // Short cross: 2 initial matches, then cross final
    matchesToCreate.push({ categoryId, groupId, phase: "group", pair1Id: pairIds[0], pair2Id: pairIds[1], round: 1, matchNumber: 1 });
    matchesToCreate.push({ categoryId, groupId, phase: "group", pair1Id: pairIds[2], pair2Id: pairIds[3], round: 1, matchNumber: 2 });
    matchesToCreate.push({ categoryId, groupId, phase: "group", pair1Id: pairIds[0], pair2Id: pairIds[2], round: 2, matchNumber: 3 });
    matchesToCreate.push({ categoryId, groupId, phase: "group", pair1Id: pairIds[1], pair2Id: pairIds[3], round: 2, matchNumber: 4 });
  } else {
    // Default round robin for other sizes
    const schedule = generateRoundRobin(pairIds);
    let matchNum = 1;
    let round = 1;
    for (const roundMatches of schedule) {
      for (const [p1, p2] of roundMatches) {
        matchesToCreate.push({ categoryId, groupId, phase: "group", pair1Id: p1, pair2Id: p2, round, matchNumber: matchNum++ });
      }
      round++;
    }
  }

  if (matchesToCreate.length > 0) {
    await db.insert(matchesTable).values(matchesToCreate.map((m) => ({ ...m, sets: [], status: "pending" as const })));
  }

  const matches = await db
    .select()
    .from(matchesTable)
    .where(eq(matchesTable.groupId, groupId))
    .orderBy(matchesTable.matchNumber);

  const pairs = pairIds.length > 0
    ? await db.select().from(pairsTable).where(inArray(pairsTable.id, pairIds))
    : [];

  return res.json(
    matches.map((m) => ({
      ...m,
      pair1Name: pairs.find((p) => p.id === m.pair1Id)?.name || "TBD",
      pair2Name: pairs.find((p) => p.id === m.pair2Id)?.name || "TBD",
      sets: m.sets || [],
      createdAt: m.createdAt.toISOString(),
    }))
  );
});

function generateRoundRobin(teams: number[]): [number, number][][] {
  const n = teams.length;
  const rounds: [number, number][][] = [];

  let t = [...teams];
  if (n % 2 !== 0) t.push(-1); // dummy bye

  const numRounds = t.length - 1;
  const half = t.length / 2;

  for (let r = 0; r < numRounds; r++) {
    const round: [number, number][] = [];
    for (let i = 0; i < half; i++) {
      const home = t[i];
      const away = t[t.length - 1 - i];
      if (home !== -1 && away !== -1) {
        round.push([home, away]);
      }
    }
    if (round.length > 0) rounds.push(round);
    // Rotate: keep t[0] fixed, rotate rest
    t = [t[0], t[t.length - 1], ...t.slice(1, t.length - 1)];
  }

  return rounds;
}

export default router;
