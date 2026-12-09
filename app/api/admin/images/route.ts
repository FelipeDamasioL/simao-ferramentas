import {env} from 'cloudflare:workers';
import {adminApi} from '../../../../lib/admin-api.mjs';
export const dynamic='force-dynamic';
export const POST=(request:Request)=>adminApi(request,env,'image');
