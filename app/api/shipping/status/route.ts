import {env} from 'cloudflare:workers';
import {shippingStatus} from '../../../../lib/shipping-api.mjs';
export const dynamic='force-dynamic';
export const GET=(request:Request)=>shippingStatus(request,env);
