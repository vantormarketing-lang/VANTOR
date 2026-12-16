import { database, json, body, requireAdmin } from "../../_lib/db.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const ORDER_STATUSES = ["pending", "confirmed", "processing", "shipped", "delivered", "cancelled", "refunded"];
const APPLICATION_STATUSES = ["pending", "reviewed", "rejected"];

export async function onRequestGet({ request, env }) {
  if (!requireAdmin(request, env)) return json({ ok: false, error: "unauthorized" }, 401);
  try {
    const sql = database(env);
    const [orders, applications] = await Promise.all([
      sql`
        SELECT o.id, o.order_number, o.status, o.payment_method, o.payment_status,
               o.subtotal, o.shipping_fee, o.total, o.shipping_address, o.notes, o.created_at,
               c.name AS customer_name, c.phone AS customer_phone, c.email AS customer_email,
               COALESCE(
                 json_agg(json_build_object(
                   'name', oi.product_name, 'brand', oi.brand_name, 'quantity', oi.quantity,
                   'price', oi.unit_price, 'size', oi.selected_size, 'color', oi.selected_color
                 )) FILTER (WHERE oi.id IS NOT NULL), '[]'::json
               ) AS items
        FROM public.orders o
        LEFT JOIN public.customers c ON c.id = o.customer_id
        LEFT JOIN public.order_items oi ON oi.order_id = o.id
        GROUP BY o.id, c.name, c.phone, c.email
        ORDER BY o.created_at DESC
        LIMIT 100
      `,
      sql`
        SELECT id, brand_name, contact_name, email, phone, website, notes, status, created_at
        FROM public.brand_applications
        ORDER BY created_at DESC
        LIMIT 100
      `
    ]);
    return json({ ok: true, orders, applications });
  } catch {
    return json({ ok: false, error: "operations_unavailable", message: "تعذر تحميل الطلبات وطلبات البراندات." }, 503);
  }
}

export async function onRequestPatch({ request, env }) {
  if (!requireAdmin(request, env)) return json({ ok: false, error: "unauthorized" }, 401);
  const d = await body(request);
  if (!d?.id || !UUID.test(String(d.id))) return json({ ok: false, error: "invalid_id" }, 400);

  try {
    const sql = database(env);
    if (d.type === "order" && ORDER_STATUSES.includes(d.status)) {
      const rows = await sql`
        UPDATE public.orders SET status = ${d.status}
        WHERE id = ${d.id}::uuid
        RETURNING id, order_number, status
      `;
      return rows.length ? json({ ok: true, record: rows[0] }) : json({ ok: false, error: "not_found" }, 404);
    }
    if (d.type === "application" && APPLICATION_STATUSES.includes(d.status)) {
      const rows = await sql`
        UPDATE public.brand_applications SET status = ${d.status}
        WHERE id = ${d.id}::uuid
        RETURNING id, brand_name, status
      `;
      return rows.length ? json({ ok: true, record: rows[0] }) : json({ ok: false, error: "not_found" }, 404);
    }
    return json({ ok: false, error: "invalid_status" }, 400);
  } catch {
    return json({ ok: false, error: "status_update_failed", message: "تعذر تحديث الحالة." }, 400);
  }
}
