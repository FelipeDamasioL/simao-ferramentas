import {env} from 'cloudflare:workers';
import {babiApi} from '../../../lib/babi-api.mjs';
export const dynamic='force-dynamic';
export async function POST(request:Request){return babiApi(request,env);}
