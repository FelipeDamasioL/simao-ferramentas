import {ApiError,api,json,masterIdentity,requireSameOrigin,readJson} from './admin-security.mjs';
import {strictObject} from './customer-validation.mjs';
import {validImageUrl} from './product-validation.mjs';
import {csmCampaign} from '../storefront/promotions.mjs';
import {minQuantity} from '../storefront/quantities.mjs';
import {blackFridayRules} from '../storefront/black-friday.mjs';
const mixerId='28bd297d-529b-4f04-919a-3459ab9d1409';
const weldingId='d5de5c7e-d27d-42e1-8dfa-a7cf83217bc4';
const kinds=['banner','promotion','coupon','customer'];
export const defaultMarketing=[
 {id:'default-csm-banner',kind:'banner',version:0,data:{active:true,title:'Betoneira CSM',highlight:'400 litros.',subtitle:'Max · 1 traço · 220 V',imageUrl:'/assets/hero-betoneira-csm.png',mobileImageUrl:'',productId:mixerId,href:'/produto/'+mixerId+'/',buttonText:'Quero essa oferta',note:'Entrega somente em Araguaína. Consulte as condições com a equipe.',position:0,startsAt:null,endsAt:null}},
 {id:'default-csm-promotion',kind:'promotion',version:0,data:{active:true,title:'Oferta em destaque',productIds:[mixerId],discountType:'price',value:498000,publicPrice:true,paymentText:csmCampaign.paymentText,deliveryText:csmCampaign.deliveryText,startsAt:null,endsAt:null}},
 {id:'default-capas-chuva-banner',kind:'banner',version:0,data:{active:true,title:'Capas de chuva',highlight:'e de motoqueiro.',subtitle:'Plastcor · Pantaneiro · Pioneira',imageUrl:'/assets/hero-capas-chuva-scene-desktop.webp',mobileImageUrl:'/assets/hero-capas-chuva-scene-mobile.webp',imageOnly:false,productId:null,href:'/atendimento/',buttonText:'Fale com a nossa equipe',note:'Consulte modelos e tamanhos disponíveis. Imagens ilustrativas.',position:0,startsAt:null,endsAt:null}},
 {id:'default-eletrodo-welding-banner',kind:'banner',version:0,data:{active:true,title:'Eletrodo 6013',highlight:'Welding ESAB.',subtitle:'R$ 75,00 / caixa',imageUrl:'/assets/hero-eletrodo-welding-desktop.webp',mobileImageUrl:'/assets/hero-eletrodo-welding-mobile.webp',imageOnly:false,productId:weldingId,href:'/produto/'+weldingId+'/',buttonText:'Quero essa oferta',note:'Valor online da caixa fechada de 5 kg. Consulte a disponibilidade com a equipe. Imagem ilustrativa.',position:1,startsAt:null,endsAt:null}},
 ...blackFridayRules
];
export const uuid=x=>typeof x==='string'&&/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(x);
export const ruleLive=(d,now=Date.now())=>d.active&&(!d.startsAt||d.startsAt<=now)&&(!d.endsAt||d.endsAt>now);
export function ruleStatus(d,now=Date.now()){return !d.active?'Pausado':d.endsAt&&d.endsAt<=now?'Encerrado':d.startsAt&&d.startsAt>now?'Agendado':'Ativo';}
export async function readMarketing(db){
 const {results}=await db.prepare('SELECT * FROM marketing_rules ORDER BY updated_at DESC,id').all();
 const rows=results.map(r=>({id:r.id,kind:r.kind,version:r.version,updatedAt:r.updated_at,data:JSON.parse(r.data_json)}));
 // Upgrade only the bundled rain artwork, keeping any saved copy, dates and pause state.
 for(const r of rows)if(r.id==='default-capas-chuva-banner'&&r.kind==='banner'&&r.data.imageOnly===true&&r.data.imageUrl==='/assets/hero-capas-chuva-desktop.webp'&&['','/assets/hero-capas-chuva-mobile.webp'].includes(r.data.mobileImageUrl)){
  r.data={...r.data,imageOnly:false,imageUrl:'/assets/hero-capas-chuva-scene-desktop.webp',mobileImageUrl:'/assets/hero-capas-chuva-scene-mobile.webp'};
 }
 // Update the unchanged legacy offer copy, preserving saved dates, ordering and pause state.
 for(const r of rows)if(r.id==='default-eletrodo-welding-banner'&&r.kind==='banner'&&r.data.productId===weldingId&&r.data.subtitle==='R$ 15,00 / kg'&&r.data.note==='Preço por kg. Consulte a disponibilidade com nossa equipe. Imagem ilustrativa.'){
  const current=defaultMarketing.find(d=>d.id===r.id).data;
  r.data={...r.data,subtitle:current.subtitle,note:current.note};
 }
 for(const d of defaultMarketing)if(!rows.some(r=>r.id===d.id))rows.push(structuredClone(d));
 return rows;
}
function text(d,k,max,required=false){if(typeof d[k]!=='string'||d[k].trim().length>max||(required&&!d[k].trim()))throw new ApiError(400,'Confira o campo '+k+'.');return d[k].trim();}
function dates(d,required=false){for(const k of ['startsAt','endsAt'])if(d[k]!==null&&(!Number.isSafeInteger(d[k])||d[k]<0||d[k]>4102444800000))throw new ApiError(400,'Confira as datas de início e fim.');if(required&&!d.endsAt)throw new ApiError(400,'O cupom precisa de uma data de validade.');if(d.startsAt&&d.endsAt&&d.endsAt<=d.startsAt)throw new ApiError(400,'O vencimento precisa ser posterior ao início.');}
export function validateRule(kind,d){
 if(!kinds.includes(kind))throw new ApiError(400,'Tipo de campanha inválido.');
 const common=['active','title','startsAt','endsAt'];
 strictObject(d,kind==='banner'?[...common,'highlight','subtitle','imageUrl','mobileImageUrl','imageOnly','productId','href','buttonText','note','position']:kind==='promotion'?[...common,'productIds','discountType','value','publicPrice','paymentText','deliveryText','allProducts','preservePromotions','excludedProductIds']:[...common,'productIds','discountType','value','customerId',...(kind==='coupon'?['code']:[])]);
 if(typeof d.active!=='boolean')throw new ApiError(400,'Confira a publicação.');
 const out={...d,title:text(d,'title',100,true)};dates(d,kind==='coupon');
 if(kind==='banner'){
  for(const k of ['highlight','subtitle','buttonText','note'])out[k]=text(d,k,k==='note'?200:100,k==='buttonText');
  if(d.imageOnly!==undefined&&typeof d.imageOnly!=='boolean')throw new ApiError(400,'Confira o formato do banner.');
  out.imageOnly=d.imageOnly??false;
  const image=v=>validImageUrl(v)&&v!=='/assets/product-placeholder.svg'||['/assets/hero-ferramentas.png','/assets/hero-betoneira-csm.png','/assets/hero-capas-chuva-desktop.webp','/assets/hero-capas-chuva-mobile.webp','/assets/hero-capas-chuva-scene-desktop.webp','/assets/hero-capas-chuva-scene-mobile.webp','/assets/hero-eletrodo-welding-desktop.webp','/assets/hero-eletrodo-welding-mobile.webp'].includes(v);
  if(!image(d.imageUrl)||(d.mobileImageUrl&&!image(d.mobileImageUrl)))throw new ApiError(400,'Envie uma imagem para o banner.');
  if(d.productId!==null&&!uuid(d.productId))throw new ApiError(400,'Escolha um produto válido.');
  if(typeof d.href!=='string'||!/^\/(?:[a-zA-Z0-9/_?=&.%+-]*)$/.test(d.href)||d.href.startsWith('//')||/%(?:2f|5c|0a|0d)/i.test(d.href)||d.href.length>300)throw new ApiError(400,'Use um endereço interno da loja, como /produtos/.');
  if(!Number.isInteger(d.position)||d.position<0||d.position>99)throw new ApiError(400,'Use uma posição de 0 a 99.');
 }else{
  if(!Array.isArray(d.productIds)||d.productIds.length>100||d.productIds.some(x=>!uuid(x))||new Set(d.productIds).size!==d.productIds.length)throw new ApiError(400,'Confira os produtos selecionados.');
  if(kind==='promotion'){
   for(const key of ['allProducts','preservePromotions'])if(d[key]!==undefined&&typeof d[key]!=='boolean')throw new ApiError(400,'Confira o alcance da promoção.');
   if(d.allProducts&&d.productIds.length)throw new ApiError(400,'Escolha todos os produtos ou uma seleção, não ambos.');
   if(!d.allProducts&&!d.productIds.length)throw new ApiError(400,'Selecione ao menos um produto para a promoção.');
   if(d.excludedProductIds!==undefined&&(!Array.isArray(d.excludedProductIds)||d.excludedProductIds.length>100||d.excludedProductIds.some(x=>!uuid(x))||new Set(d.excludedProductIds).size!==d.excludedProductIds.length))throw new ApiError(400,'Confira os produtos excluídos da promoção.');
  }
  if(!['percent','fixed',...(kind==='promotion'?['price']:[])].includes(d.discountType)||!Number.isSafeInteger(d.value)||d.value<1||d.value>(d.discountType==='percent'?99:1000000000))throw new ApiError(400,'Informe percentual de 1 a 99 ou um valor em reais maior que zero.');
  if(kind==='promotion'){
   if(typeof d.publicPrice!=='boolean')throw new ApiError(400,'Confira a exibição do preço.');
   out.paymentText=text(d,'paymentText',200);out.deliveryText=text(d,'deliveryText',200);
  }else{
   if((kind==='customer'&&!uuid(d.customerId))||(d.customerId!==null&&!uuid(d.customerId)))throw new ApiError(400,'Escolha um cliente válido.');
   if(kind==='coupon'){out.code=text(d,'code',32,true).toUpperCase();if(!/^[A-Z0-9][A-Z0-9-]{2,31}$/.test(out.code))throw new ApiError(400,'Use 3 a 32 letras, números ou hífen no cupom.');}
  }
 }
 return out;
}
export function discountedPrice(price,type,value){if(!Number.isSafeInteger(price)||price<1)return null;return Math.max(1,type==='price'?Math.min(price,value):type==='percent'?Math.round(price*(100-value)/100):price-value);}
export function applyPromotions(p,rules,now=Date.now()){
 // Recalculation always starts from the untouched master price. Keeping this
 // reference also prevents a second invocation from compounding a discount.
 const basePrice=p.promotion?.basePriceCents??p.price,baseOld=p.promotion?.baseOldCents??p.old;
 let winner=null,price=basePrice;
 if(p.active!==false&&p.removedAt==null&&Number.isFinite(p.stock)&&p.stock>=minQuantity(p)&&Number.isSafeInteger(basePrice)&&basePrice>0){
  const applicable=rules.filter(r=>r.kind==='promotion'&&ruleLive(r.data,now)&&(r.data.allProducts||r.data.productIds.includes(p.id))&&!r.data.excludedProductIds?.includes(p.id));
  const choose=rows=>{for(const r of rows){
   const d=r.data;
   // The pre-existing CSM offer still ends if its original price/identity changes.
   if(r.id==='default-csm-promotion'&&r.version===0&&(p.sku!==csmCampaign.sku||p.brand!=='CSM'||basePrice!==498000))continue;
   const n=discountedPrice(basePrice,d.discountType,d.value);if(n<=price&&(!winner||n<price)){winner=r;price=n;}
  }};
  choose(applicable.filter(r=>!r.data.preservePromotions));
  // Site-wide campaigns explicitly preserving promotions act only as a
  // fallback. A smaller discount must not replace an existing offer either.
  if(!winner&&!(baseOld>basePrice))choose(applicable.filter(r=>r.data.preservePromotions));
 }
 return {...p,price,old:winner&&price<basePrice?basePrice:baseOld,promotion:winner?{id:winner.id,label:winner.data.title,priceCents:price,basePriceCents:basePrice,baseOldCents:baseOld,discountPercent:winner.data.discountType==='percent'?winner.data.value:null,publicPrice:winner.data.publicPrice,paymentText:winner.data.paymentText,deliveryText:winner.data.deliveryText,endsAt:winner.data.endsAt}:null};
}
export function marketingApi(request,env){return api(async()=>{
 const actor=await masterIdentity(request,env),db=env.DB;
 if(request.method==='GET'){
  const url=new URL(request.url);
  if(url.searchParams.get('quotes')==='1'){const {results}=await db.prepare('SELECT * FROM quote_requests ORDER BY created_at DESC LIMIT 50').all();return json({quotes:results.map(r=>({id:r.id,createdAt:r.created_at,expiresAt:r.expires_at,storeIndex:r.store_index,...JSON.parse(r.snapshot_json)}))});}
  const rules=await readMarketing(db);return json({rules:rules.map(r=>({...r,status:ruleStatus(r.data)}))});
 }
 requireSameOrigin(request);const body=await readJson(request);strictObject(body,['id','kind','version','data']);
 const {id,kind,version}=body;if(!uuid(id)&&!defaultMarketing.some(x=>x.id===id&&x.kind===kind))throw new ApiError(400,'Identificador inválido.');
 if(!Number.isSafeInteger(version)||version<0)throw new ApiError(400,'Reabra a campanha antes de salvar.');
 const data=validateRule(kind,body.data),rules=await readMarketing(db),before=rules.find(x=>x.id===id);
 if(before&&(before.version!==version||before.kind!==kind)||!before&&version!==0)throw new ApiError(409,'A campanha mudou. Atualize e reabra.');
 if(kind==='coupon'&&rules.some(x=>x.kind==='coupon'&&x.id!==id&&x.data.code===data.code))throw new ApiError(409,'Este código de cupom já existe.');
 if(kind==='customer'&&rules.some(x=>x.kind==='customer'&&x.id!==id&&x.data.customerId===data.customerId&&ruleLive(x.data)&&data.active))throw new ApiError(409,'Este cliente já tem um benefício ativo. Edite o benefício existente.');
 if(!before&&rules.filter(r=>r.kind===kind).length>=500)throw new ApiError(400,'Limite de 500 registros nesta área. Reutilize um registro existente.');
 for(const productId of kind==='banner'?(data.productId?[data.productId]:[]):data.productIds){const p=await db.prepare('SELECT id,price_cents FROM products WHERE id=? AND active=1 AND removed_at IS NULL AND stock>0').bind(productId).first();if(!p&&data.active)throw new ApiError(400,'Um dos produtos está oculto, removido ou sem estoque.');if(kind==='promotion'&&data.active&&p?.price_cents==null)throw new ApiError(400,'Cadastre o preço do produto antes de criar a promoção.');}
 if(data.customerId&&!await db.prepare('SELECT id FROM customer_accounts WHERE id=?').bind(data.customerId).first())throw new ApiError(400,'Cliente não encontrado.');
 if(kind==='banner')for(const path of [data.imageUrl,data.mobileImageUrl].filter(x=>x?.startsWith('/media/')))if(!await env.BUCKET.head(path.slice(7)))throw new ApiError(400,'Envie novamente a imagem do banner.');
 const now=Date.now(),change=crypto.randomUUID(),serialized=JSON.stringify(data);
 const key=kind==='coupon'?'coupon:'+data.code:kind==='customer'?'customer:'+data.customerId:null;
 const stmt=version===0?db.prepare('INSERT INTO marketing_rules(id,kind,rule_key,data_json,version,updated_at,updated_by,change_id) VALUES(?,?,?,?,1,?,?,?) ON CONFLICT(id) DO NOTHING').bind(id,kind,key,serialized,now,actor,change):db.prepare('UPDATE marketing_rules SET data_json=?,rule_key=?,version=version+1,updated_at=?,updated_by=?,change_id=? WHERE id=? AND kind=? AND version=?').bind(serialized,key,now,actor,change,id,kind,version);
 const audit=db.prepare('INSERT INTO management_audit(id,actor_id,subject_id,action,detail_json,created_at) SELECT ?,?,?,?,?,? WHERE EXISTS(SELECT 1 FROM marketing_rules WHERE id=? AND change_id=?)').bind(change,actor,id,'marketing-saved',JSON.stringify({kind,before:before?.data??null,after:data}),now,id,change);
 let result;try{result=await db.batch([stmt,audit]);}catch(e){if(String(e).includes('UNIQUE constraint'))throw new ApiError(409,'Já existe um registro para este cupom ou cliente. Atualize e edite o existente.');throw e;}if(result[0].meta.changes!==1)throw new ApiError(409,'A campanha mudou. Atualize e tente novamente.');
 return json({rule:{id,kind,data,version:version+1,status:ruleStatus(data)}});
});}
