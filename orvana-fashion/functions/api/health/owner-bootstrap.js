import {database,json} from "../../_lib/db.js";

const BUILD="orvana-pbkdf2-diagnostic-v2";
const enc=new TextEncoder();

async function testPbkdf2(iterations,saltMode) {
  const key=await crypto.subtle.importKey("raw",enc.encode("ORVANA_DIAGNOSTIC_ONLY"),{name:"PBKDF2"},false,["deriveBits"]);
  const saltText="orvana-diagnostic-salt-0123456789";
  const salt=saltMode==="bytes"?enc.encode(saltText):enc.encode(saltText);
  const started=Date.now();
  try {
    const bits=await crypto.subtle.deriveBits({name:"PBKDF2",salt,iterations,hash:"SHA-256"},key,256);
    return {status:bits.byteLength===32?"passed":"wrong_output",elapsed_ms:Date.now()-started};
  } catch(error) {
    return {status:"failed",error_name:String(error?.name||"Error"),error_message:String(error?.message||"").slice(0,180),elapsed_ms:Date.now()-started};
  }
}

export async function onRequestGet({env}) {
  const result={ok:true,build:BUILD,database:"not_tested",crypto_tests:{},session_secret:"not_tested"};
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
    await crypto.subtle.importKey("raw",enc.encode("ORVANA_DIAGNOSTIC_ONLY"),{name:"PBKDF2"},false,["deriveBits"]);
    result.crypto_tests.import_key="passed";
  } catch(error) {
    result.ok=false;
    result.crypto_tests.import_key={status:"failed",error_name:String(error?.name||"Error"),error_message:String(error?.message||"").slice(0,180)};
  }

  for (const iterations of [1,1000,100000,310000]) {
    result.crypto_tests["iterations_"+iterations]=await testPbkdf2(iterations,"bytes");
  }
  result.crypto=result.crypto_tests.iterations_310000?.status==="passed"?"pbkdf2_passed":"failed";
  if(result.crypto==="failed") result.ok=false;
  result.session_secret=env.SESSION_SECRET && String(env.SESSION_SECRET).length>=32?"configured":"missing_or_short";
  return json(result,200,{"cache-control":"no-store"});
}
