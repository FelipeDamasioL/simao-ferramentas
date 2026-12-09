import {env} from 'cloudflare:workers';
import {recommendationsApi} from '../../../lib/customer-shopping.mjs';
export const dynamic='force-dynamic';
export async function GET(request:Request){return recommendationsApi(request,env);}
