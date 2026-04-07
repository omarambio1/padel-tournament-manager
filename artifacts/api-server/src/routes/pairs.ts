import { Router } from "express";
import { db } from "@workspace/db";
import { pairsTable, categoriesTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { CreatePairBody, UpdatePairBody } from "@workspace/api-zod";

const router = Router({ mergeParams: true });

router.get("/", async (req, res) => {
  const categoryId = parseInt(req.params.categoryId, 10);
  if (isNaN(categoryId)) return res.status(400).json({ error: "Invalid category ID" });

  const pairs = await db.select().from(pairsTable).where(eq(pairsTable.categoryId, categoryId)).orderBy(pairsTable.createdAt);

  return res.json(pairs.map((p) => ({ ...p, createdAt: p.createdAt.toISOString() })));
});

router.post("/", async (req, res) => {
  const categoryId = parseInt(req.params.categoryId, 10);
  if (isNaN(categoryId)) return res.status(400).json({ error: "Invalid category ID" });

  const parsed = CreatePairBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request body", details: parsed.error.issues });
  }

  const data = parsed.data;
  const inserted = await db
    .insert(pairsTable)
    .values({
      categoryId,
      name: data.name,
      player1Name: data.player1Name,
      player2Name: data.player2Name,
      phone: data.phone ?? null,
      email: data.email ?? null,
      notes: data.notes ?? null,
      seed: data.seed ?? null,
      registrationStatus: "confirmed",
    })
    .returning();

  // Update category status to active if pending
  const cat = await db.select().from(categoriesTable).where(eq(categoriesTable.id, categoryId)).limit(1);
  if (cat.length > 0 && cat[0].status === "pending") {
    await db.update(categoriesTable).set({ status: "active", updatedAt: new Date() }).where(eq(categoriesTable.id, categoryId));
  }

  const p = inserted[0];
  return res.status(201).json({ ...p, createdAt: p.createdAt.toISOString() });
});

router.put("/:id", async (req, res) => {
  const categoryId = parseInt(req.params.categoryId, 10);
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

  const parsed = UpdatePairBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request body", details: parsed.error.issues });
  }

  const data = parsed.data;
  const updateData: Record<string, unknown> = { updatedAt: new Date() };
  if (data.name !== undefined) updateData.name = data.name;
  if (data.player1Name !== undefined) updateData.player1Name = data.player1Name;
  if (data.player2Name !== undefined) updateData.player2Name = data.player2Name;
  if (data.phone !== undefined) updateData.phone = data.phone;
  if (data.email !== undefined) updateData.email = data.email;
  if (data.notes !== undefined) updateData.notes = data.notes;
  if (data.registrationStatus !== undefined) updateData.registrationStatus = data.registrationStatus;
  if (data.seed !== undefined) updateData.seed = data.seed;

  const updated = await db
    .update(pairsTable)
    .set(updateData)
    .where(and(eq(pairsTable.id, id), eq(pairsTable.categoryId, categoryId)))
    .returning();

  if (updated.length === 0) return res.status(404).json({ error: "Pair not found" });

  const p = updated[0];
  return res.json({ ...p, createdAt: p.createdAt.toISOString() });
});

router.delete("/:id", async (req, res) => {
  const categoryId = parseInt(req.params.categoryId, 10);
  const id = parseInt(req.params.id, 10);
  if (isNaN(id)) return res.status(400).json({ error: "Invalid ID" });

  await db.delete(pairsTable).where(and(eq(pairsTable.id, id), eq(pairsTable.categoryId, categoryId)));
  return res.status(204).send();
});

export default router;
