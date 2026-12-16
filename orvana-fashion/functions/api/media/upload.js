import { json, requirePlatformAdmin, requireBrandActor } from "../../_lib/db.js";
import { putProductImage, storageReady } from "../../_lib/storage.js";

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
  if (!storageReady(env)) return json({ ok: false, message: "تخزين الصور لم يكتمل ربطه بعد. راجع متغيرات Neon Storage في إعدادات الموقع." }, 503);

  const requestSize = Number(request.headers.get("content-length") || 0);
  if (requestSize > MAX_BYTES + 128 * 1024) return json({ ok: false, message: "حجم الطلب أكبر من المسموح." }, 413);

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
    const bytes = await file.arrayBuffer();
    const view = new Uint8Array(bytes);
    const isJpeg = file.type === "image/jpeg" && view.length >= 3 && view[0] === 0xff && view[1] === 0xd8 && view[2] === 0xff;
    const isPng = file.type === "image/png" && view.length >= 8 && [0x89,0x50,0x4e,0x47,0x0d,0x0a,0x1a,0x0a].every((v,i)=>view[i]===v);
    const isWebp = file.type === "image/webp" && view.length >= 12 && String.fromCharCode(...view.slice(0,4)) === "RIFF" && String.fromCharCode(...view.slice(8,12)) === "WEBP";
    if (!isJpeg && !isPng && !isWebp) return json({ ok: false, message: "محتوى الملف لا يطابق صيغة الصورة." }, 415);

    const filename = `${crypto.randomUUID()}.${extension}`;
    const key = `products/${filename}`;
    await putProductImage(env, key, bytes, file.type);
    return json({ ok: true, url: `/media/products/${filename}` }, 201);
  } catch (error) {
    console.error("ORVANA product image upload failed:", error?.name || "storage_error");
    return json({ ok: false, message: "فشل حفظ الصورة في مخزن Neon. تأكد من إعداد مفاتيح التخزين ثم حاول مرة أخرى." }, 503);
  }
}
