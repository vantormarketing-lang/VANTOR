import {database,json,passwordHash} from "../../_lib/db.js";

const BUILD="3bf41e8b091670a30a344db6fad1a95b8902d92d";

export async function onRequestGet({env}) {
  const result={ok:true,build:BUILD,database:"not_tested",crypto:"not_tested",session_secret:"not_tested"};
  try {
    if(!env.DATABASE_URL) throw new Error("DATABASE_URL_MISSING");
    const sql=database(env);
    const rows=await sql`SELECT current_database() AS db, EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema='public' AND table_name='platform_admins') AS admin_table`;
    result.database=rows[0]?.admin_table?"connected_table_found":"connected_table_missing";
  } catch(error) {
    result.ok=false;
    result.database="failed";
    result.database_error=String(error?.code||error?.name||"DATABASE_CHECK_FAILED");
  }

  try {
    const salt=crypto.randomUUID()+crypto.randomUUID();
    const hash=await passwordHash("ORVANA_DIAGNOSTIC_ONLY",salt);
    result.crypto=hash.length===43?"pbkdf2_passed":"unexpected_hash_length";
  } catch(error) {
    result.ok=false;
    result.crypto="failed";
    result.crypto_error=String(error?.code||error?.name||"CRYPTO_CHECK_FAILED");
  }

  result.session_secret=env.SESSION_SECRET && String(env.SESSION_SECRET).length>=32?"configured":"missing_or_short";
  return json(result,200,{"cache-control":"no-store"});
}
