import {api,json,masterIdentity} from './admin-security.mjs';
import plan from './imports/abracadeiras-20261127.json' with {type:'json'};
// Private preparation only; writes use the existing authenticated, audited APIs.
export function clampsImportPlan(request,env){return api(async()=>{
 await masterIdentity(request,env);
 return json(plan);
});}
