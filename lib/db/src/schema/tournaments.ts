import { pgTable, serial, text, timestamp, pgEnum, date, boolean } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const tournamentStatusEnum = pgEnum("tournament_status", ["draft", "registration", "in_progress", "finished"]);

export const tournamentsTable = pgTable("tournaments", {
  id: serial("id").primaryKey(),
  name: text("name").notNull(),
  venue: text("venue"),
  startDate: date("start_date"),
  endDate: date("end_date"),
  status: tournamentStatusEnum("status").notNull().default("draft"),
  description: text("description"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),

  // Public registration config
  slug: text("slug").unique(),
  publicRegistrationEnabled: boolean("public_registration_enabled").notNull().default(false),
  registrationOpenAt: timestamp("registration_open_at"),
  registrationCloseAt: timestamp("registration_close_at"),
  registrationInstructions: text("registration_instructions"),

  // Payment config mode: use admin global account or tournament-specific account
  paymentConfigMode: text("payment_config_mode").notNull().default("custom_tournament_account"),

  // Bank transfer config
  bankAccountEnabled: boolean("bank_account_enabled").notNull().default(false),
  bankName: text("bank_name"),
  accountType: text("account_type"),
  accountNumber: text("account_number"),
  accountHolderName: text("account_holder_name"),
  accountHolderRut: text("account_holder_rut"),
  transferEmail: text("transfer_email"),
  transferPhone: text("transfer_phone"),
  transferInstructions: text("transfer_instructions"),
});

export const insertTournamentSchema = createInsertSchema(tournamentsTable).omit({ id: true, createdAt: true, updatedAt: true });
export type InsertTournament = z.infer<typeof insertTournamentSchema>;
export type Tournament = typeof tournamentsTable.$inferSelect;
