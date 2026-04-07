import { pgTable, serial, text, boolean, timestamp } from "drizzle-orm/pg-core";

export const adminPaymentSettingsTable = pgTable("admin_payment_settings", {
  id: serial("id").primaryKey(),
  bankAccountEnabled: boolean("bank_account_enabled").notNull().default(false),
  bankName: text("bank_name"),
  accountType: text("account_type"),
  accountNumber: text("account_number"),
  accountHolderName: text("account_holder_name"),
  accountHolderRut: text("account_holder_rut"),
  transferEmail: text("transfer_email"),
  transferPhone: text("transfer_phone"),
  transferInstructions: text("transfer_instructions"),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export type AdminPaymentSettings = typeof adminPaymentSettingsTable.$inferSelect;
