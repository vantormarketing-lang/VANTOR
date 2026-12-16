import {database,json,body,passwordMatches,createSession,sessionCookie} from "../../_lib/db.js";
export async function onRequestPost({request,env}){
 const d=await body(request),identity=String(d?.identity||"").trim().toLowerCase(),password=String(d?.password||"");
 if(!identity||!password||password.length>128)return json({ok:false,message:"أدخل اسم المستخدم وكلمة المرور."},400);
 try{
  const sql=database(env);
  const admins=await sql`SELECT id,email,password_hash,password_salt FROM public.platform_admins WHERE lower(email)=${identity} AND is_active=true LIMIT 1`;
  if(admins[0]&&await passwordMatches(password,admins[0].password_salt,admins[0].password_hash)){
   const token=await createSession({role:"platform_admin",id:admins[0].id},env);
   return json({ok:true,role:"platform_admin",email:admins[0].email},200,{"set-cookie":sessionCookie(token)});
  }
  const users=await sql`SELECT id,username,brand_id,password_hash,password_salt FROM public.brand_users WHERE lower(username)=${identity} AND is_active=true LIMIT 1`;
  if(users[0]&&await passwordMatches(password,users[0].password_salt,users[0].password_hash)){
   await sql`UPDATE public.brand_users SET last_login_at=now() WHERE id=${users[0].id}::uuid`;
   const token=await createSession({role:"brand",id:users[0].id},env);
   return json({ok:true,role:"brand"},200,{"set-cookie":sessionCookie(token)});
  }
  return json({ok:false,message:"بيانات الدخول غير صحيحة."},401);
 }catch{return json({ok:false,message:"خدمة تسجيل الدخول غير متاحة مؤقتاً."},503)}
}
