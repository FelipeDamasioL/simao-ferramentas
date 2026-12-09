import test from 'node:test';
import assert from 'node:assert/strict';
import {setup,request} from './helpers/shopping-db.mjs';
import {accountApi} from '../lib/account-api.mjs';
import {adminApi} from '../lib/admin-api.mjs';
import {hashPassword,digest} from '../lib/account-crypto.mjs';
import {securityHeaders} from '../lib/security-headers.mjs';
import {masterLoginPage,registrationPage,accountPage,recoverPage} from '../src/account-pages.mjs';
const password='A local master password 2026!';
const call=(env,action,body,cookie='',extra={})=>accountApi(request('/api/account/'+action,body,{cookie,...extra}),env,action);
async function fixture(t){const env=setup();env.sqlite.exec('DELETE FROM master_credentials; DELETE FROM account_sessions;');Object.assign(env,{MASTER_LOGIN:'test-master',MASTER_EMAIL:'master@example.test',MASTER_PASSWORD_HASH:await hashPassword(password),RESEND_API_KEY:'local-only',MAIL_FROM:'Loja <conta@shop.test>',SITE_ORIGIN:'https://shop.test'});const sent=[];t.mock.method(globalThis,'fetch',async(url,options)=>{assert.equal(url,'https://api.resend.com/emails');sent.push(JSON.parse(options.body));return Response.json({id:'local-only'});});return {env,sent};}
async function start(env,sent,cookie=''){const r=await call(env,'master-login',{identifier:'test-master',password},cookie);assert.equal(r.status,202,await r.clone().text());const data=await r.json();assert.equal(data.mfaRequired,true);assert(!JSON.stringify(data).includes('master@example.test'));return {cookie:r.headers.get('set-cookie').split(';')[0],code:sent.at(-1).text.match(/é: (\d{8})/)[1]};}
const admin=(env,cookie)=>adminApi(request('/api/admin/products',undefined,{cookie}),env,'list');

test('only master accepts an eight-character new password and still requires email confirmation',async t=>{
 const {env,sent}=await fixture(t),challenge=await start(env,sent);
 const verified=await call(env,'master-confirm',{code:challenge.code},challenge.cookie);
 const cookie=verified.headers.getSetCookie().find(x=>x.startsWith('__Host-simao_session=')).split(';')[0];
 const change=value=>call(env,'master-password',{currentPassword:password,password:value},cookie);
 for(const value of ['Seven7!','x'.repeat(129)])assert.equal((await change(value)).status,400);
 const short='Eight8!x';
 const changed=await change(short);assert.equal(changed.status,200,await changed.clone().text());
 assert.equal((await admin(env,cookie)).status,401);
 const now=Date.now()+61000;t.mock.method(Date,'now',()=>now);
 const login=await call(env,'master-login',{identifier:'test-master',password:short});assert.equal(login.status,202);
 const pending=login.headers.get('set-cookie').split(';')[0];assert.equal((await admin(env,pending)).status,401);
 const confirmed=await call(env,'master-confirm',{code:sent.at(-1).text.match(/é: (\d{8})/)[1]},pending);assert.equal(confirmed.status,200);
 const active=confirmed.headers.getSetCookie().find(x=>x.startsWith('__Host-simao_session=')).split(';')[0];assert.equal((await admin(env,active)).status,200);
});

