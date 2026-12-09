import {minQuantity} from './quantities.mjs';
const DAY=86400000;
export const available=p=>p.active!==false&&!p.removedAt&&(p.stock==null||p.stock>=minQuantity(p));
const photo=p=>!!p.imageUrl&&!p.imageUrl.includes('placeholder');
export function discover(products,limit=8,exclude=[]){
 const used=new Set(exclude),counts=new Map(),result=[];
 const pool=products.filter(p=>available(p)&&!used.has(p.id)).sort((a,b)=>Number(photo(b))-Number(photo(a))||a.name.localeCompare(b.name,'pt-BR'));
 while(result.length<limit&&pool.length){pool.sort((a,b)=>(counts.get(a.category)||0)-(counts.get(b.category)||0));const p=pool.shift();result.push(p);counts.set(p.category,(counts.get(p.category)||0)+1);}
 return result;
}
/** Frequency of confirmed purchases matters more than bulk quantity or browsing. */
export function recommend({products,purchases=[],signals=[],now=Date.now(),limit=8}){
 const map=new Map(products.map(p=>[p.id,p])),affinity=new Map(),brands=new Map(),bought=new Map(),seen=new Set();let purchaseCount=0;
 const add=(m,k,n)=>m.set(k,(m.get(k)||0)+n);
 for(const row of purchases){const p=map.get(row.productId),age=now-row.purchasedAt;if(!p||row.voidedAt||age<0||age>365*DAY)continue;const weight=12*Math.pow(.5,age/(90*DAY));add(affinity,p.category,weight);if(p.brand)add(brands,p.brand,weight);add(bought,p.id,weight);purchaseCount++;}
 for(const row of signals){const p=map.get(row.productId);if(!p)continue;const age=now-row.viewedAt;const weight=(row.favorite?4:0)+(age>=0&&age<90*DAY?Math.min(row.views||1,3)*Math.pow(.5,age/(14*DAY)):0);if(weight){add(affinity,p.category,weight);if(p.brand)add(brands,p.brand,weight*.3);seen.add(p.id);}}
 if(!affinity.size)return {items:discover(products,limit),mode:'discovery'};
 const top=Math.max(...affinity.values()),topBrand=Math.max(1,...brands.values());
 const pool=products.filter(available).map(p=>({p,score:(affinity.get(p.category)||0)/top*100+(brands.get(p.brand)||0)/topBrand*8+(bought.has(p.id)?12:0)+(photo(p)?3:0)-(seen.has(p.id)?2:0)})).sort((a,b)=>b.score-a.score||a.p.name.localeCompare(b.p.name,'pt-BR'));
 const focus=pool.filter(x=>affinity.has(x.p.category)).slice(0,Math.ceil(limit*.75)).map(x=>x.p);
 const explore=discover(products.filter(p=>!affinity.has(p.category)),limit-focus.length,focus.map(p=>p.id));
 const items=[...focus,...explore];for(const {p}of pool){if(items.length>=limit)break;if(!items.some(x=>x.id===p.id))items.push(p);}
 return {items,mode:purchaseCount?'purchases':'interests'};
}
