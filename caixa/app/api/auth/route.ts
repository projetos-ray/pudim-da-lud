import { env } from "cloudflare:workers";

type RuntimeEnv = typeof env & { CASHIER_PIN?: string; CASHIER_TOKEN?: string };

export async function POST(request: Request) {
  const runtime = env as RuntimeEnv;
  const payload = (await request.json()) as { pin?: string };
  if (!runtime.CASHIER_PIN || !runtime.CASHIER_TOKEN || payload.pin !== runtime.CASHIER_PIN) {
    return Response.json({ error: "Código incorreto." }, { status: 401 });
  }

  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: {
      "content-type": "application/json",
      "set-cookie": `cashier_session=${runtime.CASHIER_TOKEN}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=2592000`,
    },
  });
}

export async function DELETE() {
  return new Response(JSON.stringify({ ok: true }), {
    status: 200,
    headers: {
      "content-type": "application/json",
      "set-cookie": "cashier_session=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0",
    },
  });
}
