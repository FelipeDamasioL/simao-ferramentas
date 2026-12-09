import {env} from 'cloudflare:workers';
import {adminApi} from '../../../../../../lib/admin-api.mjs';
export const dynamic='force-dynamic';
export const POST=async(request:Request,context:{params:Promise<{id:string}>})=>adminApi(request,env,'restore',(await context.params).id);
