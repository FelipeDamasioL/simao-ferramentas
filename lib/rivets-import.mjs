import {api,json,masterIdentity} from './admin-security.mjs';
import plan from './imports/rebites-20261116.json' with {type:'json'};
// Read-only preparation. Publication uses the normal, audited master APIs.
export function rivetsImportPlan(request,env){return api(async()=>{
 await masterIdentity(request,env);
 return json(plan);
});}
