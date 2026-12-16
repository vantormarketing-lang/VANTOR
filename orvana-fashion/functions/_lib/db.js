import { neon } from "@neondatabase/serverless";

export function database(env) {
  if (!env.DATABASE_URL) throw new Error("DATABASE_URL is not configured");
  return neon(env.DATABASE_URL);
}

export function json(data, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...extraHeaders }
  });
}

export async function body(request) {
  try { return await request.json(); } catch { return null; }
}

export function slugify(value) {
  return String(value || "").trim().toLowerCase()
    .replace(/[^a-z0-9\u0600-\u06ff]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
}

const COOKIE = "orvana_session";
const enc = new TextEncoder();
const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const unb64 = value => Uint8Array.from(atob(value.replace(/-/g,"+").replace(/_/g,"/")+"=".repeat((4-value.length%4)%4)),c=>c.charCodeAt(0));
async function hmacKey(env) {
  if (!env.SESSION_SECRET || String(env.SESSION_SECRET).length < 32) throw new Error("SESSION_SECRET must be at least 32 characters");
  return crypto.subtle.importKey("raw",enc.encode(env.SESSION_SECRET),{name:"HMAC",hash:"SHA-256"},false,["sign","verify"]);
}
export async function passwordHash(password,salt) {
  let key;
  try {
    key=await crypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveBits"]);
  } catch(error) {
    const failure=new Error("Password key import failed: "+(error?.name||"Error"));
    failure.code="BOOTSTRAP_PASSWORD_IMPORT";
    throw failure;
  }
  try {
    const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt:enc.encode(salt),iterations:310000,hash:"SHA-256"},key,256);
    return b64(bits);
  } catch(error) {
    const failure=new Error("PBKDF2 derivation failed: "+(error?.name||"Error"));
    failure.code="BOOTSTRAP_PASSWORD_DERIVE";
    throw failure;
  }
}
export async function passwordMatches(password,salt,expected) {
  const actual=await passwordHash(password,salt);
  if(actual.length!==expected.length)return false;
  let diff=0;for(let i=0;i<actual.length;i++)diff|=actual.charCodeAt(i)^expected.charCodeAt(i);
  return diff===0;
}
export async function createSession(actor,env) {
  const payload=b64(enc.encode(JSON.stringify({...actor,exp:Math.floor(Date.now()/1000)+7*24*60*60})));
  const key=await hmacKey(env),sig=await crypto.subtle.sign("HMAC",key,enc.encode(payload));
  return payload+"."+b64(sig);
}
export function sessionCookie(token) {
  return COOKIE+"="+token+"; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=604800";
}
export const clearSessionCookie = COOKIE+"=; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=0";
function cookieValue(request) {
  const raw=request.headers.get("cookie")||"";
  const part=raw.split(";").map(x=>x.trim()).find(x=>x.startsWith(COOKIE+"="));
  return part?part.slice(COOKIE.length+1):"";
}
async function sessionActor(request,env) {
  try {
    const token=cookieValue(request),[payload,sig,...rest]=token.split(".");
    if(!payload||!sig||rest.length)return null;
    const key=await hmacKey(env);
    if(!await crypto.subtle.verify("HMAC",key,unb64(sig),enc.encode(payload)))return null;
    const data=JSON.parse(new TextDecoder().decode(unb64(payload)));
    if(!data.exp||data.exp<Math.floor(Date.now()/1000)||!data.id||!data.role)return null;
    return data;
  } catch { return null; }
}
export async function getActor(request,env) {
  const s=await sessionActor(request,env);if(!s)return null;
  try {
    const sql=database(env);
    if(s.role==="platform_admin"){
      const rows=await sql`SELECT id,email FROM public.platform_admins WHERE id=${s.id} AND is_active=true LIMIT 1`;
      return rows[0]?{id:rows[0].id,email:rows[0].email,role:"platform_admin"}:null;
    }
    if(s.role==="brand"){
      const rows=await sql`SELECT u.id,u.username,u.display_name,u.brand_id,b.name AS brand_name,b.slug AS brand_slug FROM public.brand_users u JOIN public.brands b ON b.id=u.brand_id WHERE u.id=${s.id}::uuid AND u.is_active=true AND b.status='active' LIMIT 1`;
      return rows[0]?{...rows[0],role:"brand"}:null;
    }
    return null;
  } catch { return null; }
}
export async function requirePlatformAdmin(request,env) {
  const actor=await getActor(request,env);return actor?.role==="platform_admin"?actor:null;
}
export async function requireBrandActor(request,env) {
  const actor=await getActor(request,env);return actor?.role==="brand"?actor:null;
}
