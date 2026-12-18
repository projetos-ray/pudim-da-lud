import { env } from "cloudflare:workers";

type RuntimeEnv = typeof env & { CASHIER_TOKEN?: string };

function isAuthorized(request: Request, runtime: RuntimeEnv) {
  const cookie = request.headers.get("cookie") ?? "";
  return Boolean(runtime.CASHIER_TOKEN && cookie.split(";").some((part) => part.trim() === `cashier_session=${runtime.CASHIER_TOKEN}`));
}

function unauthorized() {
  return Response.json({ error: "Acesso não autorizado." }, { status: 401 });
}

export async function GET(request: Request) {
  const runtime = env as RuntimeEnv;
  if (!isAuthorized(request, runtime)) return unauthorized();

  const result = await runtime.DB.prepare(
    `SELECT id, order_id AS orderId, date, flavor, ml, quantity, unit_price_cents AS unitPriceCents, observation,
            payment_method AS paymentMethod, due_date AS dueDate, created_at AS createdAt
     FROM sales ORDER BY created_at DESC, id DESC`,
  ).all();
  return Response.json({ sales: result.results });
}

export async function POST(request: Request) {
  const runtime = env as RuntimeEnv;
  if (!isAuthorized(request, runtime)) return unauthorized();

  type SaleInput = { id?: string; flavor?: string; ml?: number; quantity?: number; unitPriceCents?: number };
  const payload = (await request.json().catch(() => null)) as (SaleInput & {
    orderId?: string; items?: SaleInput[]; date?: string; observation?: string; paymentMethod?: string; dueDate?: string;
  }) | null;
  if (!payload || typeof payload !== "object") return Response.json({ error: "Dados da venda inválidos." }, { status: 400 });
  const observation = payload.observation?.trim() ?? "";
  const items = payload.items ?? [payload];
  const validItem = (item: SaleInput) => {
    if (!item || typeof item !== "object") return false;
    const validFlavor = ["Tradicional", "Chocolate 50% cacau", "Café", "Leite Ninho", "Pudim de Leite Ninho com Geleia de Maracujá", "Chocolate 100% cacau", "Pudim de Leite Ninho com Geleia de Frutas Vermelhas", "Pudim de Leite Ninho com Geleia de Morango", "Geleia de Frutas Vermelhas", "Geleia de Morango", "Geleia de Maracujá"].includes(item.flavor ?? "");
    const isJelly = ["Geleia de Frutas Vermelhas", "Geleia de Morango", "Geleia de Maracujá"].includes(item.flavor ?? "");
    return typeof item.id === "string" && item.id.length > 0 && item.id.length <= 100 && validFlavor && Number.isInteger(item.ml) && (isJelly ? item.ml === 0 : [150, 250, 500, 1100].includes(item.ml ?? 0)) && Number.isInteger(item.quantity) && (item.quantity ?? 0) >= 1 && Number.isInteger(item.unitPriceCents) && (item.unitPriceCents ?? -1) >= 0;
  };
  const validPayment = ["Pix", "Dinheiro", "Cartão", "Fiado"].includes(payload.paymentMethod ?? "");
  const dueDate = payload.paymentMethod === "Fiado" ? payload.dueDate ?? "" : "";
  const validDueDate = payload.paymentMethod !== "Fiado" || (/^\d{4}-\d{2}-\d{2}$/.test(dueDate) && dueDate >= (payload.date ?? ""));
  if (!/^\d{4}-\d{2}-\d{2}$/.test(payload.date ?? "") || !validPayment || !validDueDate || observation.length > 300 || !Array.isArray(items) || items.length < 1 || items.length > 50 || !items.every(validItem) || new Set(items.map((item) => item.id)).size !== items.length || (items.length > 1 && !payload.orderId) || (payload.orderId !== undefined && (typeof payload.orderId !== "string" || payload.orderId.length < 1 || payload.orderId.length > 100))) {
    return Response.json({ error: "Dados da venda inválidos." }, { status: 400 });
  }
  if (payload.orderId) {
    const existing = await runtime.DB.prepare("SELECT id FROM sales WHERE order_id = ? LIMIT 1").bind(payload.orderId).first();
    if (existing) return Response.json({ ok: true, alreadyRegistered: true }, { status: 201 });
  }
  const statements = items.map((item) => runtime.DB.prepare(
    `INSERT OR IGNORE INTO sales (id, order_id, date, flavor, ml, quantity, unit_price_cents, observation, payment_method, due_date)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
  ).bind(item.id, payload.orderId ?? null, payload.date, item.flavor, item.ml, item.quantity, item.unitPriceCents, observation, payload.paymentMethod, dueDate));
  await runtime.DB.batch(statements);
  return Response.json({ ok: true }, { status: 201 });
}

export async function PATCH(request: Request) {
  const runtime = env as RuntimeEnv;
  if (!isAuthorized(request, runtime)) return unauthorized();

  type EditInput = { id?: string; flavor?: string; ml?: number; quantity?: number; unitPriceCents?: number; paymentMethod?: string; dueDate?: string };
  const edit = (await request.json().catch(() => null)) as EditInput | null;
  if (!edit || typeof edit.id !== "string" || edit.id.length < 1 || edit.id.length > 100) return Response.json({ error: "Venda inválida." }, { status: 400 });
  const original = await runtime.DB.prepare(
    "SELECT id, order_id AS orderId, date, flavor, ml, payment_method AS paymentMethod FROM sales WHERE id = ?",
  ).bind(edit.id).first<{ id: string; orderId: string | null; date: string; flavor: string; ml: number; paymentMethod: string }>();
  if (!original) return Response.json({ error: "Venda não encontrada. Atualize o histórico." }, { status: 404 });

  const currentFlavors = ["Tradicional", "Chocolate 50% cacau", "Café", "Leite Ninho", "Pudim de Leite Ninho com Geleia de Maracujá", "Chocolate 100% cacau", "Pudim de Leite Ninho com Geleia de Frutas Vermelhas", "Pudim de Leite Ninho com Geleia de Morango"];
  const jellyFlavors = ["Geleia de Frutas Vermelhas", "Geleia de Morango", "Geleia de Maracujá"];
  const validProduct = (currentFlavors.includes(edit.flavor ?? "") && [150, 250, 500, 1100].includes(edit.ml ?? -1)) || (jellyFlavors.includes(edit.flavor ?? "") && edit.ml === 0) || (edit.flavor === original.flavor && edit.ml === original.ml);
  const validPayment = ["Pix", "Dinheiro", "Cartão", "Fiado"].includes(edit.paymentMethod ?? "") || (edit.paymentMethod === "Não informado" && original.paymentMethod === "Não informado");
  const dueDate = edit.paymentMethod === "Fiado" ? edit.dueDate ?? "" : "";
  if (!validProduct || !Number.isInteger(edit.quantity) || (edit.quantity ?? 0) < 1 || (edit.quantity ?? 0) > 10000 || !Number.isInteger(edit.unitPriceCents) || (edit.unitPriceCents ?? -1) < 0 || (edit.unitPriceCents ?? 0) > 100000000 || !validPayment || (edit.paymentMethod === "Fiado" && (!/^\d{4}-\d{2}-\d{2}$/.test(dueDate) || dueDate < original.date))) {
    return Response.json({ error: "Confira o produto, a quantidade e o pagamento." }, { status: 400 });
  }

  await runtime.DB.batch([
    runtime.DB.prepare("UPDATE sales SET flavor = ?, ml = ?, quantity = ?, unit_price_cents = ? WHERE id = ?")
      .bind(edit.flavor, edit.ml, edit.quantity, edit.unitPriceCents, edit.id),
    runtime.DB.prepare(original.orderId ? "UPDATE sales SET payment_method = ?, due_date = ? WHERE order_id = ?" : "UPDATE sales SET payment_method = ?, due_date = ? WHERE id = ?")
      .bind(edit.paymentMethod, dueDate, original.orderId ?? edit.id),
  ]);
  return Response.json({ ok: true });
}

export async function DELETE(request: Request) {
  const runtime = env as RuntimeEnv;
  if (!isAuthorized(request, runtime)) return unauthorized();
  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  const orderId = url.searchParams.get("orderId");
  if (!id && !orderId) return Response.json({ error: "Registro não informado." }, { status: 400 });
  await runtime.DB.prepare(orderId ? "DELETE FROM sales WHERE order_id = ?" : "DELETE FROM sales WHERE id = ?").bind(orderId ?? id).run();
  return Response.json({ ok: true });
}
