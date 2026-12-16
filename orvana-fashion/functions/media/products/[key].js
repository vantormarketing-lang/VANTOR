const TYPES = new Set(["image/jpeg", "image/png", "image/webp"]);

export async function onRequestGet({ params, env }) {
  if (!env.PRODUCT_IMAGES) return new Response("Image storage unavailable", { status: 503 });
  const key = String(params.key || "");
  if (!/^[0-9a-f-]{36}\\.(?:jpg|png|webp)$/i.test(key)) {
    return new Response("Not found", { status: 404 });
  }
  try {
    const object = await env.PRODUCT_IMAGES.get(`products/${key}`);
    if (!object) return new Response("Not found", { status: 404 });
    const type = object.httpMetadata?.contentType || "application/octet-stream";
    if (!TYPES.has(type)) return new Response("Unsupported image", { status: 415 });
    const headers = new Headers();
    object.writeHttpMetadata(headers);
    headers.set("content-type", type);
    headers.set("cache-control", "public, max-age=31536000, immutable");
    headers.set("x-content-type-options", "nosniff");
    return new Response(object.body, { headers });
  } catch {
    return new Response("Image unavailable", { status: 503 });
  }
}
