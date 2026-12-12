import { database, json, body } from "../_lib/db.js";

export async function onRequestPost({ request, env }) {
  const d = await body(request);
  const items = Array.isArray(d?.items) ? d.items : [];
  const customer = d?.customer || {};
  const address = d?.shipping_address || {};
  if (!items.length || items.length > 30 || !customer.name || !customer.phone ||
      !address.city || !address.details) {
    return json({ ok: false, error: "invalid_order", message: "يرجى إدخال بيانات العميل والعنوان والمنتجات." }, 400);
  }
  const cleanItems = items.map(x => ({
    product_id: String(x.product_id || ""),
    quantity: Math.max(1, Math.min(20, Math.floor(Number(x.quantity) || 1))),
    selected_size: String(x.selected_size || "").slice(0, 20),
    selected_color: String(x.selected_color || "").slice(0, 40)
  }));
  if (cleanItems.some(x => !/^[0-9a-f-]{36}$/i.test(x.product_id))) {
    return json({ ok: false, error: "invalid_product" }, 400);
  }
  try {
    const sql = database(env);
    const rows = await sql`
      WITH requested AS (
        SELECT (item->>'product_id')::uuid AS product_id,
               (item->>'quantity')::integer AS quantity,
               item->>'selected_size' AS selected_size,
               item->>'selected_color' AS selected_color
        FROM jsonb_array_elements(${JSON.stringify(cleanItems)}::jsonb) AS x(item)
      ),
      valid AS (
        SELECT p.id, p.name, p.price, p.stock, b.name AS brand_name,
               r.quantity, r.selected_size, r.selected_color
        FROM requested r
        JOIN public.products p ON p.id = r.product_id
        JOIN public.brands b ON b.id = p.brand_id
        WHERE p.status = 'active' AND b.status = 'active' AND p.stock >= r.quantity
      ),
      totals AS (
        SELECT COALESCE(SUM(price * quantity), 0) AS subtotal,
               COUNT(*) AS valid_count
        FROM valid
      ),
      customer_row AS (
        INSERT INTO public.customers (name, email, phone)
        SELECT ${String(customer.name).trim().slice(0,120)},
               ${String(customer.email || "").trim().slice(0,254)},
               ${String(customer.phone).trim().slice(0,40)}
        WHERE (SELECT valid_count FROM totals) = (SELECT COUNT(*) FROM requested)
        RETURNING id
      ),
      new_order AS (
        INSERT INTO public.orders
          (customer_id, status, payment_method, payment_status, subtotal, shipping_fee, total, shipping_address, notes)
        SELECT (SELECT id FROM customer_row), 'pending', 'cash_on_delivery', 'pending',
               totals.subtotal, 50, totals.subtotal + 50,
               ${JSON.stringify({city:String(address.city).slice(0,100),details:String(address.details).slice(0,500),landmark:String(address.landmark||"").slice(0,200)})}::jsonb,
               ${String(d.notes || "").slice(0,500)}
        FROM totals WHERE totals.valid_count = (SELECT COUNT(*) FROM requested)
        RETURNING id, order_number, subtotal, shipping_fee, total
      ),
      inserted_items AS (
        INSERT INTO public.order_items
          (order_id, product_id, brand_name, product_name, unit_price, quantity, selected_size, selected_color)
        SELECT (SELECT id FROM new_order), valid.id, valid.brand_name, valid.name,
               valid.price, valid.quantity, valid.selected_size, valid.selected_color
        FROM valid WHERE EXISTS (SELECT 1 FROM new_order)
        RETURNING id
      ),
      updated_stock AS (
        UPDATE public.products p SET stock = p.stock - valid.quantity
        FROM valid WHERE p.id = valid.id AND EXISTS (SELECT 1 FROM new_order)
        RETURNING p.id
      )
      SELECT order_number, subtotal, shipping_fee, total FROM new_order
    `;
    if (!rows.length) return json({ ok: false, error: "stock_or_product_unavailable", message: "أحد المنتجات لم يعد متاحاً بالكمية المطلوبة. حدّث السلة وحاول مرة أخرى." }, 409);
    return json({ ok: true, order: rows[0], message: "تم استلام طلبك بنجاح." }, 201);
  } catch {
    return json({ ok: false, error: "order_failed", message: "تعذر إتمام الطلب حالياً." }, 503);
  }
}
