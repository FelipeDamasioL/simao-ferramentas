import {env} from 'cloudflare:workers';
import {shippingImportApi} from '../../../../../lib/shipping-import.mjs';
export const dynamic='force-dynamic';
export const GET=(request:Request)=>shippingImportApi(request,env);
export const POST=(request:Request)=>shippingImportApi(request,env);
