import {env} from 'cloudflare:workers';
import {marketingApi} from '../../../../lib/marketing.mjs';
export const dynamic='force-dynamic';
export const GET=(request:Request)=>marketingApi(request,env);
export const POST=GET;
