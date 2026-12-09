import {env} from 'cloudflare:workers';
import {adminShippingApi} from '../../../../../lib/shipping-api.mjs';
export const dynamic='force-dynamic';
export const POST=(request:Request)=>adminShippingApi(request,env,'test');
