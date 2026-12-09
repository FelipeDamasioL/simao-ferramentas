import {scrypt,randomBytes,createHash,createHmac,timingSafeEqual} from 'node:crypto';
import {Buffer} from 'node:buffer';
import {createWorkBudget} from './bounded-work.mjs';

// OWASP's 16 MiB scrypt configuration, suitable for Workers' memory limit.
const options={N:16384,r:8,p:5,maxmem:32*1024*1024};
const passwordBudget=createWorkBudget(2,{maxQueued:4});
const derive=(password,salt)=>passwordBudget(()=>new Promise((resolve,reject)=>scrypt(password,salt,32,options,(error,key)=>error?reject(error):resolve(key))));
export const token=()=>randomBytes(32).toString('hex');
export const digest=value=>createHash('sha256').update(value).digest('hex');
export const privateDigest=(secret,value)=>createHmac('sha256',secret).update(value).digest('hex');
export async function hashPassword(password){const salt=randomBytes(16).toString('hex');return `scrypt-v1$${salt}$${(await derive(password,salt)).toString('hex')}`;}
export async function verifyPassword(password,encoded){
 const valid=typeof encoded==='string'&&/^scrypt-v1\$[a-f0-9]{32}\$[a-f0-9]{64}$/.test(encoded);
 const [,salt,expected]=(valid?encoded:`scrypt-v1$${'0'.repeat(32)}$${'0'.repeat(64)}`).split('$');
 const result=await derive(password,salt);
 return timingSafeEqual(result,Buffer.from(expected,'hex'))&&valid;
}
