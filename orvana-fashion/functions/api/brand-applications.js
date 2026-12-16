import { database, json, body } from "../_lib/db.js";

export async function onRequestPost({ request, env }) {
  const data = await body(request);
  if (!data || !data.brand_name || !data.contact_name || !data.email || !data.phone) {
    return json({ ok: false, error: "missing_fields", message: "يرجى استكمال البيانات المطلوبة." }, 400);
  }
  if (String(data.brand_name).length > 120 || String(data.contact_name).length > 120 ||
      String(data.email).length > 254 || !/^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/.test(String(data.email).trim()) || String(data.phone).trim().length < 7 || String(data.phone).length > 40) {
    return json({ ok: false, error: "invalid_fields" }, 400);
  }
  try {
    const sql = database(env);
    const rows = await sql`
      INSERT INTO public.brand_applications
        (brand_name, contact_name, email, phone, website, notes)
      VALUES
        (${String(data.brand_name).trim()}, ${String(data.contact_name).trim()},
         ${String(data.email).trim().toLowerCase()}, ${String(data.phone).trim()},
         ${String(data.website || "").trim().slice(0, 300)}, ${String(data.notes || "").trim().slice(0, 2000)})
      RETURNING id
    `;
    return json({ ok: true, application_id: rows[0].id, message: "تم استلام طلب انضمام البراند بنجاح." }, 201);
  } catch (error) {
    return json({ ok: false, error: "application_failed" }, 503);
  }
}
