import {api,json,ApiError,readJson,requireSameOrigin} from './admin-security.mjs';
import {hashPassword,verifyPassword,token,digest} from './account-crypto.mjs';
import {readSession,createSession,destroySession} from './account-session.mjs';
import {strictObject,emailAddress,newPassword,loginPassword,validateProfile} from './customer-validation.mjs';
import {limitRequest,rateLimit,beginLoginAttempt,finishLoginAttempt} from './account-rate-limit.mjs';
import {mailEnabled,sendAccountMail} from './account-mail.mjs';
import {requestUnlock,confirmUnlock} from './account-unlock.mjs';
import {masterCredentials,newMasterPassword} from './master-credentials.mjs';
import {startMasterMfa,confirmMasterMfa,cancelMasterMfa,mfaCookie} from './master-mfa.mjs';
const invalidLogin=()=>new ApiError(401,'E-mail, usuário ou senha incorretos. Confira e tente novamente.');
function withCookie(data,cookie,status=200){const response=json(data,status);response.headers.set('Set-Cookie',cookie);return response;}
const publicUser=s=>({id:s.id,email:s.email,name:s.profile?.name||s.name,type:s.profile?.type,emailVerified:s.emailVerified,mustChangePassword:!!s.mustChangePassword});
async function requireCustomer(request,env,allowTemporary=false){const session=await readSession(request,env);if(!session)throw new ApiError(401,'Entre na sua conta para continuar.');if(session.kind!=='customer')throw new ApiError(403,'Este cadastro pertence a uma conta de cliente.');if(session.mustChangePassword&&!allowTemporary)throw new ApiError(403,'Crie sua nova senha em Minha conta antes de continuar.');return session;}
const recoveryCode=()=>token().slice(0,32).match(/.{4}/g).join('-').toUpperCase();
function recoveryDigest(code){return digest('recovery:'+code.replaceAll('-','').toLowerCase());}
export async function sessionData(request,env){
 const s=await readSession(request,env);
 if(s)return {user:publicUser(s),master:s.kind==='master',provider:'store',emailEnabled:mailEnabled(env)};
 return {user:null,master:false,provider:null,emailEnabled:mailEnabled(env)};
}
export function accountApi(request,env,action,background={}){return api(async()=>{
 if(request.method!=='GET')requireSameOrigin(request);
 if(!env.DB)throw new ApiError(503,'O acesso está indisponível. Tente novamente.');
 if(action==='session')return json(await sessionData(request,env));
 if(action==='logout'){await cancelMasterMfa(request,env);const response=withCookie({ok:true,platformSignout:!!request.headers.get('oai-authenticated-user-id')},await destroySession(request,env));response.headers.append('Set-Cookie',mfaCookie(request,'',0));return response;}
 if(action==='profile'){
  const session=await requireCustomer(request,env);
  if(request.method==='GET')return json({email:session.email,emailVerified:session.emailVerified,profile:session.profile});
  const profile=validateProfile(await readJson(request));
  const result=await env.DB.prepare('UPDATE customer_accounts SET profile_json=?,updated_at=? WHERE id=? AND auth_version=?').bind(JSON.stringify(profile),Date.now(),session.id,session.version).run();
  if(result.meta.changes!==1)throw new ApiError(409,'Sua sessão mudou. Entre novamente.');
  return json({profile});
 }
 if(action==='verify-request'){
  const s=await requireCustomer(request,env);
  await limitRequest(request,env,'verify',s.id,3,3600);
  if(s.emailVerified)return json({message:'Seu e-mail já está confirmado.'});
  if(!mailEnabled(env))throw new ApiError(503,'A confirmação por e-mail ainda está sendo configurada. Seu cadastro está salvo.');
  const sent=await sendAccountMail(env,{id:s.id,email:s.email,auth_version:s.version},'verify');
  if(!sent)throw new ApiError(503,'Não foi possível enviar o e-mail agora. Tente novamente mais tarde.');
  return json({message:'Enviamos um link de confirmação. Confira sua caixa de entrada e o spam.'});
 }
 const body=await readJson(request);
 if(action==='master-confirm'){
  strictObject(body,['code']);const credentials=await confirmMasterMfa(request,env,body.code);
  const response=withCookie({ok:true,mustChangePassword:credentials.mustChangePassword,redirect:credentials.mustChangePassword?'/acesso-master/?senha=1':'/admin/'},await createSession(request,env,'master','master',credentials.version));
  response.headers.append('Set-Cookie',mfaCookie(request,'',0));return response;
 }
 if(action==='master-password'){
  strictObject(body,['currentPassword','password']);const s=await readSession(request,env);
  if(!s||s.kind!=='master')throw new ApiError(401,'Entre com sua senha e confirme o código por e-mail.');
  if(Date.now()-s.authenticatedAt>600000)throw new ApiError(401,'Para trocar a senha, entre novamente e confirme um novo código.');
  await limitRequest(request,env,'master-password','master',5,3600);
  const password=newMasterPassword(body.password),current=loginPassword(body.currentPassword),credentials=await masterCredentials(env);
  if(!await verifyPassword(current,credentials.hash))throw new ApiError(401,'A senha atual está incorreta.');
  if(await verifyPassword(password,credentials.hash)||await verifyPassword(password,env.MASTER_PASSWORD_HASH))throw new ApiError(400,'Escolha uma senha nova, diferente das senhas anteriores.');
  const hash=await hashPassword(password),now=Date.now();
  const result=credentials.mustChangePassword
   ?await env.DB.prepare('INSERT OR IGNORE INTO master_credentials (id,password_hash,updated_at) VALUES (1,?,?)').bind(hash,now).run()
   :await env.DB.prepare('UPDATE master_credentials SET password_hash=?,updated_at=? WHERE id=1 AND password_hash=?').bind(hash,now,credentials.hash).run();
  if(result.meta.changes!==1)throw new ApiError(409,'A senha mudou em outra sessão. Entre novamente.');
  await env.DB.batch([env.DB.prepare("DELETE FROM account_sessions WHERE kind='master'"),env.DB.prepare('DELETE FROM master_login_challenges')]);
  return withCookie({ok:true,message:'Senha atualizada. Entre com a nova senha e confirme o código por e-mail.',redirect:'/acesso-master/?atualizada=1'},await destroySession(request,env));
 }
 if(action==='unlock-request'){
  strictObject(body,['identifier']);return json(await requestUnlock(request,env,body.identifier,background));
 }
 if(action==='unlock-confirm'){
  strictObject(body,['identifier','code']);return json(await confirmUnlock(request,env,body.identifier,body.code));
 }
 if(action==='register'){
  strictObject(body,['email','password','profile']);
  const email=emailAddress(body.email),password=newPassword(body.password),profile=validateProfile(body.profile);
  await limitRequest(request,env,'register',email,4,3600);
  await rateLimit(env,'register:ip-hour',request.headers.get('cf-connecting-ip')||'unknown',10,3600);
  const passwordHash=await hashPassword(password),code=recoveryCode(),id=crypto.randomUUID(),now=Date.now();
  try{await env.DB.prepare('INSERT INTO customer_accounts (id,email,password_hash,profile_json,recovery_hash,created_at,updated_at) VALUES (?,?,?,?,?,?,?)').bind(id,email,passwordHash,JSON.stringify(profile),recoveryDigest(code),now,now).run();}
  catch(error){if(/UNIQUE constraint failed/i.test(String(error)))throw new ApiError(409,'Não foi possível criar a conta com este e-mail. Tente entrar ou recuperar o acesso.');throw error;}
  const cookie=await createSession(request,env,'customer',id,1);
  let emailSent=false;try{emailSent=await sendAccountMail(env,{id,email,auth_version:1},'verify');}catch{}
  return withCookie({ok:true,recoveryCode:code,emailSent},cookie,201);
 }
 if(action==='login'||action==='master-login'){
  strictObject(body,['identifier','password']);
  const password=loginPassword(body.password),identifier=typeof body.identifier==='string'?body.identifier.trim().toLowerCase().slice(0,254):'';
  const masterLogin=action==='master-login'||(env.MASTER_LOGIN&&identifier===env.MASTER_LOGIN.toLowerCase());
  // Check whether the principal exists without creating durable rows for arbitrary names.
  const user=masterLogin?null:await env.DB.prepare('SELECT id,password_hash,auth_version FROM customer_accounts WHERE email=?').bind(identifier).first();
  const attempt=await beginLoginAttempt(request,env,masterLogin?'master-login':'login',identifier||'empty',{trackAccount:masterLogin?identifier===env.MASTER_LOGIN?.toLowerCase():!!user});
  if(masterLogin){
   if(!env.MASTER_LOGIN||!env.MASTER_PASSWORD_HASH)throw new ApiError(503,'O acesso master está sendo configurado.');
   const credentials=await masterCredentials(env);
   const valid=await verifyPassword(password,credentials.hash);
   const accepted=valid&&identifier===env.MASTER_LOGIN.toLowerCase();
   await finishLoginAttempt(env,attempt,accepted);
   if(!accepted)throw invalidLogin();
   return withCookie({mfaRequired:true,redirect:'/acesso-master/?codigo=1',message:'Enviamos um código ao e-mail do master. Confira também o spam.'},await startMasterMfa(request,env,credentials),202);
  }
  try{emailAddress(identifier);}catch{throw new ApiError(400,'Informe um e-mail válido com @, como nome@exemplo.com.');}
  const valid=await verifyPassword(password,user?.password_hash);
  await finishLoginAttempt(env,attempt,valid&&!!user);
  if(!valid||!user)throw invalidLogin();
  return withCookie({ok:true,redirect:'/minha-conta/'},await createSession(request,env,'customer',user.id,user.auth_version));
 }
 if(action==='password'){
  strictObject(body,['currentPassword','password']);
  const s=await requireCustomer(request,env,true),password=newPassword(body.password),current=loginPassword(body.currentPassword);
  if(s.mustChangePassword&&password===current)throw new ApiError(400,'Escolha uma senha diferente da senha temporária.');
  await limitRequest(request,env,'password',s.id);
  const user=await env.DB.prepare('SELECT password_hash FROM customer_accounts WHERE id=? AND auth_version=?').bind(s.id,s.version).first();
  if(!await verifyPassword(current,user?.password_hash))throw new ApiError(401,'A senha atual está incorreta.');
  const hash=await hashPassword(password),code=recoveryCode();
  const result=await env.DB.prepare('UPDATE customer_accounts SET password_hash=?,recovery_hash=?,auth_version=auth_version+1,must_change_password=0,reset_hash=NULL,verify_hash=NULL,updated_at=? WHERE id=? AND auth_version=?').bind(hash,recoveryDigest(code),Date.now(),s.id,s.version).run();
  if(result.meta.changes!==1)throw new ApiError(409,'A conta foi atualizada. Entre novamente.');
  await env.DB.prepare("DELETE FROM account_sessions WHERE principal_id=? AND kind='customer' AND auth_version<>?").bind(s.id,String(s.version+1)).run();
  return withCookie({ok:true,recoveryCode:code},await createSession(request,env,'customer',s.id,s.version+1));
 }
 if(action==='recover-request'){
  strictObject(body,['email']);const email=emailAddress(body.email);
  await limitRequest(request,env,'recover-mail',email,3,3600);
  if(!mailEnabled(env))throw new ApiError(503,'O envio de e-mails está sendo configurado. Use seu código de recuperação.');
  // Lookup and delivery run after the response so delivery latency cannot reveal an account.
  const delivery=(async()=>{const user=await env.DB.prepare('SELECT id,email,auth_version FROM customer_accounts WHERE email=?').bind(email).first();if(user)await sendAccountMail(env,user,'reset');})().catch(()=>{});
  if(background.waitUntil)background.waitUntil(delivery);else await delivery;
  return json({message:'Se houver uma conta com este e-mail, você receberá um link para redefinir a senha. Confira também o spam.'});
 }
 if(action==='recover'||action==='reset'){
  strictObject(body,action==='recover'?['email','code','password']:['token','password']);
  const password=newPassword(body.password),email=action==='recover'?emailAddress(body.email):'';
  await limitRequest(request,env,'recover',email);
  let user,hash;
  if(action==='recover'){
   if(typeof body.code!=='string'||!/^([A-Fa-f0-9]{4}-){7}[A-Fa-f0-9]{4}$/.test(body.code))throw new ApiError(400,'Confira o código de recuperação.');
   hash=recoveryDigest(body.code);user=await env.DB.prepare('SELECT id,auth_version FROM customer_accounts WHERE email=? AND recovery_hash=?').bind(email,hash).first();
  }else{
   if(typeof body.token!=='string'||!(/^[a-f0-9]{64}$/).test(body.token))throw new ApiError(400,'O link é inválido ou expirou. Solicite outro.');
   hash=digest(body.token);user=await env.DB.prepare('SELECT id,auth_version FROM customer_accounts WHERE reset_hash=? AND reset_expires>?').bind(hash,Date.now()).first();
  }
  if(!user)throw new ApiError(400,'O código ou link é inválido ou expirou. Confira ou solicite outro.');
  const passwordHash=await hashPassword(password),code=recoveryCode();
  const condition=action==='recover'?'recovery_hash=?':'reset_hash=? AND reset_expires>?';
  const result=await env.DB.prepare(`UPDATE customer_accounts SET password_hash=?,recovery_hash=?,auth_version=auth_version+1,must_change_password=0,reset_hash=NULL,verify_hash=NULL,email_verified=CASE WHEN ?=1 THEN 1 ELSE email_verified END,updated_at=? WHERE id=? AND auth_version=? AND ${condition}`).bind(passwordHash,recoveryDigest(code),action==='reset'?1:0,Date.now(),user.id,user.auth_version,hash,...(action==='reset'?[Date.now()]:[])).run();
  if(result.meta.changes!==1)throw new ApiError(400,'Este código ou link já foi utilizado.');
  await env.DB.prepare("DELETE FROM account_sessions WHERE principal_id=? AND kind='customer' AND auth_version<>?").bind(user.id,String(user.auth_version+1)).run();
  return json({ok:true,recoveryCode:code,message:'Senha atualizada. Entre com sua nova senha.'});
 }
 if(action==='verify'){
  strictObject(body,['token']);await limitRequest(request,env,'verify-link','');
  if(typeof body.token!=='string'||!(/^[a-f0-9]{64}$/).test(body.token))throw new ApiError(400,'O link é inválido ou expirou.');
  const result=await env.DB.prepare('UPDATE customer_accounts SET email_verified=1,verify_hash=NULL,verify_expires=NULL,updated_at=? WHERE verify_hash=? AND verify_expires>?').bind(Date.now(),digest(body.token),Date.now()).run();
  if(result.meta.changes!==1)throw new ApiError(400,'Este link já foi usado ou expirou. Solicite outro na sua conta.');
  return json({ok:true,message:'E-mail confirmado. Seu cadastro está pronto.'});
 }
 throw new ApiError(404,'Operação não encontrada.');
});}
