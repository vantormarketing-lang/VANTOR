import {database,json,body,passwordHash,createSession,sessionCookie} from "../../_lib/db.js";

export async function onRequest({request,env}) {
  if (request.method !== "POST") {
    return json({ok:false,message:"هذه العملية تقبل POST فقط."},405,{"allow":"POST"});
  }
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

    const sql=database(env);
    const existing=await sql`SELECT id FROM public.platform_admins WHERE lower(email)=${email} LIMIT 1`;
    if(existing.length) {
      return json({ok:false,message:"تم إعداد حساب الإدارة بالفعل. استخدم تسجيل الدخول."},409);
    }

    const salt=crypto.randomUUID()+crypto.randomUUID();
    const hash=await passwordHash(password,salt);
    const rows=await sql`INSERT INTO public.platform_admins(email,password_hash,password_salt) VALUES(${email},${hash},${salt}) RETURNING id,email`;
    if(!rows?.[0]?.id) throw new Error("Owner insert completed without returning an id");

    const token=await createSession({role:"platform_admin",id:rows[0].id},env);
    return json({ok:true,role:"platform_admin",email},200,{"set-cookie":sessionCookie(token)});
  } catch(error) {
    // Keep secrets out of the browser response; retain the real cause in Cloudflare runtime logs.
    console.error("[ORVANA_BOOTSTRAP_FAILURE]",error?.name||"Error",error?.message||String(error));
    return json({ok:false,code:"BOOTSTRAP_INTERNAL",message:"فشل إنشاء حساب المالك داخل الخادم. رمز التشخيص: BOOTSTRAP_INTERNAL"},503);
  }
}
