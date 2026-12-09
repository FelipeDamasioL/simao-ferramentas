import {env} from 'cloudflare:workers';
import {purchasesApi} from '../../../../lib/customer-shopping.mjs';
export const dynamic='force-dynamic';
export async function GET(request:Request){return purchasesApi(request,env);}
export async function POST(request:Request){return purchasesApi(request,env);}
export async function PATCH(request:Request){return purchasesApi(request,env);}
