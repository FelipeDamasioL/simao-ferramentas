import {answerBabi} from '../storefront/babi-guide.mjs';
import {ApiError,api,json,readJson,requireSameOrigin} from './admin-security.mjs';
import {readCatalog} from './catalog.mjs';
import {productIdPattern} from './public-catalog.mjs';
// Untrusted, ephemeral context. It cannot authorize purchases or stock changes.
export function conversationState(input){
 if(input==null)return {};
 if(typeof input!=='object'||Array.isArray(input))throw new ApiError(400,'Conversa inválida.');
 const clean=(value,depth=0)=>{
  if(depth>5)throw new ApiError(400,'Conversa muito longa.');
  if(value===null||typeof value==='boolean'||typeof value==='number'&&Number.isFinite(value))return value;
  if(typeof value==='string'&&value.length<=3000)return value;
  if(Array.isArray(value)&&value.length<=24)return value.map(v=>clean(v,depth+1));
  if(value&&typeof value==='object'&&!Array.isArray(value)&&Object.keys(value).length<=24){const result={};for(const [k,v] of Object.entries(value)){if(['__proto__','constructor','prototype'].includes(k))throw new ApiError(400,'Conversa inválida.');result[k]=clean(v,depth+1);}return result;}
  throw new ApiError(400,'Conversa inválida.');
 };
 const result={};for(const key of ['results','pendingAdd','query','page','guide','measurement','repair','job','wheel','anchor'])if(Object.hasOwn(input,key))result[key]=clean(input[key]);
 if(result.results&&(!Array.isArray(result.results)||result.results.length>4||result.results.some(id=>!productIdPattern.test(id))))throw new ApiError(400,'Conversa inválida.');
 if(result.query!=null&&typeof result.query!=='string'||result.page!=null&&(!Number.isSafeInteger(result.page)||result.page<0||result.page>10000))throw new ApiError(400,'Conversa inválida.');
 if(result.pendingAdd&&(!productIdPattern.test(result.pendingAdd.id)||!Number.isFinite(result.pendingAdd.quantity)||result.pendingAdd.quantity<=0))throw new ApiError(400,'Conversa inválida.');
 return result;
}
export function babiApi(request,env){return api(async()=>{
 requireSameOrigin(request);const body=await readJson(request);
 if(!body||typeof body.question!=='string'||!body.question.trim()||body.question.length>500||Object.keys(body).some(k=>!['question','state'].includes(k)))throw new ApiError(400,'Escreva uma pergunta com até 500 caracteres.');
 const state=conversationState(body.state),catalog=await readCatalog(env.DB);
 // Rules and catalog only: no paid AI, persistence, email or cart mutation.
 return json(answerBabi(body.question,catalog,state));
});}
