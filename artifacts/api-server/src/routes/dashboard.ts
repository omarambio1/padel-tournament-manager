import { Router } from "express";
import { db } from "@workspace/db";
import {
  tournamentsTable,
  categoriesTable,
  matchesTable,
  pairsTable,
} from "@workspace/db";
import { eq, and, inArray, count, sql } from "drizzle-orm";

const router = Router();

router.get("/summary", async (req, res) => {
  const activeTournaments = await db
    .select({ count: count() })
    .from(tournamentsTable)
    .where(inArray(tournamentsTable.status, ["registration", "in_progress"]));

  const activeCategories = await db
    .select({ count: count() })
    .from(categoriesTable)
    .where(and(eq(categoriesTable.isEnabled, true), inArray(categoriesTable.status, ["active", "pending"])));

  const pendingMatches = await db
    .select({ count: count() })
    .from(matchesTable)
    .where(eq(matchesTable.status, "pending"));

  const totalPairs = await db.select({ count: count() }).from(pairsTable).where(eq(pairsTable.registrationStatus, "confirmed"));

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const finishedToday = await db
    .select({ count: count() })
    .from(matchesTable)
    .where(and(eq(matchesTable.status, "finished"), sql`${matchesTable.playedAt} >= ${today.toISOString()}`));

  return res.json({
    activeTournaments: activeTournaments[0].count,
    activeCategories: activeCategories[0].count,
    pendingMatchesTotal: pendingMatches[0].count,
    totalPairs: totalPairs[0].count,
    finishedMatchesToday: finishedToday[0].count,
  });
});

router.get("/recent-results", async (req, res) => {
  const matches = await db
    .select({
      matchId: matchesTable.id,
      categoryId: matchesTable.categoryId,
      pair1Id: matchesTable.pair1Id,
      pair2Id: matchesTable.pair2Id,
      score: matchesTable.score,
      winnerId: matchesTable.winnerId,
      playedAt: matchesTable.playedAt,
      groupId: matchesTable.groupId,
    })
    .from(matchesTable)
    .where(eq(matchesTable.status, "finished"))
    .orderBy(sql`${matchesTable.playedAt} desc nulls last`)
    .limit(10);

  const results = await Promise.all(
    matches.map(async (match) => {
      const cat = await db
        .select({ name: categoriesTable.name, tournamentId: categoriesTable.tournamentId })
        .from(categoriesTable)
        .where(eq(categoriesTable.id, match.categoryId))
        .limit(1);

      let tournamentName = "";
      let categoryName = cat.length > 0 ? cat[0].name : "";
      if (cat.length > 0) {
        const t = await db
          .select({ name: tournamentsTable.name })
          .from(tournamentsTable)
          .where(eq(tournamentsTable.id, cat[0].tournamentId))
          .limit(1);
        tournamentName = t.length > 0 ? t[0].name : "";
      }

      let pair1Name = "TBD";
      let pair2Name = "TBD";
      if (match.pair1Id) {
        const p = await db.select({ name: pairsTable.name }).from(pairsTable).where(eq(pairsTable.id, match.pair1Id)).limit(1);
        if (p.length > 0) pair1Name = p[0].name;
      }
      if (match.pair2Id) {
        const p = await db.select({ name: pairsTable.name }).from(pairsTable).where(eq(pairsTable.id, match.pair2Id)).limit(1);
        if (p.length > 0) pair2Name = p[0].name;
      }

      return {
        matchId: match.matchId,
        tournamentName,
        categoryName,
        groupName: null,
        pair1Name,
        pair2Name,
        score: match.score || "",
        winnerId: match.winnerId,
        playedAt: match.playedAt?.toISOString() || new Date().toISOString(),
      };
    })
  );

  return res.json(results);
});

router.get("/pending-matches", async (req, res) => {
  const categories = await db
    .select({
      id: categoriesTable.id,
      name: categoriesTable.name,
      tournamentId: categoriesTable.tournamentId,
    })
    .from(categoriesTable)
    .where(eq(categoriesTable.isEnabled, true));

  const results = await Promise.all(
    categories.map(async (cat) => {
      const pending = await db
        .select({ count: count() })
        .from(matchesTable)
        .where(and(eq(matchesTable.categoryId, cat.id), eq(matchesTable.status, "pending")));

      if (pending[0].count === 0) return null;

      const t = await db
        .select({ name: tournamentsTable.name })
        .from(tournamentsTable)
        .where(eq(tournamentsTable.id, cat.tournamentId))
        .limit(1);

      return {
        categoryId: cat.id,
        categoryName: cat.name,
        tournamentName: t.length > 0 ? t[0].name : "",
        pendingCount: pending[0].count,
      };
    })
  );

  return res.json(results.filter(Boolean));
});

export default router;
