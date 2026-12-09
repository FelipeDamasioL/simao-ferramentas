export function securityHeaders(request,response){
 if(new URL(request.url).protocol!=='https:')return response;
 const secured=new Response(response.body,response);
 secured.headers.set('Strict-Transport-Security','max-age=31536000');
 secured.headers.set('X-Content-Type-Options','nosniff');
 secured.headers.set('Referrer-Policy','no-referrer');
 secured.headers.set('Permissions-Policy','camera=(), microphone=(), geolocation=(), payment=()');
 if(!secured.headers.has('Content-Security-Policy'))secured.headers.set('Content-Security-Policy',"default-src 'none'; base-uri 'none'; object-src 'none'; frame-ancestors 'self' https://*.chatgpt.com https://chatgpt.com; form-action 'self'");
 if(new URL(request.url).pathname.startsWith('/api/'))secured.headers.set('Cache-Control','no-store');
 return secured;
}
