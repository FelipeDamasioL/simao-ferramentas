import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {accountApi} from '../lib/account-api.mjs';
import {adminApi} from '../lib/admin-api.mjs';
import {hashPassword,verifyPassword,digest} from '../lib/account-crypto.mjs';
import {validDocument} from '../lib/customer-validation.mjs';
import {beginLoginAttempt,finishLoginAttempt} from '../lib/account-rate-limit.mjs';
const password='Local test account password 2026!';
const profile=(type='PF')=>({type,name:type==='PF'?'Cliente de Teste':'Empresa de Teste',document:type==='PF'?'52998224725':'12ABC34501DE35',phone:'63999999999',tradeName:type==='PJ'?'Teste':'',stateRegistration:type==='PJ'?'ISENTO':'',contactName:type==='PJ'?'Responsável de Teste':'',postalCode:'77800000',street:'Rua de Teste',number:'10',complement:'',district:'Centro',city:'Araguaína',state:'TO'});
function setup(){const sqlite=new DatabaseSync(':memory:');const dir=new URL('../drizzle/',import.meta.url);for(const name of fs.readdirSync(dir).filter(n=>n.endsWith('.sql')).sort())sqlite.exec(fs.readFileSync(new URL(name,dir),'utf8'));function prepare(sql){let values=[];return {bind(...v){values=v;return this;},async first(){return sqlite.prepare(sql).get(...values)||null;},async all(){return {results:sqlite.prepare(sql).all(...values)};},run(){return {meta:{changes:Number(sqlite.prepare(sql).run(...values).changes)}};}};}const DB={prepare,async batch(statements){sqlite.exec('BEGIN');try{const results=statements.map(s=>s.run());sqlite.exec('COMMIT');return results;}catch(error){sqlite.exec('ROLLBACK');throw error;}}};return {DB,AUTH_RATE_SECRET:'test-only-key',MASTER_USER_ID:'owner',MASTER_LOGIN:'local-master'};}
function request(action,body,cookie='',options={}){return new Request('https://shop.test/api/account/'+action,{method:body===undefined?'GET':'POST',headers:{origin:'https://shop.test','content-type':'application/json','cf-connecting-ip':options.ip||'127.0.0.1',...(cookie?{cookie}:{}),...options.headers},body:body===undefined?undefined:JSON.stringify(body)});}
const call=(env,action,body,cookie='',options={})=>accountApi(request(action,body,cookie,options),env,action);
async function lockAccount(env,identifier='one@example.test'){
 for(let i=0;i<5;i++)assert.equal((await call(env,'login',{identifier,password:'incorrect'},'',{ip:`203.0.113.${i}`})).status,i<4?401:429);
}
function mockUnlockMail(t,env){
 Object.assign(env,{RESEND_API_KEY:'test-only',MAIL_FROM:'Loja <conta@mail.shop.test>',SITE_ORIGIN:'https://shop.test',MASTER_EMAIL:'owner@example.test'});
 const sent=[];t.mock.method(globalThis,'fetch',async(url,options)=>{assert.equal(url,'https://api.resend.com/emails');sent.push(JSON.parse(options.body));return Response.json({id:'test-message'});});return sent;
}
const mailedCode=mail=>mail.text.match(/código de desbloqueio é: (\d{8})/)[1];
async function completeMasterLogin(env,sent,action='master-login'){const login=await call(env,action,{identifier:'local-master',password});assert.equal(login.status,202);assert.equal((await login.clone().json()).mfaRequired,true);const pending=login.headers.get('set-cookie').split(';')[0];const code=sent.at(-1).text.match(/é: (\d{8})/)[1];return call(env,'master-confirm',{code},pending);}
async function savedMaster(env){await env.DB.prepare('INSERT INTO master_credentials (id,password_hash,updated_at) VALUES (1,?,?)').bind(env.MASTER_PASSWORD_HASH,Date.now()).run();}

