import { database, json } from "../_lib/db.js";

export async function onRequestGet({ env }) {
  try {
    const sql = database(env);
    const rows = await sql`
      SELECT p.id, p.slug, p.name, p.description, p.category, p.audience,
             p.price, p.compare_at_price, p.currency, p.images, p.colors,
             p.sizes, p.stock, p.featured, b.slug AS brand_slug,
             b.name AS brand_name, b.logo_url AS brand_logo
      FROM public.products p
      JOIN public.brands b ON b.id = p.brand_id
      WHERE p.status = 'active' AND b.status = 'active'
      ORDER BY p.featured DESC, p.created_at DESC
    `;
    const brands = await sql`
      SELECT id, slug, name, description, logo_url, cover_url
      FROM public.brands WHERE status = 'active' ORDER BY name
    `;
    return json({ ok: true, brands, products: rows });
  } catch (error) {
    return json({ ok: false, error: "catalog_unavailable", message: "كتالوج ORVANA غير متاح مؤقتاً." }, 503);
  }
}
