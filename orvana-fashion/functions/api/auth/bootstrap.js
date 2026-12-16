import {database,json,body,passwordHash,createSession,sessionCookie} from "../../_lib/db.js";

export async function onRequest({request,env}) {
  if (request.method !== "POST") {
    return json({ok:false,message:"هذه العملية تقبل POST فقط."},405,{"allow":"POST"});
  }

  let stage="request";
  try {
    const d=await body(request);
    const email=String(d?.email||"").trim().toLowerCase();
    const password=String(d?.password||"");
    const setup=String(d?.setup_key||"");

    if(!env.OWNER_SETUP_KEY || setup!==env.OWNER_SETUP_KEY) {
      return json({ok:false,message:"مفتاح إعداد المالك غير صحيح. راجع إعدادات الموقع."},401);
    }
    if(email!=="vantormarketing@gmail.com") {
      return json({ok:false,message:"البريد غير معتمد كحساب مالك."},403);
    }
    if(password.length<10 || password.length>128) {
      return json({ok:false,message:"كلمة المرور يجب ألا تقل عن 10 أحرف."},400);
    }

    if(!env.DATABASE_URL) {
      return json({ok:false,code:"BOOTSTRAP_CONFIG_DATABASE_URL",message:"إعداد اتصال قاعدة البيانات ناقص في Cloudflare."},503);
    }
    if(!env.SESSION_SECRET || String(env.SESSION_SECRET).length<32) {
      return json({ok:false,code:"BOOTSTRAP_CONFIG_SESSION_SECRET",message:"إعداد SESSION_SECRET ناقص أو أقصر من المطلوب في Cloudflare."},503);
    }

    stage="database_check";
    const sql=database(env);
    const existing=await sql`SELECT id FROM public.platform_admins WHERE lower(email)=${email} LIMIT 1`;
    if(existing.length) {
      return json({ok:false,message:"تم إعداد حساب الإدارة بالفعل. استخدم تسجيل الدخول."},409);
    }

    stage="password_salt";
    let salt;
    try {
      salt=crypto.randomUUID()+crypto.randomUUID();
    } catch(error) {
      const failure=new Error("Secure salt generation failed: "+(error?.name||"Error"));
      failure.code="BOOTSTRAP_PASSWORD_SALT";
      throw failure;
    }

    stage="password_hash";
    const hash=await passwordHash(password,salt);

    stage="owner_insert";
    const rows=await sql`INSERT INTO public.platform_admins(email,password_hash,password_salt) VALUES(${email},${hash},${salt}) RETURNING id,email`;
    if(!rows?.[0]?.id) throw new Error("Owner insert completed without returning an id");

    stage="session_create";
    const token=await createSession({role:"platform_admin",id:rows[0].id},env);
    return json({ok:true,role:"platform_admin",email},200,{"set-cookie":sessionCookie(token)});
  } catch(error) {
    console.error("[ORVANA_BOOTSTRAP_FAILURE]",stage,error?.name||"Error",error?.message||String(error));
    const code=error?.code||({
      database_check:"BOOTSTRAP_DATABASE",
      password_salt:"BOOTSTRAP_PASSWORD_SALT",
      password_hash:"BOOTSTRAP_PASSWORD_HASH",
      owner_insert:"BOOTSTRAP_OWNER_INSERT",
      session_create:"BOOTSTRAP_SESSION"
    }[stage]||"BOOTSTRAP_INTERNAL");
    return json({ok:false,code,message:"فشل إنشاء حساب المالك. رمز التشخيص: "+code},503);
  }
}