async function register(env,email='one@example.test',type='PF'){const r=await call(env,'register',{email,password,profile:profile(type)});assert.equal(r.status,201,await r.clone().text());return {data:await r.json(),cookie:r.headers.get('set-cookie').split(';')[0]};}

test('customers still need twelve characters when registering or changing their password',async()=>{
 const env=setup();
 for(const short of ['Eight8!x','Eleven11!xx']){
  const denied=await call(env,'register',{email:'short@example.test',password:short,profile:profile()});assert.equal(denied.status,400);
  assert.match((await denied.json()).error,/12 a 128/);
 }
 const customer=await register(env);
 const denied=await call(env,'password',{currentPassword:password,password:'Eight8!x'},customer.cookie);assert.equal(denied.status,400);
 assert.equal((await call(env,'master-password',{currentPassword:password,password:'Eight8!x'},customer.cookie)).status,401);
 assert.equal((await call(env,'password',{currentPassword:password,password:'Twelve12!xxx'},customer.cookie)).status,200);
});
test('password storage uses unique scrypt salts and rejects incorrect or malformed hashes',async()=>{const a=await hashPassword(password),b=await hashPassword(password);assert.notEqual(a,b);assert(!a.includes(password));assert(await verifyPassword(password,a));assert.equal(await verifyPassword('incorrect',a),false);assert.equal(await verifyPassword(password,null),false);});
test('CPF and both numeric/alphanumeric CNPJ check digits are validated',()=>{assert(validDocument('52998224725','PF'));assert(!validDocument('11111111111','PF'));assert(!validDocument('52998224724','PF'));assert(validDocument('11944835000116','PJ'));assert(validDocument('12ABC34501DE35','PJ'));assert(!validDocument('12ABC34501DE36','PJ'));});
test('PF/PJ registration persists private profiles and never accepts master privileges',async()=>{const env=setup();for(const type of ['PF','PJ']){const a=await register(env,type+'@example.test',type);const me=await (await call(env,'profile',undefined,a.cookie)).json();assert.equal(me.profile.type,type);assert.equal(me.email,type.toLowerCase()+'@example.test');assert(!('password_hash' in me));const session=await (await call(env,'session',undefined,a.cookie)).json();assert.equal(session.master,false);assert(!JSON.stringify(session).includes(profile(type).document));const forbidden=await adminApi(request('admin',undefined,a.cookie),env,'list');assert.equal(forbidden.status,403);}
 assert.equal((await call(env,'register',{email:'new@example.test',password,profile:profile(),role:'master'})).status,400);
 assert.equal((await call(env,'register',{email:'new@example.test',password,profile:{...profile(),id:'owner'}})).status,400);
 assert.equal((await call(env,'register',{email:'new@example.test',password,profile:{...profile(),document:'00000000000'}})).status,400);
 const row=await env.DB.prepare('SELECT * FROM customer_accounts LIMIT 1').first();assert(!row.password_hash.includes(password));assert.equal(row.email_verified,0);
});
test('session cookie is host-only/HttpOnly/Secure and logout/expiry reject reused tokens',async()=>{const env=setup();await register(env);const r=await call(env,'login',{identifier:'ONE@example.test',password});const header=r.headers.get('set-cookie');assert(header.includes('HttpOnly'));assert(header.includes('Secure'));assert(header.includes('SameSite=Lax'));assert(!header.includes('Domain='));assert(header.startsWith('__Host-'));const cookie=header.split(';')[0];const token=cookie.split('=')[1];const row=await env.DB.prepare('SELECT token_hash FROM account_sessions WHERE token_hash=?').bind(digest(token)).first();assert(row);assert.notEqual(row.token_hash,token);
 assert.equal((await call(env,'logout',{},cookie)).status,200);assert.equal((await call(env,'profile',undefined,cookie)).status,401);
 const second=await call(env,'login',{identifier:'one@example.test',password});const c=second.headers.get('set-cookie').split(';')[0];await env.DB.prepare('UPDATE account_sessions SET expires_at=0').run();assert.equal((await call(env,'profile',undefined,c)).status,401);
});
test('profile writes cannot select another account; CSRF and customer-to-master escalation fail',async()=>{const env=setup(),a=await register(env),b=await register(env,'two@example.test');const changed={...profile(),name:'Nome alterado'};assert.equal((await call(env,'profile',changed,a.cookie)).status,200);assert.equal((await(await call(env,'profile',undefined,b.cookie)).json()).profile.name,'Cliente de Teste');assert.equal((await call(env,'profile',{...changed,id:'other'},a.cookie)).status,400);assert.equal((await call(env,'profile',changed,a.cookie,{headers:{origin:'https://evil.test'}})).status,403);assert.equal((await call(env,'logout',{},a.cookie,{headers:{origin:'https://evil.test'}})).status,403);
 const admin=await adminApi(request('admin',undefined,a.cookie,{headers:{'oai-authenticated-user-id':'owner'}}),env,'list');assert.equal(admin.status,403);
});
test('master username is exclusive and secret rotation invalidates master sessions',async t=>{const env=setup();env.MASTER_PASSWORD_HASH=await hashPassword(password);await register(env,'local-master@example.test');await savedMaster(env);const sent=mockUnlockMail(t,env);const login=await completeMasterLogin(env,sent);assert.equal(login.status,200);const cookie=login.headers.get('set-cookie').split(';')[0];assert.equal((await(await call(env,'session',undefined,cookie)).json()).master,true);assert.equal((await adminApi(request('admin',undefined,cookie),env,'list')).status,200);assert.equal((await call(env,'profile',undefined,cookie)).status,403);assert.equal((await call(env,'master-login',{identifier:'local-master@example.test',password})).status,401);env.MASTER_PASSWORD_HASH=await hashPassword(password+'changed');assert.equal((await adminApi(request('admin',undefined,cookie),env,'list')).status,401);});
test('shared login accepts the owner username, redirects to admin and keeps customers separate',async t=>{
 const env=setup();env.MASTER_PASSWORD_HASH=await hashPassword(password);await register(env,'local-master@example.test');
 await savedMaster(env);const sent=mockUnlockMail(t,env);const login=await completeMasterLogin(env,sent,'login');assert.equal(login.status,200);assert.equal((await login.json()).redirect,'/admin/');const cookie=login.headers.get('set-cookie').split(';')[0];assert.equal((await(await call(env,'session',undefined,cookie)).json()).master,true);assert.equal((await adminApi(request('admin',undefined,cookie),env,'list')).status,200);
 assert.equal((await call(env,'login',{identifier:'local-master',password:'incorrect'})).status,401);
 for(const identifier of ['another-user','master','local-master-2','name@','@example.test']){const invalid=await call(env,'login',{identifier,password});assert.equal(invalid.status,400);assert.match((await invalid.json()).error,/@/);}
 const customer=await call(env,'login',{identifier:'local-master@example.test',password});assert.equal(customer.status,200);assert.equal((await customer.json()).redirect,'/minha-conta/');const customerCookie=customer.headers.get('set-cookie').split(';')[0];assert.equal((await adminApi(request('admin',undefined,customerCookie),env,'list')).status,403);
});
test('both login forms share the same owner attempt limit',async()=>{
 const env=setup();env.MASTER_PASSWORD_HASH=await hashPassword(password);
 for(let i=0;i<5;i++)assert.equal((await call(env,i%2?'master-login':'login',{identifier:'local-master',password:'incorrect'})).status,i<4?401:429);
 assert.equal((await call(env,'login',{identifier:'local-master',password})).status,429);assert.equal((await call(env,'master-login',{identifier:'local-master',password})).status,429);
});
test('five failures lock a customer across IPs and casing with no automatic time unlock',async t=>{
 const env=setup();await register(env);let now=Date.now();t.mock.method(Date,'now',()=>now);
 for(let i=0;i<4;i++){assert.equal((await call(env,'login',{identifier:i%2?' ONE@EXAMPLE.TEST ':'one@example.test',password:'incorrect'},'',{ip:`192.0.2.${i}`})).status,401);now+=60_000;}
 const fifth=await call(env,'login',{identifier:'one@example.test',password:'incorrect'});
 assert.equal(fifth.status,429);assert.equal(fifth.headers.get('Retry-After'),null);assert.equal((await fifth.json()).code,'LOGIN_LOCKED');
 assert.equal(fifth.headers.get('set-cookie'),null);
 now+=60_000;
 const denied=await call(env,'login',{identifier:'ONE@example.test',password},'',{ip:'198.51.100.2'});
 assert.equal(denied.status,429);assert.equal(denied.headers.get('Retry-After'),null);assert.equal(denied.headers.get('set-cookie'),null);
 now+=30*86400_000;
 assert.equal((await call(env,'login',{identifier:'one@example.test',password})).status,429);
});
test('a correct fifth attempt succeeds and clears earlier failures; unknown accounts get the same lock response',async()=>{
 const env=setup();await register(env);
 for(let i=0;i<4;i++)assert.equal((await call(env,'login',{identifier:'one@example.test',password:'incorrect'})).status,401);
 assert.equal((await call(env,'login',{identifier:'one@example.test',password})).status,200);
 assert.equal((await call(env,'login',{identifier:'one@example.test',password:'incorrect'})).status,401);
 for(let i=0;i<5;i++){const r=await call(env,'login',{identifier:'absent@example.test',password:'incorrect'});assert.equal(r.status,i<4?401:429);if(i===4){assert.match((await r.json()).error,/Limite de 5 tentativas/);assert.equal(r.headers.get('Retry-After'),null);}}
});
test('concurrent login requests cannot exceed five reserved password checks',async()=>{
 const env=setup();await register(env);
 const replies=await Promise.all(Array.from({length:20},(_,i)=>call(env,'login',{identifier:'one@example.test',password:'incorrect'},'',{ip:`192.0.2.${i}`})));
 assert.equal(replies.filter(r=>r.status===401).length,4);assert.equal(replies.filter(r=>r.status===429).length,16);
 assert(replies.every(r=>!r.headers.has('set-cookie')));
 const rows=(await env.DB.prepare('SELECT hits FROM account_login_security').all()).results;assert.equal(Math.max(...rows.map(r=>r.hits)),5);
});
test('successful verification cannot erase another in-flight login attempt',async()=>{
 const env=setup(),r=request('login',{identifier:'one@example.test',password});
 const first=await beginLoginAttempt(r,env,'login','one@example.test');
 const second=await beginLoginAttempt(r,env,'login','one@example.test');
 await finishLoginAttempt(env,first,true);await finishLoginAttempt(env,second,false);
 assert.equal((await env.DB.prepare('SELECT hits FROM account_login_security WHERE key=?').bind(first.key).first()).hits,2);
});
test('IP throttling also stops guesses spread over many accounts and both login routes',async t=>{
 const env=setup();env.MASTER_PASSWORD_HASH=await hashPassword(password);
 for(let i=0;i<40;i++)assert.equal((await call(env,i%2?'master-login':'login',{identifier:`absent-${i}@example.test`,password:'incorrect'})).status,401);
 assert.equal((await call(env,'master-login',{identifier:'local-master',password})).status,429);
 mockUnlockMail(t,env);assert.equal((await call(env,'master-login',{identifier:'local-master',password},'',{ip:'192.0.2.2'})).status,202);
});
test('recovery is one-use, rotates password, and revokes existing sessions',async()=>{const env=setup(),a=await register(env);const r=await call(env,'recover',{email:'one@example.test',code:a.data.recoveryCode,password:password+'new'});assert.equal(r.status,200);assert.notEqual((await r.json()).recoveryCode,a.data.recoveryCode);assert.equal((await call(env,'profile',undefined,a.cookie)).status,401);assert.equal((await call(env,'recover',{email:'one@example.test',code:a.data.recoveryCode,password})).status,400);assert.equal((await call(env,'login',{identifier:'one@example.test',password})).status,401);assert.equal((await call(env,'login',{identifier:'one@example.test',password:password+'new'})).status,200);});
test('password change requires the current password and rotates every existing session',async()=>{const env=setup(),a=await register(env);assert.equal((await call(env,'password',{currentPassword:'wrong',password:password+'new'},a.cookie)).status,401);const changed=await call(env,'password',{currentPassword:password,password:password+'new'},a.cookie);assert.equal(changed.status,200);const newCookie=changed.headers.get('set-cookie').split(';')[0];assert.equal((await call(env,'profile',undefined,a.cookie)).status,401);assert.equal((await call(env,'profile',undefined,newCookie)).status,200);});
test('persisted rate limits reject repeated guesses and duplicates preserve the original account',async()=>{const env=setup();await register(env);assert.equal((await call(env,'register',{email:'ONE@example.test',password,profile:profile()})).status,409);for(let i=0;i<5;i++)assert.equal((await call(env,'login',{identifier:'absent@example.test',password})).status,i<4?401:429);assert.equal((await call(env,'login',{identifier:'absent@example.test',password})).status,429);const limits=(await env.DB.prepare('SELECT key FROM account_rate_limits').all()).results;assert(limits.every(r=>!r.key.includes('@')&&r.key.length===64));});
test('email verification and reset links expire, are single-use and bind only to their account',async()=>{const env=setup(),a=await register(env);const row=await env.DB.prepare('SELECT id FROM customer_accounts').first(),reset='a'.repeat(64),verify='b'.repeat(64);await env.DB.prepare('UPDATE customer_accounts SET reset_hash=?,reset_expires=?,verify_hash=?,verify_expires=? WHERE id=?').bind(digest(reset),Date.now()+100000,digest(verify),Date.now()+100000,row.id).run();assert.equal((await call(env,'verify',{token:verify})).status,200);assert.equal((await call(env,'verify',{token:verify})).status,400);assert.equal((await call(env,'reset',{token:reset,password:password+'new'})).status,200);assert.equal((await call(env,'profile',undefined,a.cookie)).status,401);assert.equal((await call(env,'reset',{token:reset,password})).status,400);await env.DB.prepare('UPDATE customer_accounts SET reset_hash=?,reset_expires=1 WHERE id=?').bind(digest(reset),row.id).run();assert.equal((await call(env,'reset',{token:reset,password})).status,400);});
test('email recovery uses background delivery, fixed trusted origin and no personal data in messages',async t=>{const env=setup();await register(env);Object.assign(env,{RESEND_API_KEY:'test-only-provider-key',MAIL_FROM:'Loja <conta@mail.shop.test>',SITE_ORIGIN:'https://shop.test'});const sent=[],jobs=[];t.mock.method(globalThis,'fetch',async(url,options)=>{assert.equal(url,'https://api.resend.com/emails');sent.push(JSON.parse(options.body));return Response.json({id:'test-message'});});const background={waitUntil:job=>jobs.push(job)};
 const exists=await accountApi(request('recover-request',{email:'one@example.test'}),env,'recover-request',background);
 const absent=await accountApi(request('recover-request',{email:'nobody@example.test'}),env,'recover-request',background);
 assert.equal(exists.status,200);assert.deepEqual(await exists.json(),await absent.json());assert.equal(jobs.length,2);await Promise.all(jobs);assert.equal(sent.length,1);assert.equal(sent[0].to[0],'one@example.test');assert(!sent[0].text.includes(profile().document));assert(!sent[0].text.includes(password));assert(sent[0].text.includes('https://shop.test/recuperar-senha/#token='));const raw=sent[0].text.match(/#token=([a-f0-9]{64})/)[1],row=await env.DB.prepare('SELECT reset_hash,reset_expires FROM customer_accounts').first();assert.equal(row.reset_hash,digest(raw));assert(row.reset_expires>Date.now());
});


test('email unlock is bound to the account, one-use, hashed and does not create a session',async t=>{
 const env=setup();await register(env);await register(env,'two@example.test');const sent=mockUnlockMail(t,env);await lockAccount(env);await lockAccount(env,'two@example.test');
 const r=await call(env,'unlock-request',{identifier:' ONE@EXAMPLE.TEST '});assert.equal(r.status,200);assert.equal(sent.length,1);assert.deepEqual(sent[0].to,['one@example.test']);assert(!sent[0].text.includes(password));assert(!sent[0].text.includes(profile().document));
 const code=mailedCode(sent[0]),row=await env.DB.prepare('SELECT code_hash FROM account_login_security WHERE code_hash IS NOT NULL').first();assert.equal(row.code_hash.length,64);assert.notEqual(row.code_hash,code);
 assert.equal((await call(env,'unlock-confirm',{identifier:'two@example.test',code})).status,400);
 const confirmed=await call(env,'unlock-confirm',{identifier:'one@example.test',code});assert.equal(confirmed.status,200);assert.equal(confirmed.headers.get('set-cookie'),null);
 assert.equal((await call(env,'unlock-confirm',{identifier:'one@example.test',code})).status,400);assert.equal((await call(env,'login',{identifier:'one@example.test',password})).status,200);assert.equal((await call(env,'login',{identifier:'two@example.test',password})).status,429);
});
test('unknown and unlocked email requests return the same generic response and do not send mail',async t=>{
 const env=setup();await register(env);const sent=mockUnlockMail(t,env),jobs=[];
 const a=await accountApi(request('unlock-request',{identifier:'one@example.test'}),env,'unlock-request',{waitUntil:p=>jobs.push(p)}),b=await accountApi(request('unlock-request',{identifier:'absent@example.test'}),env,'unlock-request',{waitUntil:p=>jobs.push(p)});assert.equal(a.status,200);assert.deepEqual(await a.json(),await b.json());assert.equal(jobs.length,2);await Promise.all(jobs);assert.equal(sent.length,0);
});
test('expired codes, password reset and an offline recovery code never clear a login lock',async t=>{
 const env=setup(),registered=await register(env),sent=mockUnlockMail(t,env);await lockAccount(env);await call(env,'unlock-request',{identifier:'one@example.test'});await env.DB.prepare('UPDATE account_login_security SET code_expires=1').run();assert.equal((await call(env,'unlock-confirm',{identifier:'one@example.test',code:mailedCode(sent[0])})).status,400);
 assert.equal((await call(env,'recover',{email:'one@example.test',code:registered.data.recoveryCode,password:password+'new'})).status,200);assert.equal((await call(env,'login',{identifier:'one@example.test',password:password+'new'})).status,429);
 const reset='c'.repeat(64);await env.DB.prepare('UPDATE customer_accounts SET reset_hash=?,reset_expires=?').bind(digest(reset),Date.now()+60000).run();assert.equal((await call(env,'reset',{token:reset,password:password+'new2'})).status,200);assert.equal((await call(env,'login',{identifier:'one@example.test',password:password+'new2'})).status,429);
});
test('five wrong code checks exhaust the code across IPs and parallel guesses',async t=>{
 const env=setup();await register(env);const sent=mockUnlockMail(t,env);await lockAccount(env);await call(env,'unlock-request',{identifier:'one@example.test'});const code=mailedCode(sent[0]),wrong=code==='00000000'?'11111111':'00000000';
 const replies=await Promise.all(Array.from({length:10},(_,i)=>call(env,'unlock-confirm',{identifier:'one@example.test',code:wrong},'',{ip:'192.0.2.'+i})));assert(replies.every(r=>r.status===400));assert.equal((await env.DB.prepare('SELECT code_tries FROM account_login_security').first()).code_tries,5);assert.equal((await call(env,'unlock-confirm',{identifier:'one@example.test',code})).status,400);assert.equal((await call(env,'login',{identifier:'one@example.test',password})).status,429);
});
test('resending invalidates the old code and mail limits cannot unlock the account',async t=>{
 const env=setup();await register(env);const sent=mockUnlockMail(t,env);await lockAccount(env);let now=Date.now();t.mock.method(Date,'now',()=>now);await call(env,'unlock-request',{identifier:'one@example.test'});const old=mailedCode(sent[0]);now+=61000;await call(env,'unlock-request',{identifier:'one@example.test'});assert.equal(sent.length,2);assert.equal((await call(env,'unlock-confirm',{identifier:'one@example.test',code:old})).status,400);now+=61000;await call(env,'unlock-request',{identifier:'one@example.test'});assert.equal((await call(env,'unlock-request',{identifier:'one@example.test'})).status,429);assert.equal((await call(env,'login',{identifier:'one@example.test',password})).status,429);assert.equal((await call(env,'unlock-confirm',{identifier:'one@example.test',code:mailedCode(sent[2])})).status,200);
});
test('master uses its configured mailbox and both login forms remain locked until confirmation',async t=>{
 const env=setup();env.MASTER_PASSWORD_HASH=await hashPassword(password);const sent=mockUnlockMail(t,env);await lockAccount(env,'local-master');await call(env,'unlock-request',{identifier:'LOCAL-MASTER'});assert.deepEqual(sent[0].to,['owner@example.test']);assert.equal((await call(env,'master-login',{identifier:'local-master',password})).status,429);assert.equal((await call(env,'unlock-confirm',{identifier:'local-master',code:mailedCode(sent[0])})).status,200);assert.equal((await call(env,'master-login',{identifier:'local-master',password})).status,202);
});
test('delivery failure, missing mail config, invalid input and cross-origin requests do not unlock',async t=>{
 const env=setup();await register(env);await lockAccount(env);assert.equal((await call(env,'unlock-request',{identifier:'one@example.test'})).status,503);const sent=mockUnlockMail(t,env);t.mock.method(globalThis,'fetch',async()=>Response.json({error:'unavailable'},{status:503}));assert.equal((await call(env,'unlock-request',{identifier:'one@example.test'})).status,200);assert.equal((await env.DB.prepare('SELECT code_hash FROM account_login_security').first()).code_hash,null);assert.equal((await call(env,'login',{identifier:'one@example.test',password})).status,429);assert.equal((await call(env,'unlock-confirm',{identifier:'one@example.test',code:'12345678'},'',{headers:{origin:'https://evil.test'}})).status,403);assert.equal((await call(env,'unlock-request',{identifier:'one@example.test',email:'attacker@example.test'})).status,400);
});
test('simultaneous valid code submissions consume the challenge exactly once',async t=>{
 const env=setup();await register(env);const sent=mockUnlockMail(t,env);await lockAccount(env);await call(env,'unlock-request',{identifier:'one@example.test'});const code=mailedCode(sent[0]);const replies=await Promise.all(Array.from({length:5},()=>call(env,'unlock-confirm',{identifier:'one@example.test',code})));assert.equal(replies.filter(r=>r.status===200).length,1);assert.equal(replies.filter(r=>r.status===400).length,4);
});
test('an in-flight successful login cannot bypass a fifth attempt or erase a newer generation',async()=>{
 const env=setup(),r=request('login',{}),first=await beginLoginAttempt(r,env,'login','one@example.test');for(let i=0;i<4;i++)await beginLoginAttempt(r,env,'login','one@example.test');await assert.rejects(finishLoginAttempt(env,first,true),error=>error.code==='LOGIN_LOCKED');await env.DB.prepare('DELETE FROM account_login_security').run();const newer=await beginLoginAttempt(r,env,'login','one@example.test');await assert.rejects(finishLoginAttempt(env,first,true),error=>error.status===409);assert.equal((await env.DB.prepare('SELECT generation FROM account_login_security').first()).generation,newer.generation);
});
