import { db } from "@workspace/db";
import {
  matchesTable,
  standingsTable,
  groupPairsTable,
  pairsTable,
  categoriesTable,
  groupsTable,
} from "@workspace/db";
import { eq, and, inArray } from "drizzle-orm";

interface SetResult {
  setNumber: number;
  gamesTeam1: number;
  gamesTeam2: number;
}

interface MatchResult {
  pair1Id: number | null;
  pair2Id: number | null;
  winnerId: number | null;
  sets: SetResult[];
  status: string;
  pointsWin: number;
  pointsLoss: number;
}

export async function recalculateGroupStandings(groupId: number): Promise<void> {
  const groupPairs = await db
    .select({ pairId: groupPairsTable.pairId })
    .from(groupPairsTable)
    .where(eq(groupPairsTable.groupId, groupId));

  const pairIds = groupPairs.map((gp) => gp.pairId);
  if (pairIds.length === 0) return;

  const group = await db
    .select({ categoryId: groupsTable.categoryId })
    .from(groupsTable)
    .where(eq(groupsTable.id, groupId))
    .limit(1);

  if (group.length === 0) return;

  const category = await db
    .select({
      pointsWin: categoriesTable.pointsWin,
      pointsLoss: categoriesTable.pointsLoss,
      pointsWalkover: categoriesTable.pointsWalkover,
    })
    .from(categoriesTable)
    .where(eq(categoriesTable.id, group[0].categoryId))
    .limit(1);

  if (category.length === 0) return;

  const { pointsWin, pointsLoss, pointsWalkover } = category[0];

  const matches = await db
    .select()
    .from(matchesTable)
    .where(and(eq(matchesTable.groupId, groupId), inArray(matchesTable.status, ["finished", "walkover"])));

  const stats: Record<
    number,
    {
      played: number;
      won: number;
      lost: number;
      setsFor: number;
      setsAgainst: number;
      gamesFor: number;
      gamesAgainst: number;
      points: number;
    }
  > = {};

  for (const pairId of pairIds) {
    stats[pairId] = {
      played: 0,
      won: 0,
      lost: 0,
      setsFor: 0,
      setsAgainst: 0,
      gamesFor: 0,
      gamesAgainst: 0,
      points: 0,
    };
  }

  for (const match of matches) {
    const sets = (match.sets as SetResult[]) || [];
    if (!match.pair1Id || !match.pair2Id) continue;

    const p1 = match.pair1Id;
    const p2 = match.pair2Id;

    if (!stats[p1] || !stats[p2]) continue;

    if (match.status === "walkover") {
      stats[p1].played++;
      stats[p2].played++;
      if (match.winnerId === p1) {
        stats[p1].won++;
        stats[p1].points += pointsWin;
        stats[p2].lost++;
        stats[p2].points += pointsWalkover;
      } else if (match.winnerId === p2) {
        stats[p2].won++;
        stats[p2].points += pointsWin;
        stats[p1].lost++;
        stats[p1].points += pointsWalkover;
      }
      continue;
    }

    let p1Sets = 0;
    let p2Sets = 0;
    let p1Games = 0;
    let p2Games = 0;

    for (const set of sets) {
      p1Games += set.gamesTeam1;
      p2Games += set.gamesTeam2;
      if (set.gamesTeam1 > set.gamesTeam2) p1Sets++;
      else if (set.gamesTeam2 > set.gamesTeam1) p2Sets++;
    }

    stats[p1].played++;
    stats[p2].played++;
    stats[p1].setsFor += p1Sets;
    stats[p1].setsAgainst += p2Sets;
    stats[p2].setsFor += p2Sets;
    stats[p2].setsAgainst += p1Sets;
    stats[p1].gamesFor += p1Games;
    stats[p1].gamesAgainst += p2Games;
    stats[p2].gamesFor += p2Games;
    stats[p2].gamesAgainst += p1Games;

    if (match.winnerId === p1) {
      stats[p1].won++;
      stats[p1].points += pointsWin;
      stats[p2].lost++;
      stats[p2].points += pointsLoss;
    } else if (match.winnerId === p2) {
      stats[p2].won++;
      stats[p2].points += pointsWin;
      stats[p1].lost++;
      stats[p1].points += pointsLoss;
    }
  }

  // Determine winner for each match in standings
  const sortedPairs = pairIds.slice().sort((a, b) => {
    const sa = stats[a];
    const sb = stats[b];
    if (sb.points !== sa.points) return sb.points - sa.points;
    const dsa = sa.setsFor - sa.setsAgainst;
    const dsb = sb.setsFor - sb.setsAgainst;
    if (dsb !== dsa) return dsb - dsa;
    const dga = sa.gamesFor - sa.gamesAgainst;
    const dgb = sb.gamesFor - sb.gamesAgainst;
    if (dgb !== dga) return dgb - dga;
    return 0;
  });

  for (let i = 0; i < sortedPairs.length; i++) {
    const pairId = sortedPairs[i];
    const s = stats[pairId];

    const existing = await db
      .select({ id: standingsTable.id })
      .from(standingsTable)
      .where(and(eq(standingsTable.groupId, groupId), eq(standingsTable.pairId, pairId)))
      .limit(1);

    const standingData = {
      position: i + 1,
      played: s.played,
      won: s.won,
      lost: s.lost,
      setsFor: s.setsFor,
      setsAgainst: s.setsAgainst,
      gamesFor: s.gamesFor,
      gamesAgainst: s.gamesAgainst,
      points: s.points,
    };

    if (existing.length > 0) {
      await db.update(standingsTable).set(standingData).where(eq(standingsTable.id, existing[0].id));
    } else {
      await db.insert(standingsTable).values({ groupId, pairId, ...standingData });
    }
  }
}

