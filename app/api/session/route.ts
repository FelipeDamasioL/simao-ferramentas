import {env} from 'cloudflare:workers';
import {accountApi} from '../../../lib/account-api.mjs';
export const dynamic='force-dynamic';
export async function GET(request:Request){return accountApi(request,env,'session');}
