import { pgTable, serial, text, timestamp, pgEnum, integer, numeric } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { tournamentsTable } from "./tournaments";
import { categoriesTable } from "./categories";
import { usersTable } from "./users";

export const registrationStatusEnum = pgEnum("registration_status", [
  "pending",
  "approved",
  "rejected",
  "waitlist",
  "cancelled",
]);

export const registrationPaymentStatusEnum = pgEnum("registration_payment_status", [
  "pending",
  "under_review",
  "verified",
  "rejected",
  "not_required",
]);

export const registrationRequestsTable = pgTable("registration_requests", {
  id: serial("id").primaryKey(),
  tournamentId: integer("tournament_id").notNull().references(() => tournamentsTable.id, { onDelete: "cascade" }),
  categoryId: integer("category_id").notNull().references(() => categoriesTable.id, { onDelete: "cascade" }),
  pairName: text("pair_name"),
  player1Name: text("player1_name").notNull(),
  player1Phone: text("player1_phone").notNull(),
  player1Email: text("player1_email").notNull(),
  player2Name: text("player2_name").notNull(),
  player2Phone: text("player2_phone").notNull(),
  player2Email: text("player2_email").notNull(),
  notes: text("notes"),
  status: registrationStatusEnum("status").notNull().default("pending"),
  paymentStatus: registrationPaymentStatusEnum("payment_status").notNull().default("pending"),
  paymentAmount: numeric("payment_amount", { precision: 10, scale: 2 }),
  paymentVerifiedAt: timestamp("payment_verified_at"),
  paymentVerifiedBy: integer("payment_verified_by").references(() => usersTable.id),
  adminNotes: text("admin_notes"),
  approvedPairId: integer("approved_pair_id"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const proofReviewStatusEnum = pgEnum("proof_review_status", [
  "pending",
  "accepted",
  "rejected",
]);

export const registrationPaymentProofsTable = pgTable("registration_payment_proofs", {
  id: serial("id").primaryKey(),
  registrationRequestId: integer("registration_request_id").notNull().references(() => registrationRequestsTable.id, { onDelete: "cascade" }),
  fileUrl: text("file_url").notNull(),
  fileName: text("file_name").notNull(),
  fileType: text("file_type").notNull(),
  uploadedAt: timestamp("uploaded_at").notNull().defaultNow(),
  reviewedAt: timestamp("reviewed_at"),
  reviewedBy: integer("reviewed_by").references(() => usersTable.id),
  reviewStatus: proofReviewStatusEnum("review_status").notNull().default("pending"),
  reviewNotes: text("review_notes"),
});

export const insertRegistrationRequestSchema = createInsertSchema(registrationRequestsTable).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
  paymentVerifiedAt: true,
  paymentVerifiedBy: true,
  approvedPairId: true,
});
export type InsertRegistrationRequest = z.infer<typeof insertRegistrationRequestSchema>;
export type RegistrationRequest = typeof registrationRequestsTable.$inferSelect;

export const insertPaymentProofSchema = createInsertSchema(registrationPaymentProofsTable).omit({
  id: true,
  uploadedAt: true,
  reviewedAt: true,
  reviewedBy: true,
});
export type InsertPaymentProof = z.infer<typeof insertPaymentProofSchema>;
export type RegistrationPaymentProof = typeof registrationPaymentProofsTable.$inferSelect;