export function determineMatchWinner(sets: SetResult[]): { winnerId: "pair1" | "pair2" | null; score: string } {
  if (!sets || sets.length === 0) return { winnerId: null, score: "" };

  let pair1Sets = 0;
  let pair2Sets = 0;

  for (const set of sets) {
    if (set.gamesTeam1 > set.gamesTeam2) pair1Sets++;
    else if (set.gamesTeam2 > set.gamesTeam1) pair2Sets++;
  }

  const score = sets.map((s) => `${s.gamesTeam1}-${s.gamesTeam2}`).join(" / ");

  if (pair1Sets > pair2Sets) return { winnerId: "pair1", score };
  if (pair2Sets > pair1Sets) return { winnerId: "pair2", score };
  return { winnerId: null, score };
}

export function validateSets(sets: SetResult[]): { valid: boolean; error?: string } {
  if (sets.length < 2 || sets.length > 3) {
    return { valid: false, error: "A match must have 2 or 3 sets" };
  }

  for (const set of sets) {
    const g1 = set.gamesTeam1;
    const g2 = set.gamesTeam2;
    if (g1 < 0 || g2 < 0) return { valid: false, error: "Games cannot be negative" };
    if (g1 === g2) return { valid: false, error: `Set ${set.setNumber} cannot end in a tie` };
    const max = Math.max(g1, g2);
    const min = Math.min(g1, g2);
    if (max < 6) return { valid: false, error: `Set ${set.setNumber}: winner must have at least 6 games` };
    if (max === 6 && min > 4) return { valid: false, error: `Set ${set.setNumber}: invalid score` };
    if (max === 7 && min !== 5 && min !== 6)
      return { valid: false, error: `Set ${set.setNumber}: 7 games only valid with 7-5 or 7-6` };
    if (max > 7) return { valid: false, error: `Set ${set.setNumber}: max 7 games per set` };
  }

  let pair1Sets = 0;
  let pair2Sets = 0;
  for (const set of sets) {
    if (set.gamesTeam1 > set.gamesTeam2) pair1Sets++;
    else pair2Sets++;
  }

  if (sets.length === 2 && pair1Sets === 1 && pair2Sets === 1) {
    return { valid: false, error: "With 2 sets, there must be a winner (one player wins both)" };
  }

  return { valid: true };
}
