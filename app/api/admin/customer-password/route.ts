import {env} from 'cloudflare:workers';
import {customerPasswordApi} from '../../../../lib/customer-management.mjs';
export const dynamic='force-dynamic';
export const POST=(request:Request)=>customerPasswordApi(request,env);
