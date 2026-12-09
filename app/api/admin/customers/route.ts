import {env} from 'cloudflare:workers';
import {api,json,masterIdentity,ApiError} from '../../../../lib/admin-security.mjs';
export const dynamic='force-dynamic';
export async function GET(request:Request){return api(async()=>{
 await masterIdentity(request,env);const url=new URL(request.url),id=url.searchParams.get('id');
 if(id){if(!/^[a-f0-9-]{36}$/.test(id))throw new ApiError(400,'Cadastro inválido.');const user=await env.DB!.prepare('SELECT id,email,profile_json,email_verified,auth_version,must_change_password,created_at FROM customer_accounts WHERE id=?').bind(id).first();if(!user)throw new ApiError(404,'Cliente não encontrado.');return json({customer:{id:user.id,email:user.email,profile:JSON.parse(String(user.profile_json)),emailVerified:!!user.email_verified,createdAt:user.created_at,version:user.auth_version,mustChangePassword:!!user.must_change_password}});}
 const offset=Number(url.searchParams.get('offset')||0);if(!Number.isSafeInteger(offset)||offset<0)throw new ApiError(400,'Página inválida.');
 const query=(url.searchParams.get('q')||'').trim();if(query.length>150)throw new ApiError(400,'Pesquisa muito longa.');
 const pattern='%'+query.replace(/[\\%_]/g,'\\$&')+'%';
 const {results}=await env.DB!.prepare("SELECT id,email,email_verified,profile_json,created_at FROM customer_accounts WHERE email LIKE ? ESCAPE '\\' OR json_extract(profile_json,'$.name') LIKE ? ESCAPE '\\' ORDER BY created_at DESC,id LIMIT 51 OFFSET ?").bind(pattern,pattern,offset).all();
 return json({customers:results.slice(0,50).map(user=>{const p=JSON.parse(String(user.profile_json));return {id:user.id,email:user.email,emailVerified:!!user.email_verified,name:p.name,type:p.type,phone:p.phone,city:p.city,state:p.state};}),nextOffset:results.length>50?offset+50:null});
});}
