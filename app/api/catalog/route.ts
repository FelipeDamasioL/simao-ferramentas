import {env} from 'cloudflare:workers';
import {publicCatalogApi} from '../../../lib/public-catalog.mjs';
export const dynamic='force-dynamic';
export async function GET(request:Request){return publicCatalogApi(request,env);}
