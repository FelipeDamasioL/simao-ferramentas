import {rateLimit} from './account-rate-limit.mjs';
export async function reserveMailBudget(env,{master=false}={}){
 // Public registration/recovery must not consume the entire master login quota.
 // The existing total limit (90/day) is retained; up to 20 remain for master codes.
 if(!master)await rateLimit(env,'mail:public-site','all',70,86400);
 await rateLimit(env,'mail:site','all',90,86400);
}
