import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { hashPassword, verifyPassword } from "../lib/auth";
import { LoginBody } from "@workspace/api-zod";

const router = Router();

router.post("/login", async (req, res) => {
  const parsed = LoginBody.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: "Invalid request body" });
  }

  const { username, password } = parsed.data;
  const users = await db.select().from(usersTable).where(eq(usersTable.username, username)).limit(1);

  if (users.length === 0 || !verifyPassword(password, users[0].passwordHash)) {
    return res.status(401).json({ error: "Invalid credentials" });
  }

  const user = users[0];
  (req.session as any).userId = user.id;
  (req.session as any).userRole = user.role;

  return res.json({
    user: { id: user.id, username: user.username, role: user.role, name: user.name },
  });
});

router.post("/logout", (req, res) => {
  req.session.destroy(() => {
    res.json({ success: true });
  });
});

router.get("/me", async (req, res) => {
  const userId = (req.session as any).userId;
  if (!userId) {
    return res.status(401).json({ error: "Not authenticated" });
  }

  const users = await db.select().from(usersTable).where(eq(usersTable.id, userId)).limit(1);
  if (users.length === 0) {
    return res.status(401).json({ error: "User not found" });
  }

  const user = users[0];
  return res.json({ id: user.id, username: user.username, role: user.role, name: user.name });
});

export default router;
