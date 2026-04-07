import { pgTable, serial, timestamp, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { groupsTable } from "./groups";
import { pairsTable } from "./pairs";

export const standingsTable = pgTable("standings", {
  id: serial("id").primaryKey(),
  groupId: integer("group_id").notNull().references(() => groupsTable.id, { onDelete: "cascade" }),
  pairId: integer("pair_id").notNull().references(() => pairsTable.id, { onDelete: "cascade" }),
  position: integer("position").notNull().default(0),
  played: integer("played").notNull().default(0),
  won: integer("won").notNull().default(0),
  lost: integer("lost").notNull().default(0),
  setsFor: integer("sets_for").notNull().default(0),
  setsAgainst: integer("sets_against").notNull().default(0),
  gamesFor: integer("games_for").notNull().default(0),
  gamesAgainst: integer("games_against").notNull().default(0),
  points: integer("points").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertStandingSchema = createInsertSchema(standingsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertStanding = z.infer<typeof insertStandingSchema>;
export type Standing = typeof standingsTable.$inferSelect;
