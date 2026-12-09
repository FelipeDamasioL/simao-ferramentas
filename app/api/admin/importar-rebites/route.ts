import {env} from 'cloudflare:workers';
import {rivetsImportPlan} from '../../../../lib/rivets-import.mjs';
export const dynamic='force-dynamic';
export async function GET(request:Request){return rivetsImportPlan(request,env);}
