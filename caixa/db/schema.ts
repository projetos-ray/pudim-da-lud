import { sql } from "drizzle-orm";
import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const sales = sqliteTable("sales", {
  id: text("id").primaryKey(),
  date: text("date").notNull(),
  flavor: text("flavor").notNull(),
  ml: integer("ml").notNull(),
  quantity: integer("quantity").notNull(),
  unitPriceCents: integer("unit_price_cents").notNull(),
  observation: text("observation").notNull().default(""),
  paymentMethod: text("payment_method").notNull().default("Não informado"),
  dueDate: text("due_date").notNull().default(""),
  orderId: text("order_id"),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});

export const expenses = sqliteTable("expenses", {
  id: text("id").primaryKey(),
  date: text("date").notNull(),
  description: text("description").notNull(),
  amountCents: integer("amount_cents").notNull(),
  observation: text("observation").notNull().default(""),
  createdAt: text("created_at").notNull().default(sql`CURRENT_TIMESTAMP`),
});
