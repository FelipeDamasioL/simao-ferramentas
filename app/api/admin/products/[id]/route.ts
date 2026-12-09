import {env} from 'cloudflare:workers';
import {adminApi} from '../../../../../lib/admin-api.mjs';
export const dynamic='force-dynamic';
export const PATCH=async(request:Request,context:{params:Promise<{id:string}>})=>adminApi(request,env,'update',(await context.params).id);
export const DELETE=async(request:Request,context:{params:Promise<{id:string}>})=>adminApi(request,env,'remove',(await context.params).id);
