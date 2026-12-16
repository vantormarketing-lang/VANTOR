import { json, requirePlatformAdmin, requireBrandActor } from "../_lib/db.js";

const TYPES = {
  "image/jpeg": "jpg",
  "image/png": "png",
  "image/webp": "webp"
};
const MAX_BYTES = 5 * 1024 * 1024;

export async function onRequestPost({ request, env }) {
  const admin = await requirePlatformAdmin(request, env);
  const brand = admin ? null : await requireBrandActor(request, env);
  const actor = admin || brand;
  if (!actor) return json({ ok: false, message: "سجّل الدخول قبل رفع الصور." }, 401);
  if (!env.PRODUCT_IMAGES) return json({ ok: false, message: "تخزين الصور غير مربوط بعد. يلزم إعداد R2 باسم PRODUCT_IMAGES." }, 503);

  let form;
  try { form = await request.formData(); }
  catch { return json({ ok: false, message: "تعذر قراءة ملف الصورة." }, 400); }

  const file = form.get("file");
  if (!file || typeof file.arrayBuffer !== "function") {
    return json({ ok: false, message: "اختار صورة أولاً." }, 400);
  }
  const extension = TYPES[file.type];
  if (!extension) return json({ ok: false, message: "الصيغ المسموحة: JPG وPNG وWebP فقط." }, 415);
  if (file.size < 1 || file.size > MAX_BYTES) {
    return json({ ok: false, message: "حجم الصورة يجب ألا يتجاوز 5 ميجابايت." }, 413);
  }

  try {
    const key = `products/${crypto.randomUUID()}.${extension}`;
    await env.PRODUCT_IMAGES.put(key, await file.arrayBuffer(), {
      httpMetadata: { contentType: file.type, cacheControl: "public, max-age=31536000, immutable" },
      customMetadata: {
        uploadedBy: String(actor.id),
        role: actor.role,
        brandId: brand ? String(brand.brand_id) : ""
      }
    });
    return json({ ok: true, url: `/media/products/${key.split("/").pop()}` }, 201);
  } catch {
    return json({ ok: false, message: "فشل حفظ الصورة. حاول مرة أخرى." }, 503);
  }
}
