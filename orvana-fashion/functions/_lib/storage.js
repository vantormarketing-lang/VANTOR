import { S3Client, PutObjectCommand, GetObjectCommand } from "@aws-sdk/client-s3";

export const PRODUCT_BUCKET = "orvana-product-images";
const ENDPOINT = "https://br-holy-silence-bg1nhr4w.storage.c-9.eu-central-1.aws.neon.tech";
const REGION = "eu-central-1";

export function storageReady(env) {
  return Boolean(env.NEON_STORAGE_ACCESS_KEY_ID && env.NEON_STORAGE_SECRET_ACCESS_KEY);
}

export function productStorage(env) {
  if (!storageReady(env)) throw new Error("Neon Object Storage credentials are not configured");
  return new S3Client({
    region: REGION,
    endpoint: ENDPOINT,
    forcePathStyle: true,
    requestChecksumCalculation: "WHEN_REQUIRED",
    credentials: {
      accessKeyId: env.NEON_STORAGE_ACCESS_KEY_ID,
      secretAccessKey: env.NEON_STORAGE_SECRET_ACCESS_KEY
    }
  });
}

export async function putProductImage(env, key, bytes, contentType) {
  const client = productStorage(env);
  await client.send(new PutObjectCommand({
    Bucket: PRODUCT_BUCKET,
    Key: key,
    Body: bytes,
    ContentType: contentType,
    CacheControl: "public, max-age=31536000, immutable"
  }));
}

export async function getProductImage(env, key) {
  const client = productStorage(env);
  return client.send(new GetObjectCommand({ Bucket: PRODUCT_BUCKET, Key: key }));
}