test('password forms show the master exception without lowering customer limits',()=>{
 const master=masterLoginPage().match(/<form id="master-password-form"[\s\S]*?<\/form>/)[0];
 assert.match(master,/pelo menos 8 caracteres/);
 for(const name of ['password','confirmPassword'])assert.match(master,new RegExp(`<input name="${name}"[^>]*minlength="8"`));
 for(const html of [registrationPage(),accountPage(),recoverPage()]){
  const inputs=[...html.matchAll(/<input[^>]*autocomplete="new-password"[^>]*>/g)];assert(inputs.length>0);
  for(const [input] of inputs)assert.match(input,/minlength="12"/);
 }
});
test('master requires a browser-bound email code and must replace its old password before admin access',async t=>{
 const {env,sent}=await fixture(t),challenge=await start(env,sent);
 assert.deepEqual(sent[0].to,['master@example.test']);assert(!sent[0].text.includes(password));assert.equal((await admin(env,challenge.cookie)).status,401);
 assert.equal(env.sqlite.prepare('SELECT COUNT(*) n FROM account_sessions').get().n,0);
 const row=env.sqlite.prepare('SELECT * FROM master_login_challenges').get();assert.equal(row.code_hash.length,64);assert(!JSON.stringify(row).includes(challenge.code));
 assert.equal((await call(env,'master-confirm',{code:challenge.code})).status,400);
 assert.equal((await call(env,'master-confirm',{code:challenge.code},challenge.cookie,{origin:'https://evil.test'})).status,403);
 const verified=await call(env,'master-confirm',{code:challenge.code},challenge.cookie);assert.equal(verified.status,200);assert.equal((await verified.json()).mustChangePassword,true);
 const cookie=verified.headers.getSetCookie().find(x=>x.startsWith('__Host-simao_session=')).split(';')[0];
 assert.equal((await admin(env,cookie)).status,401);assert.equal((await call(env,'master-confirm',{code:challenge.code},challenge.cookie)).status,400);
 assert.equal((await call(env,'master-password',{currentPassword:password,password},cookie)).status,400);
 const changed=await call(env,'master-password',{currentPassword:password,password:password+' new'},cookie);assert.equal(changed.status,200);
 assert.equal((await admin(env,cookie)).status,401);assert.equal((await call(env,'master-login',{identifier:'test-master',password})).status,401);
 let now=Date.now()+61000;t.mock.method(Date,'now',()=>now);
 const next=await call(env,'login',{identifier:'test-master',password:password+' new'});assert.equal(next.status,202);
 const verified2=await call(env,'master-confirm',{code:sent.at(-1).text.match(/é: (\d{8})/)[1]},next.headers.get('set-cookie').split(';')[0]);assert.equal(verified2.status,200);assert.equal((await verified2.json()).mustChangePassword,false);
 assert.equal((await admin(env,verified2.headers.getSetCookie().find(x=>x.startsWith('__Host-simao_session=')).split(';')[0])).status,200);
});
test('master codes expire, limit concurrent attempts to five and cannot be reused',async t=>{
 const {env,sent}=await fixture(t),a=await start(env,sent),wrong=a.code==='00000000'?'11111111':'00000000';
 const results=await Promise.all(Array.from({length:12},()=>call(env,'master-confirm',{code:wrong},a.cookie)));assert(results.every(r=>r.status===400));
 assert.equal(env.sqlite.prepare('SELECT tries FROM master_login_challenges').get().tries,5);assert.equal((await call(env,'master-confirm',{code:a.code},a.cookie)).status,400);
 let now=Date.now()+61000;t.mock.method(Date,'now',()=>now);const b=await start(env,sent,a.cookie);assert.equal((await call(env,'master-confirm',{code:a.code},a.cookie)).status,400);
 now+=600001;assert.equal((await call(env,'master-confirm',{code:b.code},b.cookie)).status,400);
});
test('only one concurrent confirmation can issue a master session and logout cancels pending login',async t=>{
 const {env,sent}=await fixture(t),a=await start(env,sent);
 const results=await Promise.all([call(env,'master-confirm',{code:a.code},a.cookie),call(env,'master-confirm',{code:a.code},a.cookie)]);
 assert.deepEqual(results.map(r=>r.status).sort(),[200,400]);assert.equal(env.sqlite.prepare('SELECT COUNT(*) n FROM account_sessions').get().n,1);
 let now=Date.now()+61000;t.mock.method(Date,'now',()=>now);const b=await start(env,sent);await call(env,'logout',{},b.cookie);assert.equal((await call(env,'master-confirm',{code:b.code},b.cookie)).status,400);
});
test('missing or failing email never grants master access; hosting owner and old sessions cannot bypass MFA',async t=>{
 const {env,sent}=await fixture(t);delete env.RESEND_API_KEY;
 assert.equal((await call(env,'master-login',{identifier:'test-master',password})).status,503);
 assert.equal((await adminApi(new Request('https://shop.test/api/admin/products',{headers:{'oai-authenticated-user-id':'test-owner'}}),env,'list')).status,401);
 const session=await accountApi(new Request('https://shop.test/api/session',{headers:{'oai-authenticated-user-id':'test-owner'}}),env,'session');assert.equal((await session.json()).master,false);
 env.sqlite.prepare("INSERT INTO account_sessions (token_hash,principal_id,kind,auth_version,expires_at,created_at) VALUES (?,'master','master',?,?,?)").run(digest('e'.repeat(64)),digest(env.MASTER_PASSWORD_HASH),Date.now()+100000,Date.now());
 assert.equal((await admin(env,'__Host-simao_session='+'e'.repeat(64))).status,401);
 env.RESEND_API_KEY='local-only';t.mock.method(globalThis,'fetch',async()=>Response.json({error:'offline'},{status:503}));assert.equal((await call(env,'master-login',{identifier:'test-master',password})).status,503);
 assert.equal(env.sqlite.prepare('SELECT COUNT(*) n FROM master_login_challenges').get().n,0);assert.equal(sent.length,0);
});
test('changing credentials invalidates pending codes',async t=>{
 const {env,sent}=await fixture(t),a=await start(env,sent);env.MASTER_PASSWORD_HASH=await hashPassword(password+' rotated');
 assert.equal((await call(env,'master-confirm',{code:a.code},a.cookie)).status,400);
});
test('password changes require a recent code and guesses without a challenge cannot consume another user code budget',async t=>{
 const {env,sent}=await fixture(t),a=await start(env,sent);
 for(let i=0;i<25;i++)assert.equal((await call(env,'master-confirm',{code:'00000000'})).status,400);
 assert.equal(env.sqlite.prepare('SELECT tries FROM master_login_challenges').get().tries,0);
 const verified=await call(env,'master-confirm',{code:a.code},a.cookie);assert.equal(verified.status,200);
 const cookie=verified.headers.getSetCookie().find(x=>x.startsWith('__Host-simao_session=')).split(';')[0];
 env.sqlite.prepare("UPDATE account_sessions SET created_at=? WHERE kind='master'").run(Date.now()-600001);
 assert.equal((await call(env,'master-password',{currentPassword:password,password:password+' new'},cookie)).status,401);
});
test('HSTS is applied to HTTPS responses, including errors, without changing HTTP local preview',()=>{
 for(const status of [200,401,503]){const r=securityHeaders(new Request('https://shop.test/'),new Response('body',{status}));assert.equal(r.headers.get('strict-transport-security'),'max-age=31536000');assert.equal(r.status,status);assert.equal(r.headers.get('x-content-type-options'),'nosniff');}
 assert.equal(securityHeaders(new Request('http://localhost/'),new Response('body')).headers.get('strict-transport-security'),null);
});
