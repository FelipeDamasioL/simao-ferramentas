import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequestGuard,possibleStorefrontPath,notFound} from '../lib/request-guard.mjs';
import {createWorkBudget} from '../lib/bounded-work.mjs';
import {readLimited,ApiError} from '../lib/admin-security.mjs';
import {securityHeaders} from '../lib/security-headers.mjs';
import {reserveMailBudget} from '../lib/mail-budget.mjs';
import {beginLoginAttempt,finishLoginAttempt} from '../lib/account-rate-limit.mjs';
import {setup,product} from './helpers/shopping-db.mjs';
import {readCatalog} from '../lib/catalog.mjs';
import {getPages} from '../src/pages.mjs';

const request=(path='/api/catalog',ip='192.0.2.1',headers={})=>new Request('https://shop.test'+path,{headers:{'cf-connecting-ip':ip,...headers}});
test('invalid paths have a small response and never require a catalog; all store routes remain allowed',async()=>{
 for(const path of ['/.env','/.git/config','/wp-admin/','/api/unknown','/produto/not-an-id/','/departamentos/../.env','/%2eenv'])assert.equal(possibleStorefrontPath(path),false,path);
 const id='9e5235ed-d394-4222-8e97-18054f3a526a';
 for(const page of getPages([{id,name:'Teste',category:'manuais',unit:'Unidade',saleUnit:'unit',stock:1,price:null,active:true,description:'',imageUrl:'/assets/product-placeholder.svg'}]))assert(possibleStorefrontPath(page.path),page.path);
 const response=notFound();assert.equal(response.status,404);const body=await response.text();assert(Buffer.byteLength(body)<1000);assert(!body.includes('catalog-data'));assert(body.includes('Voltar à loja'));
});
test('bursts are rejected before the handler, refill, and cannot bypass using a forwarded IP',async()=>{
 let time=100000,calls=0;const guard=createRequestGuard({now:()=>time}),handler=async()=>{calls++;return new Response('ok');};
 for(let i=0;i<12;i++)assert.equal((await guard.run(request(),handler)).status,200);
 const denied=await guard.run(request('/api/catalog','192.0.2.1',{'x-forwarded-for':'198.51.100.1'}),handler);assert.equal(denied.status,429);assert.equal(calls,12);assert.equal(denied.headers.get('retry-after'),'10');assert.equal(denied.headers.get('cache-control'),'no-store');
 assert.equal((await guard.run(request('/api/catalog','192.0.2.2'),handler)).status,200);time+=1000;assert.equal((await guard.run(request(),handler)).status,200);
});
test('large URLs, oversized bodies and unsupported methods are refused before application work',async()=>{
 const guard=createRequestGuard(),handler=()=>{throw Error('should never run');};
 assert.equal((await guard.run(request('/buscar/?q='+'a'.repeat(8192)),handler)).status,414);
 assert.equal((await guard.run(new Request('https://shop.test/api/account/login',{method:'POST',headers:{'content-length':'24001'}}),handler)).status,413);
 assert.equal((await guard.run(new Request('https://shop.test/api/admin/images',{method:'POST',headers:{'content-length':String(5*1024*1024+1)}}),handler)).status,413);
 assert.equal((await guard.run(new Request('https://shop.test/api/quote',{method:'PUT'}),handler)).status,405);
});
test('request counters remain bounded even with many identities and expired entries are reclaimed',async()=>{
 let time=100000;const guard=createRequestGuard({now:()=>time,maxEntries:10});
 for(let i=0;i<100;i++)await guard.run(request('/api/catalog','192.0.2.'+i),async()=>new Response('ok'));
 assert(guard.size()<=10);time+=121000;assert.equal((await guard.run(request('/api/catalog','198.51.100.1'),async()=>new Response('ok'))).status,200);assert.equal(guard.size(),2);
});
test('request concurrency slots are released after success or failure',async()=>{
 const guard=createRequestGuard();let release;const hold=new Promise(resolve=>release=resolve);
 const pending=Array.from({length:8},(_,i)=>guard.run(request('/api/session','192.0.2.'+i),async()=>{await hold;return new Response('ok');}));
 assert.equal((await guard.run(request('/api/session','198.51.100.1'),async()=>new Response('never'))).status,503);release();assert((await Promise.all(pending)).every(r=>r.status===200));
 await assert.rejects(guard.run(request('/api/session','198.51.100.2'),async()=>{throw Error('broken');}),/broken/);
 assert.equal((await guard.run(request('/api/session','198.51.100.3'),async()=>new Response('ok'))).status,200);
});
test('expensive work has a fixed active limit and bounded queue without dropping reserved work',async()=>{
 const budget=createWorkBudget(2,{maxQueued:2});let active=0,peak=0;const releases=[];
 const action=async()=>{active++;peak=Math.max(peak,active);await new Promise(resolve=>releases.push(resolve));active--;return 'done';};
 const work=Array.from({length:4},()=>budget(action));await assert.rejects(budget(action),e=>e.status===503&&e.retryAfter===3);assert.equal(active,2);
 releases.shift()();await new Promise(resolve=>setImmediate(resolve));assert.equal(active,2);
 while(releases.length){releases.shift()();await new Promise(resolve=>setImmediate(resolve));}
 assert.deepEqual(await Promise.all(work),['done','done','done','done']);assert.equal(peak,2);
 await assert.rejects(budget(async()=>{throw Error('failed');}),/failed/);assert.equal(await budget(async()=>1),1);
});
test('unknown login identities have bounded expiring counters and preserve the five-failure response',async()=>{
 const env=setup();
 for(let i=0;i<4;i++){const attempt=await beginLoginAttempt(request(),env,'login','absent@example.test',{trackAccount:false});await finishLoginAttempt(env,attempt,false);}
 await assert.rejects(beginLoginAttempt(request(),env,'login','absent@example.test',{trackAccount:false}),e=>e.status===429&&e.code==='LOGIN_LOCKED');
 assert.equal(env.sqlite.prepare('SELECT COUNT(*) n FROM account_login_security').get().n,0);
 const rows=env.sqlite.prepare('SELECT key,expires_at FROM account_rate_limits').all();assert.equal(rows.length,2);assert(rows.every(r=>r.expires_at>Date.now()&&!r.key.includes('@')));
});
test('streaming request limits stop oversized and stalled uploads without trusting Content-Length',async()=>{
 const large=new ReadableStream({start(c){c.enqueue(new Uint8Array(25));c.close();}});
 await assert.rejects(readLimited(new Request('https://shop.test/',{method:'POST',body:large,duplex:'half'}),24),e=>e.status===413);
 let cancelled=false;const stalled=new ReadableStream({cancel(){cancelled=true;}});
 await assert.rejects(readLimited(new Request('https://shop.test/',{method:'POST',body:stalled,duplex:'half'}),24,{timeoutMs:15}),e=>e.status===408);assert(cancelled);
 const body=await readLimited(new Request('https://shop.test/',{method:'POST',body:'valid'}),24);assert.equal(new TextDecoder().decode(body),'valid');
});
test('customer email requests cannot consume the master reserve, while the total stays at 90/day',async()=>{
 const env=setup();for(let i=0;i<70;i++)await reserveMailBudget(env);
 await assert.rejects(reserveMailBudget(env),e=>e instanceof ApiError&&e.status===429);
 for(let i=0;i<20;i++)await reserveMailBudget(env,{master:true});
 await assert.rejects(reserveMailBudget(env,{master:true}),e=>e.status===429);
});
test('security headers cover errors and APIs without weakening an existing page CSP',()=>{
 const own="default-src 'self'; script-src 'self'",page=securityHeaders(request('/'),new Response('body',{headers:{'Content-Security-Policy':own}}));assert.equal(page.headers.get('Content-Security-Policy'),own);
 for(const status of [401,429,503]){const r=securityHeaders(request('/api/quote'),new Response('{}',{status}));assert.equal(r.status,status);assert.equal(r.headers.get('Referrer-Policy'),'no-referrer');assert.equal(r.headers.get('Cache-Control'),'no-store');assert.match(r.headers.get('Content-Security-Policy'),/default-src 'none'/);assert.match(r.headers.get('Permissions-Policy'),/camera=\(\)/);}
});
test('catalog reads are request-local and later reads observe stock changes',async()=>{
 const env=setup(),id=await product(env);let calls=0;const prepare=env.DB.prepare;
 env.DB.prepare=sql=>{if(sql.startsWith('SELECT * FROM products WHERE active'))calls++;return prepare(sql);};
 const [a,b]=await Promise.all([readCatalog(env.DB),readCatalog(env.DB)]);assert.equal(calls,2);assert.deepEqual(a,b);assert.notEqual(a,b);
 env.sqlite.prepare('UPDATE products SET stock=0 WHERE id=?').run(id);const fresh=await readCatalog(env.DB);assert.equal(calls,3);assert.equal(fresh.products[0].stock,0);
});

test('a cancelled catalog request cannot fail another request on the same binding',async()=>{
 const env=setup();await product(env);const prepare=env.DB.prepare;let first=true,rejectFirst;
 env.DB.prepare=sql=>{const statement=prepare(sql);if(first&&sql.startsWith('SELECT id,name,description FROM categories')){first=false;statement.all=()=>new Promise((_,reject)=>{rejectFirst=reject;});}return statement;};
 const abandoned=readCatalog(env.DB),healthy=readCatalog(env.DB);
 const outcome=Promise.allSettled([abandoned,healthy]);rejectFirst(new Error('Request context was cancelled'));
 const [failed,ok]=await outcome;assert.equal(failed.status,'rejected');assert.equal(ok.status,'fulfilled');assert.equal(ok.value.products.length,1);
 assert.equal((await readCatalog(env.DB)).products.length,1);
});
