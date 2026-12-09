import {env} from 'cloudflare:workers';
import {masterIdentity,ApiError} from '../../lib/admin-security.mjs';
import html from '../../src/admin.html?raw';
export const dynamic='force-dynamic';
export async function GET(request:Request){
 try{await masterIdentity(request,env);return new Response(html,{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' blob:; connect-src 'self'; form-action 'self'; frame-ancestors 'self' https://*.chatgpt.com https://chatgpt.com; base-uri 'self'"}});}
 catch(error){if(error instanceof ApiError&&error.status===401)return Response.redirect(new URL('/acesso-master/',request.url).toString(),302);return new Response('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><title>Acesso restrito | Simão Ferramentas</title><body><h1>Área administrativa</h1><p>O acesso exige uma conta master autorizada.</p><p><a href="/">Voltar à loja</a></p></body></html>',{status:error instanceof ApiError?error.status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});}
}
