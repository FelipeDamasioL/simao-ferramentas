import {env} from 'cloudflare:workers';
import {quoteApi} from '../../../lib/quote-api.mjs';
export const dynamic='force-dynamic';
export const POST=(request:Request)=>quoteApi(request,env);
