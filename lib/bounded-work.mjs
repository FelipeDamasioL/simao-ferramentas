import {ApiError} from './admin-security.mjs';
// Bound CPU/memory-consuming operations without an unbounded waiting queue.
export function createWorkBudget(limit,{maxQueued=0}={}){
 let running=0;const waiting=[];
 return async action=>{
  if(running>=limit){
   if(waiting.length>=maxQueued){const error=new ApiError(503,'Há muitas solicitações de acesso. Aguarde alguns segundos e tente novamente.');error.retryAfter=3;throw error;}
   await new Promise(resolve=>waiting.push(resolve));
  }else running++;
  try{return await action();}finally{const next=waiting.shift();if(next)next();else running--;}
 };
}
