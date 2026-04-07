import { pgTable, serial, text, timestamp, pgEnum, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { categoriesTable } from "./categories";

export const pairRegistrationStatusEnum = pgEnum("pair_registration_status", ["pending", "confirmed", "cancelled"]);

export const pairsTable = pgTable("pairs", {
  id: serial("id").primaryKey(),
  categoryId: integer("category_id").notNull().references(() => categoriesTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  player1Name: text("player1_name").notNull(),
  player2Name: text("player2_name").notNull(),
  phone: text("phone"),
  email: text("email"),
  notes: text("notes"),
  registrationStatus: pairRegistrationStatusEnum("registration_status").notNull().default("confirmed"),
  seed: integer("seed"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const insertPairSchema = createInsertSchema(pairsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertPair = z.infer<typeof insertPairSchema>;
export type Pair = typeof pairsTable.$inferSelect;
