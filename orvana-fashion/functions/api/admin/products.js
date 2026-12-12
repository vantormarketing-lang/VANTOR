import { database, json, body, requireAdmin, slugify } from "../../_lib/db.js";

export async function onRequestGet({ request, env }) {
  if (!requireAdmin(request, env)) return json({ ok: false, error: "unauthorized" }, 401);
  try {
    const sql = database(env);
    const rows = await sql`
      SELECT p.*, b.name AS brand_name FROM public.products p
      JOIN public.brands b ON b.id=p.brand_id ORDER BY p.created_at DESC
    `;
    return json({ ok: true, products: rows });
  } catch { return json({ ok: false, error: "database_unavailable" }, 503); }
}

export async function onRequestPost({ request, env }) {
  if (!requireAdmin(request, env)) return json({ ok: false, error: "unauthorized" }, 401);
  const d = await body(request);
  if (!d?.brand_id || !d?.name || !d?.category || !Number.isFinite(Number(d.price))) return json({ ok: false, error: "invalid_payload" }, 400);
  try {
    const sql = database(env);
    const rows = await sql`
      INSERT INTO public.products
        (brand_id, slug, name, description, category, audience, price, compare_at_price,
         images, colors, sizes, stock, status, featured)
      VALUES
        (${d.brand_id}::uuid, ${slugify(d.slug || d.name)}, ${String(d.name).trim()},
         ${String(d.description || "").trim()}, ${String(d.category)}, ${String(d.audience || "unisex")},
         ${Number(d.price)}, ${d.compare_at_price ? Number(d.compare_at_price) : null},
         ${JSON.stringify(Array.isArray(d.images) ? d.images : [])}::jsonb,
         ${JSON.stringify(Array.isArray(d.colors) ? d.colors : [])}::jsonb,
         ${JSON.stringify(Array.isArray(d.sizes) ? d.sizes : [])}::jsonb,
         ${Math.max(0, Math.floor(Number(d.stock) || 0))}, ${d.status === "active" ? "active" : "draft"},
         ${Boolean(d.featured)}) RETURNING *
    `;
    return json({ ok: true, product: rows[0] }, 201);
  } catch { return json({ ok: false, error: "product_create_failed", message: "تعذر إضافة المنتج. راجع البراند والبيانات." }, 400); }
}

export async function onRequestPatch({ request, env }) {
  if (!requireAdmin(request, env)) return json({ ok: false, error: "unauthorized" }, 401);
  const d = await body(request);
  if (!d?.id || !d?.name || !d?.brand_id) return json({ ok: false, error: "invalid_payload" }, 400);
  try {
    const sql = database(env);
    const rows = await sql`
      UPDATE public.products SET brand_id=${d.brand_id}::uuid, slug=${slugify(d.slug || d.name)},
        name=${String(d.name).trim()}, description=${String(d.description || "").trim()},
        category=${String(d.category || "ملابس")}, audience=${String(d.audience || "unisex")},
        price=${Number(d.price)}, compare_at_price=${d.compare_at_price ? Number(d.compare_at_price) : null},
        images=${JSON.stringify(Array.isArray(d.images) ? d.images : [])}::jsonb,
        colors=${JSON.stringify(Array.isArray(d.colors) ? d.colors : [])}::jsonb,
        sizes=${JSON.stringify(Array.isArray(d.sizes) ? d.sizes : [])}::jsonb,
        stock=${Math.max(0, Math.floor(Number(d.stock) || 0))},
        status=${["active","draft","archived"].includes(d.status) ? d.status : "draft"},
        featured=${Boolean(d.featured)}
      WHERE id=${d.id}::uuid RETURNING *
    `;
    return rows.length ? json({ ok: true, product: rows[0] }) : json({ ok: false, error: "not_found" }, 404);
  } catch { return json({ ok: false, error: "product_update_failed" }, 400); }
}

export async function onRequestDelete({ request, env }) {
  if (!requireAdmin(request, env)) return json({ ok: false, error: "unauthorized" }, 401);
  const id = new URL(request.url).searchParams.get("id");
  if (!id) return json({ ok: false, error: "id_required" }, 400);
  try {
    const sql = database(env);
    await sql`DELETE FROM public.products WHERE id=${id}::uuid`;
    return json({ ok: true });
  } catch { return json({ ok: false, error: "product_delete_failed" }, 400); }
}
