import {createCipheriv,createDecipheriv,randomBytes,createHash} from 'node:crypto';
import {Buffer} from 'node:buffer';
import {ApiError} from './admin-security.mjs';
import {strictObject} from './customer-validation.mjs';
export const shippingDefaults={enabled:false,environment:'sandbox',originPostalCode:'77823666',originStoreIndex:1,contactEmail:'',services:['1','2','17']};
// Jadlog and Loggi currently exclude NF-e in the documented API flow. Do not
// silently offer a declaration-of-content workaround for commercial shipments.
export const allowedServices=new Set(['1','2','17','33']);
export function validateShippingSettings(input){
 strictObject(input,['enabled','environment','originPostalCode','originStoreIndex','contactEmail','services']);
 if(typeof input.enabled!=='boolean'||!['sandbox','production'].includes(input.environment)||![0,1].includes(input.originStoreIndex))throw new ApiError(400,'Confira o ambiente e a loja de origem.');
 const originPostalCode=String(input.originPostalCode||'').replace(/[.\-\s]/g,'');
 if(!/^\d{8}$/.test(originPostalCode)||/^0{8}$/.test(originPostalCode))throw new ApiError(400,'Informe o CEP de origem com 8 dígitos.');
 const contactEmail=typeof input.contactEmail==='string'?input.contactEmail.trim():'';
 if(contactEmail.length>254||!/^[-\w.+]+@[\w.-]+\.[A-Za-z]{2,}$/.test(contactEmail))throw new ApiError(400,'Informe o e-mail de contato técnico para a SuperFrete.');
 if(!Array.isArray(input.services)||!input.services.length||input.services.length>4||input.services.some(s=>!allowedServices.has(s))||new Set(input.services).size!==input.services.length)throw new ApiError(400,'Selecione os serviços disponíveis para a integração.');
 if(input.enabled&&input.environment!=='production')throw new ApiError(400,'As cotações de teste não podem aparecer para clientes. Escolha produção para ativar.');
 return {...input,originPostalCode,contactEmail,services:[...input.services].sort()};
}
function key(env){if(!/^[a-f0-9]{64}$/.test(env.SUPERFRETE_CONFIG_KEY||''))throw new ApiError(503,'A proteção da integração ainda não foi configurada na hospedagem.');return createHash('sha256').update('simao-superfrete-v1:').update(env.SUPERFRETE_CONFIG_KEY).digest();}
export function encryptToken(env,token){if(typeof token!=='string'||token.length<20||token.length>4096||/\s/.test(token))throw new ApiError(400,'Confira o token da SuperFrete. Cole somente o token, sem Bearer.');const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key(env),iv);cipher.setAAD(Buffer.from('superfrete-token-v1'));const value=Buffer.concat([cipher.update(token,'utf8'),cipher.final()]);return [iv,cipher.getAuthTag(),value].map(b=>b.toString('base64url')).join('.');}
export function decryptToken(env,value){try{const [iv,tag,text]=value.split('.').map(s=>Buffer.from(s,'base64url'));const cipher=createDecipheriv('aes-256-gcm',key(env),iv);cipher.setAAD(Buffer.from('superfrete-token-v1'));cipher.setAuthTag(tag);return Buffer.concat([cipher.update(text),cipher.final()]).toString('utf8');}catch{throw new ApiError(503,'Reconecte a SuperFrete no painel master.');}}
export async function readShippingConfig(db){const row=await db.prepare('SELECT * FROM shipping_settings WHERE id=1').first();return {settings:row?{...shippingDefaults,...JSON.parse(row.data_json)}:{...shippingDefaults},version:row?.version||0,encrypted:row?.token_encrypted||'',testedAt:row?.tested_at||0};}
export function publicConfig(config){return {settings:config.settings,version:config.version,hasToken:!!config.encrypted,testedAt:config.testedAt};}
export async function writeShippingConfig(env,actor,input){
 strictObject(input,['settings','version','token','clearToken']);
 if(!Number.isSafeInteger(input.version)||input.version<0||input.clearToken!==undefined&&typeof input.clearToken!=='boolean')throw new ApiError(400,'Reabra a configuração de frete.');
 const settings=validateShippingSettings(input.settings),prior=await readShippingConfig(env.DB);
 if(input.version!==prior.version)throw new ApiError(409,'A configuração mudou em outra janela. Atualize antes de salvar.');
 if(input.token!==undefined&&typeof input.token!=='string')throw new ApiError(400,'Token inválido.');
 if(input.clearToken&&input.token)throw new ApiError(400,'Escolha desconectar ou informar outro token.');
 const changedEnvironment=settings.environment!==prior.settings.environment;
 let encrypted=input.clearToken?'':input.token?encryptToken(env,input.token.trim()):changedEnvironment?'':prior.encrypted;
 const connectionChanged=!!input.token||!!input.clearToken||changedEnvironment||['originPostalCode','originStoreIndex','contactEmail','services'].some(k=>JSON.stringify(settings[k])!==JSON.stringify(prior.settings[k]));
 const testedAt=connectionChanged?0:prior.testedAt;
 if(settings.enabled&&(!encrypted||!testedAt))throw new ApiError(400,'Salve a conexão desativada, teste o token de produção e depois ative as cotações.');
 const now=Date.now(),record=JSON.stringify(settings),stmt=prior.version?env.DB.prepare('UPDATE shipping_settings SET data_json=?,token_encrypted=?,tested_at=?,version=version+1,updated_at=?,updated_by=? WHERE id=1 AND version=?').bind(record,encrypted,testedAt,now,actor,prior.version):env.DB.prepare('INSERT INTO shipping_settings(id,data_json,token_encrypted,tested_at,version,updated_at,updated_by) VALUES(1,?,?,?,1,?,?) ON CONFLICT(id) DO NOTHING').bind(record,encrypted,testedAt,now,actor);
 const result=await stmt.run();if(result.meta.changes!==1)throw new ApiError(409,'A configuração mudou. Atualize e tente novamente.');
 await env.DB.prepare('INSERT INTO management_audit(id,actor_id,subject_id,action,detail_json,created_at) VALUES(?,?,?,?,?,?)').bind(crypto.randomUUID(),actor,'superfrete','shipping-config',JSON.stringify({enabled:settings.enabled,environment:settings.environment,tokenChanged:connectionChanged}),now).run();
 return publicConfig(await readShippingConfig(env.DB));
}
