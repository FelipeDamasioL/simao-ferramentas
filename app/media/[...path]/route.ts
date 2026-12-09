import {env} from 'cloudflare:workers';
export async function GET(request:Request){
 const key=new URL(request.url).pathname.slice('/media/'.length);
 if(!/^products\/[a-f0-9-]{36}\.(png|jpg|webp)$/.test(key))return new Response('Não encontrado',{status:404});
 const object=await env.BUCKET?.get(key);if(!object)return new Response('Não encontrado',{status:404});
 const headers=new Headers();object.writeHttpMetadata(headers);headers.set('ETag',object.httpEtag);headers.set('X-Content-Type-Options','nosniff');
 return new Response(object.body,{headers});
}
