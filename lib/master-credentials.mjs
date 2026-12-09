import {digest} from './account-crypto.mjs';
import {ApiError} from './admin-security.mjs';

export function newMasterPassword(value){
 if(typeof value!=='string'||value.length<8||value.length>128)throw new ApiError(400,'Use uma senha de 8 a 128 caracteres.');
 return value;
}

export async function masterCredentials(env){
 const saved=await env.DB.prepare('SELECT password_hash,updated_at FROM master_credentials WHERE id=1').first();
 const hash=saved?.password_hash||env.MASTER_PASSWORD_HASH;
 // The new version rejects every master session created before email verification.
 return {hash,version:hash?digest(`master-email-v1:${hash}:${env.MASTER_PASSWORD_HASH||''}`):null,mustChangePassword:!saved};
}
