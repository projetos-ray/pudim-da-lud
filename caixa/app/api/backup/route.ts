import { env } from "cloudflare:workers";

type RuntimeEnv = typeof env & { CASHIER_TOKEN?: string };
type SaleBackup = { id: string; orderId?: string | null; date: string; flavor: string; ml: number; quantity: number; unitPriceCents: number; observation?: string; paymentMethod: string; dueDate?: string; createdAt?: string };
type ExpenseBackup = { id: string; date: string; description: string; amountCents: number; observation?: string; createdAt?: string };

function authorized(request: Request, runtime: RuntimeEnv) {
  const cookie = request.headers.get("cookie") ?? "";
  return Boolean(runtime.CASHIER_TOKEN && cookie.split(";").some((part) => part.trim() === `cashier_session=${runtime.CASHIER_TOKEN}`));
}

function validDate(value: unknown) { return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value); }
function validSale(sale: SaleBackup) {
  const isJelly = ["Geleia de Frutas Vermelhas", "Geleia de Morango", "Geleia de Maracujá"].includes(sale.flavor);
  const validMeasure = Number.isInteger(sale.ml) && (isJelly ? sale.ml === 0 : sale.ml > 0);
  return sale && typeof sale.id === "string" && sale.id.length > 0 && sale.id.length <= 100 && (sale.orderId == null || (typeof sale.orderId === "string" && sale.orderId.length > 0 && sale.orderId.length <= 100)) && validDate(sale.date) && ["Tradicional", "Café", "Maracujá", "Chocolate", "Chocolate 50%", "Chocolate 50% cacau", "Chocolate 100% cacau", "Leite Ninho", "Ovomaltine", "Limão Siciliano", "Frutas Vermelhas", "Leite Ninho com Frutas Vermelhas", "Leite Ninho com Morango", "Leite Ninho com Geleia de Maracujá", "Pudim de Leite Ninho com Geleia de Maracujá", "Pudim de Leite Ninho com Geleia de Frutas Vermelhas", "Pudim de Leite Ninho com Geleia de Morango", "Geleia de Frutas Vermelhas", "Geleia de Morango", "Geleia de Maracujá", "Combo degustação"].includes(sale.flavor) && validMeasure && Number.isInteger(sale.quantity) && sale.quantity > 0 && Number.isInteger(sale.unitPriceCents) && sale.unitPriceCents >= 0 && ["Pix", "Dinheiro", "Cartão", "Fiado", "Não informado"].includes(sale.paymentMethod) && (sale.observation ?? "").length <= 300 && (sale.paymentMethod !== "Fiado" || validDate(sale.dueDate));
}
function validExpense(expense: ExpenseBackup) {
  return expense && typeof expense.id === "string" && expense.id.length > 0 && expense.id.length <= 100 && validDate(expense.date) && typeof expense.description === "string" && expense.description.trim().length > 0 && expense.description.length <= 100 && Number.isInteger(expense.amountCents) && expense.amountCents > 0 && (expense.observation ?? "").length <= 300;
}

export async function GET(request: Request) {
  const runtime = env as RuntimeEnv;
  if (!authorized(request, runtime)) return Response.json({ error: "Acesso não autorizado." }, { status: 401 });
  const [sales, expenses] = await Promise.all([
    runtime.DB.prepare(`SELECT id, order_id AS orderId, date, flavor, ml, quantity, unit_price_cents AS unitPriceCents, observation, payment_method AS paymentMethod, due_date AS dueDate, created_at AS createdAt FROM sales ORDER BY created_at`).all(),
    runtime.DB.prepare(`SELECT id, date, description, amount_cents AS amountCents, observation, created_at AS createdAt FROM expenses ORDER BY created_at`).all(),
  ]);
  const body = JSON.stringify({ app: "Caixa Pudim da Lud", version: 1, exportedAt: new Date().toISOString(), sales: sales.results, expenses: expenses.results }, null, 2);
  return new Response(body, { headers: { "content-type": "application/json; charset=utf-8", "content-disposition": `attachment; filename="backup-pudim-da-lud.json"` } });
}

export async function POST(request: Request) {
  const runtime = env as RuntimeEnv;
  if (!authorized(request, runtime)) return Response.json({ error: "Acesso não autorizado." }, { status: 401 });
  let payload: { app?: string; version?: number; sales?: SaleBackup[]; expenses?: ExpenseBackup[] };
  try { payload = await request.json(); } catch { return Response.json({ error: "Arquivo inválido." }, { status: 400 }); }
  if (payload.app !== "Caixa Pudim da Lud" || payload.version !== 1 || !Array.isArray(payload.sales) || !Array.isArray(payload.expenses) || payload.sales.length + payload.expenses.length > 5000 || !payload.sales.every(validSale) || !payload.expenses.every(validExpense)) return Response.json({ error: "Este arquivo não é um backup válido do caixa." }, { status: 400 });

  const statements = [
    ...payload.sales.map((sale) => runtime.DB.prepare(`INSERT OR IGNORE INTO sales (id, order_id, date, flavor, ml, quantity, unit_price_cents, observation, payment_method, due_date, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP))`).bind(sale.id, sale.orderId ?? null, sale.date, sale.flavor, sale.ml, sale.quantity, sale.unitPriceCents, sale.observation?.trim() ?? "", sale.paymentMethod, sale.paymentMethod === "Fiado" ? sale.dueDate ?? "" : "", sale.createdAt ?? null)),
    ...payload.expenses.map((expense) => runtime.DB.prepare(`INSERT OR IGNORE INTO expenses (id, date, description, amount_cents, observation, created_at) VALUES (?, ?, ?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP))`).bind(expense.id, expense.date, expense.description.trim(), expense.amountCents, expense.observation?.trim() ?? "", expense.createdAt ?? null)),
  ];
  let imported = 0;
  for (let index = 0; index < statements.length; index += 100) {
    const results = await runtime.DB.batch(statements.slice(index, index + 100));
    imported += results.reduce((sum, result) => sum + Number(result.meta.changes ?? 0), 0);
  }
  return Response.json({ ok: true, imported });
}
