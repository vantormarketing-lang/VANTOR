import {database,json,body,requirePlatformAdmin,passwordHash} from "../../_lib/db.js";
export async function onRequestGet({request,env}){
 if(!await requirePlatformAdmin(request,env))return json({ok:false,message:"غير مصرح."},401);
 try{const sql=database(env);const rows=await sql`SELECT u.id,u.username,u.display_name,u.is_active,u.last_login_at,u.created_at,b.id AS brand_id,b.name AS brand_name FROM public.brand_users u JOIN public.brands b ON b.id=u.brand_id ORDER BY u.created_at DESC`;return json({ok:true,accounts:rows})}catch{return json({ok:false,message:"تعذر تحميل الحسابات."},503)}
}
export async function onRequestPost({request,env}){
 if(!await requirePlatformAdmin(request,env))return json({ok:false,message:"غير مصرح."},401);
 const d=await body(request),username=String(d?.username||"").trim().toLowerCase(),password=String(d?.password||""),display=String(d?.display_name||"").trim();
 if(!/^[a-z0-9._-]{4,40}$/.test(username)||password.length<10||password.length>128||!d?.brand_id)return json({ok:false,message:"اسم المستخدم 4 أحرف على الأقل وكلمة المرور 10 أحرف على الأقل."},400);
 try{const sql=database(env),salt=crypto.randomUUID()+crypto.randomUUID(),hash=await passwordHash(password,salt);const rows=await sql`INSERT INTO public.brand_users(brand_id,username,password_hash,password_salt,display_name) VALUES(${d.brand_id}::uuid,${username},${hash},${salt},${display}) RETURNING id,username,display_name,brand_id,is_active`;return json({ok:true,account:rows[0]},201)}catch{return json({ok:false,message:"تعذر إنشاء الحساب. تأكد أن اسم المستخدم غير مستخدم وأن البراند موجود."},409)}
}
export async function onRequestPatch({request,env}){
 if(!await requirePlatformAdmin(request,env))return json({ok:false,message:"غير مصرح."},401);
 const d=await body(request);if(!d?.id)return json({ok:false},400);
 try{const sql=database(env);let rows;if(d.password){if(String(d.password).length<10||String(d.password).length>128)return json({ok:false,message:"كلمة المرور يجب أن تكون بين 10 و128 حرفًا."},400);const salt=crypto.randomUUID()+crypto.randomUUID(),hash=await passwordHash(String(d.password),salt);rows=await sql`UPDATE public.brand_users SET password_hash=${hash},password_salt=${salt},updated_at=now() WHERE id=${d.id}::uuid RETURNING id`}else{rows=await sql`UPDATE public.brand_users SET is_active=${Boolean(d.is_active)},updated_at=now() WHERE id=${d.id}::uuid RETURNING id`}return json({ok:true,updated:rows.length>0})}catch{return json({ok:false,message:"تعذر تحديث الحساب."},400)}
}
