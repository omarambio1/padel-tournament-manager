import { pgTable, serial, text, timestamp, pgEnum, integer, jsonb, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { categoriesTable } from "./categories";
import { pairsTable } from "./pairs";

export const bracketStatusEnum = pgEnum("bracket_status", ["pending", "in_progress", "finished"]);

export const bracketsTable = pgTable("brackets", {
  id: serial("id").primaryKey(),
  categoryId: integer("category_id").notNull().references(() => categoriesTable.id, { onDelete: "cascade" }).unique(),
  status: bracketStatusEnum("status").notNull().default("pending"),
  includeThirdPlace: boolean("include_third_place").notNull().default(false),
  championId: integer("champion_id").references(() => pairsTable.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const bracketMatchStatusEnum = pgEnum("bracket_match_status", ["pending", "in_progress", "finished", "walkover"]);

export const bracketMatchesTable = pgTable("bracket_matches", {
  id: serial("id").primaryKey(),
  bracketId: integer("bracket_id").notNull().references(() => bracketsTable.id, { onDelete: "cascade" }),
  round: integer("round").notNull(),
  matchNumber: integer("match_number").notNull(),
  pair1Id: integer("pair1_id").references(() => pairsTable.id, { onDelete: "set null" }),
  pair2Id: integer("pair2_id").references(() => pairsTable.id, { onDelete: "set null" }),
  status: bracketMatchStatusEnum("status").notNull().default("pending"),
  winnerId: integer("winner_id").references(() => pairsTable.id, { onDelete: "set null" }),
  score: text("score"),
  sets: jsonb("sets").notNull().default([]),
  nextMatchId: integer("next_match_id"),
  roundName: text("round_name"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertBracketSchema = createInsertSchema(bracketsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertBracket = z.infer<typeof insertBracketSchema>;
export type Bracket = typeof bracketsTable.$inferSelect;

export const insertBracketMatchSchema = createInsertSchema(bracketMatchesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertBracketMatch = z.infer<typeof insertBracketMatchSchema>;
export type BracketMatch = typeof bracketMatchesTable.$inferSelect;
