import { pgTable, serial, text, timestamp, pgEnum, integer, boolean, numeric } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { tournamentsTable } from "./tournaments";

export const categoryTypeEnum = pgEnum("category_type", [
  "open", "primera", "segunda", "tercera", "cuarta", "quinta", "sexta",
  "damas_a", "damas_b", "damas_c", "mixto_a", "mixto_b", "mixto_c", "custom"
]);

export const groupFormatEnum = pgEnum("group_format", ["round_robin", "short_cross"]);

export const categoryStatusEnum = pgEnum("category_status", ["pending", "active", "cancelled", "finished"]);

export const categoriesTable = pgTable("categories", {
  id: serial("id").primaryKey(),
  tournamentId: integer("tournament_id").notNull().references(() => tournamentsTable.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  type: categoryTypeEnum("type").notNull().default("custom"),
  isEnabled: boolean("is_enabled").notNull().default(true),
  groupFormat: groupFormatEnum("group_format").notNull().default("round_robin"),
  pairsPerGroup: integer("pairs_per_group").notNull().default(4),
  qualifiersPerGroup: integer("qualifiers_per_group").notNull().default(2),
  pointsWin: integer("points_win").notNull().default(2),
  pointsLoss: integer("points_loss").notNull().default(1),
  pointsWalkover: integer("points_walkover").notNull().default(0),
  hasBracket: boolean("has_bracket").notNull().default(true),
  allowManualFixture: boolean("allow_manual_fixture").notNull().default(false),
  status: categoryStatusEnum("status").notNull().default("pending"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),

  // Public registration fields
  isPublicRegistrationEnabled: boolean("is_public_registration_enabled").notNull().default(false),
  maxPairs: integer("max_pairs"),
  allowWaitlist: boolean("allow_waitlist").notNull().default(false),
  entryFee: numeric("entry_fee", { precision: 10, scale: 2 }),
  registrationVisibleOrder: integer("registration_visible_order").notNull().default(0),
});

export const insertCategorySchema = createInsertSchema(categoriesTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertCategory = z.infer<typeof insertCategorySchema>;
export type Category = typeof categoriesTable.$inferSelect;
