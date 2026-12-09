export async function accountRequest(action,data){
 let response;try{response=await fetch('/api/account/'+action,{method:data===undefined?'GET':'POST',headers:data===undefined?{}:{'Content-Type':'application/json'},body:data===undefined?undefined:JSON.stringify(data),credentials:'same-origin',cache:'no-store'});}catch{throw new Error('Não foi possível conectar. Confira sua conexão e tente novamente.');}
 let result;try{result=await response.json();}catch{throw new Error('O serviço está indisponível. Tente novamente.');}
 if(!response.ok){const error=new Error(result.error||'Não foi possível concluir. Tente novamente.');error.code=result.code;throw error;}return result;
}
export function showUnlockLink(node,error){
 if(error.code!=='LOGIN_LOCKED')return;
 const link=document.createElement('a');link.href='/desbloquear-conta/';link.className='text-link';link.textContent='Desbloquear por e-mail';
 node.append(document.createElement('br'),link);
}
let sessionPromise;
export function getSession(){return sessionPromise??=(async()=>{const response=await fetch('/api/session',{cache:'no-store',credentials:'same-origin'});if(!response.ok)throw new Error('Não foi possível carregar sua conta. Atualize a página.');return response.json();})();}
export async function logout(){const result=await accountRequest('logout',{});location.assign(result.platformSignout?'/signout-with-chatgpt?return_to=/':'/');}
