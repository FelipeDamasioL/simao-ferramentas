// Dispatch supplies verified identity headers. No client or SQL parameters are accepted.
export async function databaseStatus(request, database) {
  const headers = {'Cache-Control':'no-store', 'X-Content-Type-Options':'nosniff'};
  if (!request.headers.get('oai-authenticated-user-id')) {
    return Response.json({status:'authentication_required'}, {status:401, headers});
  }
  try {
    if (!database) throw new Error('Missing database binding');
    const result = await database.prepare('SELECT 1 AS ok').first();
    if (result?.ok !== 1) throw new Error('Unexpected database result');
    return Response.json({status:'ok', database:'connected', provider:'Cloudflare D1'}, {headers});
  } catch {
    return Response.json({status:'unavailable'}, {status:503, headers});
  }
}
