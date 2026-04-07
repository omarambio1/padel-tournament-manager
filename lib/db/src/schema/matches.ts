import { pgTable, serial, text, timestamp, pgEnum, integer, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { categoriesTable } from "./categories";
import { groupsTable } from "./groups";
import { pairsTable } from "./pairs";

export const matchPhaseEnum = pgEnum("match_phase", ["group", "bracket"]);
export const matchStatusEnum = pgEnum("match_status", ["pending", "in_progress", "finished", "walkover"]);

export const matchesTable = pgTable("matches", {
  id: serial("id").primaryKey(),
  categoryId: integer("category_id").notNull().references(() => categoriesTable.id, { onDelete: "cascade" }),
  groupId: integer("group_id").references(() => groupsTable.id, { onDelete: "set null" }),
  phase: matchPhaseEnum("phase").notNull().default("group"),
  pair1Id: integer("pair1_id").references(() => pairsTable.id, { onDelete: "set null" }),
  pair2Id: integer("pair2_id").references(() => pairsTable.id, { onDelete: "set null" }),
  status: matchStatusEnum("status").notNull().default("pending"),
  winnerId: integer("winner_id").references(() => pairsTable.id, { onDelete: "set null" }),
  score: text("score"),
  sets: jsonb("sets").notNull().default([]),
  round: integer("round"),
  matchNumber: integer("match_number"),
  scheduledAt: timestamp("scheduled_at"),
  playedAt: timestamp("played_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertMatchSchema = createInsertSchema(matchesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertMatch = z.infer<typeof insertMatchSchema>;
export type Match = typeof matchesTable.$inferSelect;
