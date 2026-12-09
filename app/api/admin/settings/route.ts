import {env} from 'cloudflare:workers';
import {adminApi} from '../../../../lib/admin-api.mjs';
export const dynamic='force-dynamic';
export const GET=(request:Request)=>adminApi(request,env,'settings');
export const PATCH=(request:Request)=>adminApi(request,env,'update-settings');
