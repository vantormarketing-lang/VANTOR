import { database, json, body } from "../_lib/db.js";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export async function onRequestPost({ request, env }) {
  const d = await body(request);
  const items = Array.isArray(d?.items) ? d.items : [];
  const customer = d?.customer && typeof d.customer === "object" ? d.customer : {};
  const address = d?.shipping_address && typeof d.shipping_address === "object" ? d.shipping_address : {};

  const name = String(customer.name || "").trim();
  const phone = String(customer.phone || "").trim();
  const email = String(customer.email || "").trim().toLowerCase();
  const city = String(address.city || "").trim();
  const details = String(address.details || "").trim();
  const landmark = String(address.landmark || "").trim();
  const notes = String(d?.notes || "").trim();

  if (!items.length || items.length > 30 || name.length < 2 || name.length > 120 ||
      phone.length < 7 || phone.length > 40 || email.length > 254 ||
      (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) ||
      !city || city.length > 100 || !details || details.length > 500 ||
      landmark.length > 200 || notes.length > 500) {
    return json({ ok: false, error: "invalid_order", message: "يرجى مراجعة بيانات العميل والعنوان والمنتجات." }, 400);
  }

  const cleanItems = items.map(item => ({
    product_id: String(item?.product_id || ""),
    quantity: Number(item?.quantity),
    selected_size: String(item?.selected_size || "").trim().slice(0, 20),
    selected_color: String(item?.selected_color || "").trim().slice(0, 40)
  }));

  if (cleanItems.some(item => !UUID.test(item.product_id) ||
      !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 10)) {
    return json({ ok: false, error: "invalid_items", message: "يوجد منتج أو كمية غير صالحة في السلة." }, 400);
  }

  try {
    const sql = database(env);
    const rows = await sql`
      WITH order_lock AS MATERIALIZED (
        SELECT pg_advisory_xact_lock(731904221)
      ),
      requested AS MATERIALIZED (
        SELECT (item->>'product_id')::uuid AS product_id,
               (item->>'quantity')::integer AS quantity,
               item->>'selected_size' AS selected_size,
               item->>'selected_color' AS selected_color
        FROM jsonb_array_elements(${JSON.stringify(cleanItems)}::jsonb) AS x(item)
        CROSS JOIN order_lock
      ),
      product_totals AS MATERIALIZED (
        SELECT product_id, SUM(quantity)::integer AS quantity
        FROM requested
        GROUP BY product_id
      ),
      valid_products AS MATERIALIZED (
        SELECT p.id, p.name, p.price, b.name AS brand_name
        FROM product_totals pt
        JOIN public.products p ON p.id = pt.product_id
        JOIN public.brands b ON b.id = p.brand_id
        WHERE p.status = 'active'
          AND b.status = 'active'
          AND p.stock >= pt.quantity
      ),
      totals AS (
        SELECT COALESCE(SUM(vp.price * r.quantity), 0) AS subtotal,
               COUNT(DISTINCT r.product_id) AS valid_count
        FROM requested r
        JOIN valid_products vp ON vp.id = r.product_id
      ),
      customer_row AS (
        INSERT INTO public.customers (name, email, phone)
        SELECT ${name}, ${email}, ${phone}
        WHERE (SELECT valid_count FROM totals) = (SELECT COUNT(*) FROM product_totals)
        RETURNING id
      ),
      new_order AS (
        INSERT INTO public.orders
          (customer_id, status, payment_method, payment_status, subtotal, shipping_fee, total, shipping_address, notes)
        SELECT (SELECT id FROM customer_row), 'pending', 'cash_on_delivery', 'pending',
               totals.subtotal, 50, totals.subtotal + 50,
               ${JSON.stringify({ city, details, landmark })}::jsonb,
               ${notes}
        FROM totals
        WHERE totals.valid_count = (SELECT COUNT(*) FROM product_totals)
        RETURNING id, order_number, subtotal, shipping_fee, total
      ),
      inserted_items AS (
        INSERT INTO public.order_items
          (order_id, product_id, brand_id, brand_name, product_name, unit_price, quantity, selected_size, selected_color)
        SELECT (SELECT id FROM new_order), vp.id, (SELECT p.brand_id FROM public.products p WHERE p.id=vp.id), vp.brand_name, vp.name,
               vp.price, r.quantity, r.selected_size, r.selected_color
        FROM requested r
        JOIN valid_products vp ON vp.id = r.product_id
        WHERE EXISTS (SELECT 1 FROM new_order)
        RETURNING id
      ),
      updated_stock AS (
        UPDATE public.products p
        SET stock = p.stock - pt.quantity
        FROM product_totals pt
        JOIN valid_products vp ON vp.id = pt.product_id
        WHERE p.id = pt.product_id
          AND EXISTS (SELECT 1 FROM new_order)
        RETURNING p.id
      )
      SELECT order_number, subtotal, shipping_fee, total FROM new_order
    `;

    if (!rows.length) {
      return json({
        ok: false,
        error: "stock_or_product_unavailable",
        message: "أحد المنتجات غير متاح بالكمية المطلوبة. حدّث السلة وحاول مرة أخرى."
      }, 409);
    }

    return json({ ok: true, order: rows[0], message: "تم استلام طلبك بنجاح." }, 201);
  } catch {
    return json({ ok: false, error: "order_failed", message: "تعذر إتمام الطلب حالياً." }, 503);
  }
}
