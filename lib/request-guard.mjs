// This is an application safeguard per Worker isolate, NOT a substitute for
// Cloudflare's edge DDoS protection/WAF or a globally coordinated rate limiter.
const storefrontRoutes=new Set(['/','/departamentos/','/produtos/','/ofertas/','/buscar/','/favoritos/','/carrinho/','/minha-conta/','/criar-conta/','/acesso-master/','/desbloquear-conta/','/recuperar-senha/','/confirmar-email/','/atendimento/','/sobre/','/finalizar/']);
export function normalizedPath(path){return path==='/'?'/':path.replace(/\/$/,'')+'/';}
export function possibleStorefrontPath(path){const route=normalizedPath(path);return storefrontRoutes.has(route)||/^\/produto\/[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}\/$/.test(route)||/^\/(categorias|departamentos)\/[a-z0-9-]{1,100}\/$/.test(route);}
export function notFound(){return new Response('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Página não encontrada | Simão Ferramentas</title><body><main><h1>Página não encontrada</h1><p>Este endereço não está disponível.</p><p><a href="/">Voltar à loja</a></p></main></body></html>',{status:404,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store'}});}
const failure=(status,message,seconds=0)=>Response.json({error:message},{status,headers:{'Cache-Control':'no-store',...(seconds?{'Retry-After':String(seconds)}:{})}});
function groupFor(path){if(path==='/api/shipping/quote')return 'shipping';if(path==='/api/babi')return 'babi';if(path==='/api/catalog'||path==='/api/recommendations')return 'catalog';if(path.startsWith('/api/account/'))return 'account';if(path.startsWith('/api/admin/'))return 'admin';if(path.startsWith('/api/'))return 'api';if(path.startsWith('/admin')||possibleStorefrontPath(path))return 'pages';return null;}
const policies={shipping:{burst:3,perMinute:8},babi:{burst:6,perMinute:20},catalog:{burst:12,perMinute:60},account:{burst:15,perMinute:30},admin:{burst:80,perMinute:240},api:{burst:30,perMinute:120},pages:{burst:20,perMinute:90}};
export function createRequestGuard({now=Date.now,maxEntries=5000}={}){
 const buckets=new Map();let pending=0,lastPrune=0;
 function take(key,policy,time){let entry=buckets.get(key);if(!entry){if(buckets.size>=maxEntries)return false;entry={tokens:policy.burst,at:time};buckets.set(key,entry);}entry.tokens=Math.min(policy.burst,entry.tokens+Math.max(0,time-entry.at)*policy.perMinute/60000);entry.at=time;if(entry.tokens<1)return false;entry.tokens--;return true;}
 return {
  size:()=>buckets.size,
  async run(request,handler){
   const url=new URL(request.url),path=url.pathname.replace(/\/$/,'')||'/';
   if(request.url.length>8192)return failure(414,'O endereço informado é muito longo.');
   if(!['GET','HEAD','POST','PATCH','DELETE','OPTIONS'].includes(request.method))return failure(405,'Método não permitido.');
   const size=request.headers.get('content-length'),max=path==='/api/admin/images'?5*1024*1024:24000;
   if(size&&(!/^\d+$/.test(size)||Number(size)>max))return failure(413,'O arquivo ou formulário é muito grande.');
   const group=groupFor(path);if(!group)return handler();
   const time=now();if(time-lastPrune>=60000){for(const [key,value] of buckets)if(time-value.at>=120000)buckets.delete(key);lastPrune=time;}
   // CF-Connecting-IP is supplied by the hosting edge. Never trust X-Forwarded-For.
   const rawIp=request.headers.get('cf-connecting-ip'),ip=rawIp&&rawIp.length<=64?rawIp:'unavailable';
   if(!take('all:'+ip,{burst:100,perMinute:300},time)||!take(group+':'+ip,policies[group],time))return failure(429,'Muitas solicitações em pouco tempo. Aguarde alguns segundos e tente novamente.',10);
   // Reject excess work before it reaches D1, password hashing or rendering.
   if(pending>=8)return failure(503,'A loja está recebendo muitas solicitações. Tente novamente em alguns segundos.',3);
   pending++;
   try{return await handler();}finally{pending--;}
  }
 };
}
export const requestGuard=createRequestGuard();
