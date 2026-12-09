import {env,waitUntil} from 'cloudflare:workers';
import {accountApi} from '../../../../lib/account-api.mjs';
import {shoppingApi} from '../../../../lib/customer-shopping.mjs';
export const dynamic='force-dynamic';
export async function GET(request:Request){const action=new URL(request.url).pathname.split('/').filter(Boolean).at(-1);if(action==='shopping')return shoppingApi(request,env,action);if(action!=='profile')return new Response(null,{status:405,headers:{Allow:'POST'}});return accountApi(request,env,action);}
export async function POST(request:Request){const action=new URL(request.url).pathname.split('/').filter(Boolean).at(-1);if(['shopping-event','shopping-preferences'].includes(action||''))return shoppingApi(request,env,action);if(!['master-confirm','master-password','unlock-request','unlock-confirm','register','login','master-login','logout','profile','password','recover-request','recover','reset','verify','verify-request'].includes(action||''))return new Response(null,{status:404});return accountApi(request,env,action,{waitUntil});}
