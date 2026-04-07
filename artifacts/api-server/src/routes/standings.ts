import { Router } from "express";
import { db } from "@workspace/db";
import { groupsTable, standingsTable, pairsTable } from "@workspace/db";
import { eq } from "drizzle-orm";

const router = Router({ mergeParams: true });

router.get("/", async (req, res) => {
  const categoryId = parseInt(req.params.categoryId, 10);
  if (isNaN(categoryId)) return res.status(400).json({ error: "Invalid category ID" });

  const groups = await db.select().from(groupsTable).where(eq(groupsTable.categoryId, categoryId)).orderBy(groupsTable.order);

  const result = await Promise.all(
    groups.map(async (group) => {
      const standings = await db
        .select()
        .from(standingsTable)
        .where(eq(standingsTable.groupId, group.id))
        .orderBy(standingsTable.position);

      const standingsWithNames = await Promise.all(
        standings.map(async (s) => {
          const pair = await db.select({ name: pairsTable.name }).from(pairsTable).where(eq(pairsTable.id, s.pairId)).limit(1);
          return {
            ...s,
            pairName: pair.length > 0 ? pair[0].name : "Unknown",
            setsDiff: s.setsFor - s.setsAgainst,
            gamesDiff: s.gamesFor - s.gamesAgainst,
          };
        })
      );

      return {
        groupId: group.id,
        groupName: group.name,
        standings: standingsWithNames,
      };
    })
  );

  return res.json(result);
});

export default router;
