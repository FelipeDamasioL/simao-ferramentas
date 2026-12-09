import {env} from 'cloudflare:workers';
import {clampsImportPlan} from '../../../../lib/clamps-import.mjs';
export const dynamic='force-dynamic';
export async function GET(request:Request){return clampsImportPlan(request,env);}
