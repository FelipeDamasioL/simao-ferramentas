import {env} from 'cloudflare:workers';
import {shippingQuoteApi} from '../../../../lib/shipping-api.mjs';
export const dynamic='force-dynamic';
export const POST=(request:Request)=>shippingQuoteApi(request,env);
