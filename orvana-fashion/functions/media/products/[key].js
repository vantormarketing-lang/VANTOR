import { getProductImage, storageReady } from "../../_lib/storage.js";

const TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function onRequestGet({ params, env }) {
  if (!storageReady(env)) return new Response("Image storage unavailable", { status: 503 });
  const key = String(params.key || "");
  if (!/^[0-9a-f-]{36}\\.(?:jpg|png|webp)$/i.test(key)) {
    return new Response("Not found", { status: 404 });
  }
  try {
    const object = await getProductImage(env, `products/${key}`);
    const type = object.ContentType || "application/octet-stream";
    if (!TYPES.has(type) || !object.Body) return new Response("Unsupported image", { status: 415 });
    const headers = new Headers({
      "content-type": type,
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff"
    });
    if (object.ContentLength != null) headers.set("content-length", String(object.ContentLength));
    if (object.ETag) headers.set("etag", object.ETag);
    const stream = typeof object.Body.transformToWebStream === "function" ? object.Body.transformToWebStream() : object.Body;
    return new Response(stream, { headers });
  } catch (error) {
    console.error("ORVANA product image read failed:", error?.name || "storage_error");
    return new Response("Image unavailable", { status: 503 });
  }
}
