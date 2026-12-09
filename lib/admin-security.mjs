export class ApiError extends Error {constructor(status,message){super(message);this.status=status;}}
export async function masterIdentity(request,env){
 const {readSession}=await import('./account-session.mjs');
 const session=await readSession(request,env);
 if(session){if(session.kind==='master'){if(session.mustChangePassword)throw new ApiError(401,'Atualize sua senha em Acesso master para continuar.');return session.id;}throw new ApiError(403,'Sua conta não tem acesso à administração.');}
 const id=request.headers.get('oai-authenticated-user-id');
 if(!id)throw new ApiError(401,'Entre na sua conta para continuar.');
 if(!env.MASTER_USER_ID)throw new ApiError(503,'A conta master está sendo configurada.');
 if(id!==env.MASTER_USER_ID)throw new ApiError(403,'Sua conta não tem acesso à administração.');
 // The hosting owner identity alone must never bypass the store's email code.
 throw new ApiError(401,'Entre com sua senha e confirme o código enviado por e-mail.');
}
export function requireSameOrigin(request){
 if(request.headers.get('origin')!==new URL(request.url).origin||request.headers.get('sec-fetch-site')==='cross-site')throw new ApiError(403,'Origem da solicitação não autorizada.');
}
export async function readLimited(request,limit,{timeoutMs=limit>24000?60000:15000}={}){
 if(Number(request.headers.get('content-length'))>limit)throw new ApiError(413,'O arquivo ou formulário é muito grande.');
 if(!request.body)return new Uint8Array();
 const reader=request.body.getReader(),chunks=[];let size=0,timer;
 const deadline=new Promise((_,reject)=>{timer=setTimeout(()=>reject(new ApiError(408,'O envio demorou demais. Tente novamente.')),timeoutMs);});
 try{while(true){const {done,value}=await Promise.race([reader.read(),deadline]);if(done)break;size+=value.length;if(size>limit)throw new ApiError(413,'O arquivo ou formulário é muito grande.');chunks.push(value);}}
 catch(error){reader.cancel().catch(()=>{});throw error;}
 finally{clearTimeout(timer);reader.releaseLock();}
 const body=new Uint8Array(size);let at=0;for(const chunk of chunks){body.set(chunk,at);at+=chunk.length;}return body;
}
export async function readJson(request){
 if(!request.headers.get('content-type')?.startsWith('application/json'))throw new ApiError(415,'Envie um formulário válido.');
 try{return JSON.parse(new TextDecoder().decode(await readLimited(request,24000)));}catch(error){if(error instanceof ApiError)throw error;throw new ApiError(400,'Formulário inválido.');}
}
export const json=(value,status=200)=>Response.json(value,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}});
export async function api(action){try{return await action();}catch(error){if(error instanceof ApiError){const response=json({error:error.message,...(error.code==='LOGIN_LOCKED'?{code:error.code}:{})},error.status);if(Number.isInteger(error.retryAfter)&&error.retryAfter>0)response.headers.set('Retry-After',String(error.retryAfter));return response;}return json({error:'Não foi possível concluir. Tente novamente.'},503);}}
