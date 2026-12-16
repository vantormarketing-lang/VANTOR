import { neon } from "@neondatabase/serverless";

export function database(env) {
  if (!env.DATABASE_URL) throw new Error("DATABASE_URL is not configured");
  return neon(env.DATABASE_URL);
}

export function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }
  });
}

export async function body(request) {
  try { return await request.json(); } catch { return null; }
}

export function requireAdmin(request, env) {
  const expected = env.ADMIN_API_KEY;
  const supplied = (request.headers.get("authorization") || "").replace(/^Bearer\s+/i, "");
  if (!expected || supplied.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) diff |= expected.charCodeAt(i) ^ supplied.charCodeAt(i);
  return diff === 0;
}

export function slugify(value) {
  return String(value || "").trim().toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
}

export async function requireAdmin(request,env){return Boolean(await requirePlatformAdmin(request,env));}
