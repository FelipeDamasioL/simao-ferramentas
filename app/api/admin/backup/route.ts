import {env} from 'cloudflare:workers';
import {databaseBackupApi} from '../../../../lib/database-backup.mjs';
export const dynamic='force-dynamic';
export async function POST(request:Request){return databaseBackupApi(request,env);}
