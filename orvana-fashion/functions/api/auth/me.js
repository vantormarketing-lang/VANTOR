import {json,getActor} from "../../_lib/db.js";
export async function onRequestGet({request,env}){const actor=await getActor(request,env);return actor?json({ok:true,actor}):json({ok:false},401)}
