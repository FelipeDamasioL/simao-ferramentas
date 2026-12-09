import {env} from 'cloudflare:workers';
import {databaseStatus} from '../../../../lib/database-status.mjs';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  return databaseStatus(request, env.DB);
}
