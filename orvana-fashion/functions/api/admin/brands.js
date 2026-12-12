import { database, json, body, requireAdmin, slugify } from "../../_lib/db.js";

export async function onRequestGet({ request, env }) {
  if (!requireAdmin(request, env)) return json({ ok: false, error: "unauthorized" }, 401);
  try {
    const sql = database(env);
    const rows = await sql`SELECT * FROM public.brands ORDER BY created_at DESC`;
    return json({ ok: true, brands: rows });
  } catch { return json({ ok: false, error: "database_unavailable" }, 503); }
}

export async function onRequestPost({ request, env }) {
  if (!requireAdmin(request, env)) return json({ ok: false, error: "unauthorized" }, 401);
  const data = await body(request);
  if (!data?.name) return json({ ok: false, error: "brand_name_required" }, 400);
  try {
    const sql = database(env);
    const slug = slugify(data.slug || data.name);
    const rows = await sql`
      INSERT INTO public.brands (name, slug, description, logo_url, cover_url, status)
      VALUES (${String(data.name).trim()}, ${slug}, ${String(data.description || "").trim()},
              ${String(data.logo_url || "").trim()}, ${String(data.cover_url || "").trim()},
              ${data.status === "draft" ? "draft" : "active"})
      RETURNING *
    `;
    return json({ ok: true, brand: rows[0] }, 201);
  } catch (error) {
    return json({ ok: false, error: "brand_create_failed", message: "تعذر إضافة البراند. تأكد أن الاسم أو الرابط غير مكرر." }, 409);
  }
}

export async function onRequestPatch({ request, env }) {
  if (!requireAdmin(request, env)) return json({ ok: false, error: "unauthorized" }, 401);
  const data = await body(request);
  if (!data?.id || !data?.name) return json({ ok: false, error: "invalid_payload" }, 400);
  try {
    const sql = database(env);
    const rows = await sql`
      UPDATE public.brands SET name=${String(data.name).trim()},
        slug=${slugify(data.slug || data.name)}, description=${String(data.description || "").trim()},
        logo_url=${String(data.logo_url || "").trim()}, cover_url=${String(data.cover_url || "").trim()},
        status=${["active","draft","suspended"].includes(data.status) ? data.status : "draft"}
      WHERE id=${data.id}::uuid RETURNING *
    `;
    return rows.length ? json({ ok: true, brand: rows[0] }) : json({ ok: false, error: "not_found" }, 404);
  } catch { return json({ ok: false, error: "brand_update_failed" }, 400); }
}

export async function onRequestDelete({ request, env }) {
  if (!requireAdmin(request, env)) return json({ ok: false, error: "unauthorized" }, 401);
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return json({ ok: false, error: "id_required" }, 400);
  try {
    const sql = database(env);
    await sql`DELETE FROM public.brands WHERE id=${id}::uuid`;
    return json({ ok: true });
  } catch { return json({ ok: false, error: "brand_delete_failed" }, 400); }
}
