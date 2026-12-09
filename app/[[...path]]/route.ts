import {env} from 'cloudflare:workers';
import {readCatalog} from '../../lib/catalog.mjs';
import {getPages} from '../../src/pages.mjs';
import {escapeHtml} from '../../storefront/ui.mjs';
import rawTemplate from '../../src/layout.html?raw';
import {applyCategories} from '../../src/category-navigation.mjs';
import {applyBusinessDetails} from '../../src/business.mjs';
import {possibleStorefrontPath,notFound} from '../../lib/request-guard.mjs';
import {pageCatalog} from '../../lib/public-catalog.mjs';
export const dynamic='force-dynamic';
export async function GET(request:Request){
 const url=new URL(request.url);
 if(!possibleStorefrontPath(url.pathname))return notFound();
 try{
  const catalog=await readCatalog(env.DB);
  const routePath=url.pathname==='/'?'/':url.pathname.replace(/\/$/,'')+'/';
  const pages=getPages(catalog.products,{categories:catalog.categories,path:routePath,searchParams:url.search,showPrices:catalog.settings.showPrices,banners:catalog.banners});
  const page=pages.find((p:{path:string})=>p.path===routePath);
  if(!page)return notFound();
  const contactProduct=catalog.products.find(p=>p.id===page?.product)??null;
  const template=applyBusinessDetails(rawTemplate,contactProduct);
  const initialCatalog=pageCatalog(catalog,page);
  const html=applyCategories(template,catalog.categories,catalog.products).replace('{{TITLE}}',page?escapeHtml(page.title):'Página não encontrada').replace('{{PAGE}}',page?.type??'404').replace('{{CATEGORY}}',page?.category??'').replace('{{PRODUCT}}',page?.product??'').replace('{{CONTENT}}',page?.content??'<section class="container checkout-preview"><h1>Página não encontrada</h1><p>Este produto pode estar indisponível.</p><a class="button primary" href="/produtos/">Explorar produtos</a></section>').replace('</head>',`<script type="application/json" id="catalog-data">${JSON.stringify(initialCatalog).replaceAll('<','\\u003c')}</script></head>`);
  return new Response(html,{status:page?200:404,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'self'; form-action 'self'; frame-ancestors 'self' https://*.chatgpt.com https://chatgpt.com; base-uri 'self'; object-src 'none'"}});
 }catch(error){
  console.error('Storefront render failed',{path:url.pathname,message:error instanceof Error?error.message:'Unknown catalog error'});
  return new Response('<!doctype html><html lang="pt-BR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Simão Ferramentas</title><h1>Não foi possível carregar esta página.</h1><p>Tente novamente em alguns instantes.</p><p><a href="/">Voltar à loja</a></p></html>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','Retry-After':'3'}});
 }
}
