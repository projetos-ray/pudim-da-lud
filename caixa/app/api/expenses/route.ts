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
    `SELECT id, date, description, amount_cents AS amountCents, observation, created_at AS createdAt
     FROM expenses ORDER BY created_at DESC, id DESC`,
  ).all();
  return Response.json({ expenses: result.results });
}

export async function POST(request: Request) {
  const runtime = env as RuntimeEnv;
  if (!isAuthorized(request, runtime)) return unauthorized();
  const payload = (await request.json()) as { id?: string; date?: string; description?: string; amountCents?: number; observation?: string };
  const description = payload.description?.trim() ?? "";
  const observation = payload.observation?.trim() ?? "";
  if (!payload.id || !/^\d{4}-\d{2}-\d{2}$/.test(payload.date ?? "") || !description || description.length > 100 || observation.length > 300 || !Number.isInteger(payload.amountCents) || (payload.amountCents ?? 0) <= 0) {
    return Response.json({ error: "Dados do gasto inválidos." }, { status: 400 });
  }
  await runtime.DB.prepare(
    `INSERT INTO expenses (id, date, description, amount_cents, observation) VALUES (?, ?, ?, ?, ?)`,
  ).bind(payload.id, payload.date, description, payload.amountCents, observation).run();
  return Response.json({ ok: true }, { status: 201 });
}

export async function DELETE(request: Request) {
  const runtime = env as RuntimeEnv;
  if (!isAuthorized(request, runtime)) return unauthorized();
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return Response.json({ error: "Registro não informado." }, { status: 400 });
  await runtime.DB.prepare("DELETE FROM expenses WHERE id = ?").bind(id).run();
  return Response.json({ ok: true });
}
