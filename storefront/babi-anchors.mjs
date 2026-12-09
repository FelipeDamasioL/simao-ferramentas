import {normalizeBabi,availableProduct} from './babi-catalog.mjs';

// Anchor dimensions belong to the product title, never to stock, SKU or a
// description. Inch fractions are nominal references, not metric equivalents.
const number='(?:\\d+[. ]\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:[.,]\\d+)?)';
const unit='(?:mm|cm|pol|["″]|\'\')';
const plain=value=>normalizeBabi(value).replace(/×/g,'x').replace(/(\d),(?=\d)/g,'$1.');
function numeric(value){
 const mixed=value.match(/^(\d+)[. ](\d+)\/(\d+)$/);
 if(mixed)return Number(mixed[1])+Number(mixed[2])/Number(mixed[3]);
 if(value.includes('/')){const [a,b]=value.split('/').map(Number);return a/b;}
 return Number(value);
}
const millimeters=(value,u)=>numeric(value)*(u==='cm'?10:/pol|["″']/.test(u)?25.4:1);
const formatted=n=>Number(n.toFixed(3)).toLocaleString('pt-BR',{maximumFractionDigits:3});
const sizeText=d=>formatted(d.diameter)+' × '+formatted(d.length)+' mm';
const kind=q=>/\bpba\b|\bparabolt\b/.test(q)?'PBA':/\bcba\b/.test(q)?'CBA':null;
const namedAnchor=q=>/\b(?:chumbador(?:es)?|parabolt(?:s)?)\b/.test(q);
const excluded=q=>/\b(?:gancho|gonzo|jaqueta|cone|prolongador|quimico|cola|adesivo)\b/.test(q);

export function anchorDimensions(value){
 const q=plain(value),pair=q.match(new RegExp('\\b(m)?('+number+')\\s*('+unit+')?\\s*(?:x|por)\\s*('+number+')\\s*('+unit+')?(?=\\s|$|[?!.,])'));
 if(pair){
  const inferred=pair[1]?'mm':pair[3]||pair[5]||(/\//.test(pair[2]+pair[4])?'pol':null);
  if(inferred){const diameter=millimeters(pair[2],pair[3]||inferred),length=millimeters(pair[4],pair[5]||inferred);if([diameter,length].every(n=>Number.isFinite(n)&&n>0))return {diameter,length};}
 }
 const entries=[...q.matchAll(new RegExp('('+number+')\\s*('+unit+')\\b','g'))].map(m=>{
  const before=q.slice(Math.max(0,m.index-24),m.index),after=q.slice(m.index+m[0].length,m.index+m[0].length+24);
  const role=before.match(/(diametro|espessura|comprimento)\s*(?:de\s*)?$/)?.[1]||after.match(/^\s*(?:de\s*)?(diametro|espessura|comprimento)\b/)?.[1];
  return {value:millimeters(m[1],m[2]),role};
 }).filter(e=>Number.isFinite(e.value)&&e.value>0);
 const diameter=entries.find(e=>/diametro|espessura/.test(e.role||''))?.value;
 const length=entries.find(e=>e.role==='comprimento')?.value;
 if(diameter||length)return {diameter,length};
 if(entries.length===2)return {diameter:entries[0].value,length:entries[1].value};
 if(entries.length===1)return {diameter:entries[0].value};
 return {};
}

export function answerAnchor(question,previous,products){
 const q=plain(question),direct=namedAnchor(q)&&!excluded(q);
 const followup=previous&&!direct&&/\d/.test(q)&&/^(?:(?:e|a|o|de|com|tem|quero|diametro|espessura|comprimento|agora|por)\b|\d|m\d)/.test(q)&&!(q.match(/[a-z]{2,}/g)||[]).some(w=>!['de','com','tem','quero','diametro','espessura','comprimento','agora','por','mm','cm','pol'].includes(w));
 if(!direct&&!followup)return null;
 if(/\bfuro\b|\bbroca\b/.test(q))return direct?{text:'A medida do furo não é necessariamente o diâmetro da rosca do chumbador. Você precisa de qual tipo (PBA/parabolt ou CBA), diâmetro da peça e comprimento? A furação deve seguir a referência do fabricante.',products:[],anchor:null}:null;
 const parsed=anchorDimensions(q),prior=followup?{diameter:Number.isFinite(previous.diameter)&&previous.diameter>0?previous.diameter:null,length:Number.isFinite(previous.length)&&previous.length>0?previous.length:null,kind:['CBA','PBA'].includes(previous.kind)?previous.kind:null}:{};
 if(followup&&prior.diameter&&!prior.length&&parsed.diameter&&!parsed.length&&!/diametro|espessura/.test(q)){parsed.length=parsed.diameter;delete parsed.diameter;}
 const request={diameter:parsed.diameter??prior.diameter??null,length:parsed.length??prior.length??null,kind:kind(q)||prior.kind||null};
 if(!request.diameter&&!request.length)return /\d/.test(q)?{text:'Preciso confirmar as unidades dessas medidas. Pode escrever o diâmetro e o comprimento, por exemplo “10 mm por 10 cm” ou “3/8 por 3.3/4 polegadas”?',products:[],anchor:null}:null;
 const base=products.filter(p=>availableProduct(p)&&/^chumbador\b/.test(plain(p.name))&&!excluded(plain(p.name)));
 const brands=[...new Set(base.map(p=>plain(p.brand)).filter(Boolean))].filter(b=>(' '+q+' ').includes(' '+b+' ')||followup&&Array.isArray(previous.brands)&&previous.brands.includes(b));
 const qualifiers=['inox','zincado','galvanizado'].filter(w=>new RegExp('\\b'+w+'\\b').test(q)||followup&&Array.isArray(previous.qualifiers)&&previous.qualifiers.includes(w));
 request.brands=brands;request.qualifiers=qualifiers;
 const pool=base.filter(p=>(!brands.length||brands.includes(plain(p.brand)))&&qualifiers.every(w=>plain(p.name).includes(w))).map(p=>({p,dimensions:anchorDimensions(p.name),kind:kind(plain(p.name))})).filter(r=>r.dimensions.diameter&&r.dimensions.length);
 if(!request.diameter||!request.length)return {text:'Entendi '+(request.diameter?'o diâmetro de '+formatted(request.diameter)+' mm. Qual é o comprimento?':'o comprimento de '+formatted(request.length)+' mm. Qual é o diâmetro da peça?')+' Pode escrever, por exemplo, “10 mm por 10 cm” ou “3/8 por 3.3/4 polegadas”.',products:[],anchor:request};
 const exact=pool.filter(r=>(!request.kind||r.kind===request.kind)&&Math.abs(r.dimensions.diameter-request.diameter)<0.005&&Math.abs(r.dimensions.length-request.length)<0.005);
 if(exact.length)return {text:'Encontrei '+exact.length+' '+(exact.length===1?'opção':'opções')+' com estoque na medida '+sizeText(request)+'. '+exact.slice(0,4).map(r=>r.p.name+' ('+sizeText(r.dimensions)+').').join(' ')+' Confira o tipo, a furação e a aplicação antes da compra. Quer adicionar um item ao orçamento?',products:exact.slice(0,4).map(r=>r.p),suggestions:['Detalhes do item 1','Adicionar item 1'],anchor:request};
 // Nearby dimensions are explicitly alternatives, never a silent substitution.
 const near=pool.map(r=>({...r,deltaD:Math.abs(r.dimensions.diameter-request.diameter)/request.diameter,deltaL:Math.abs(r.dimensions.length-request.length)/request.length})).filter(r=>r.deltaD<=0.05&&r.deltaL<=0.20).sort((a,b)=>Number(!!request.kind&&a.kind!==request.kind)-Number(!!request.kind&&b.kind!==request.kind)||a.deltaD+a.deltaL-b.deltaD-b.deltaL);
 const sameKind=near.filter(r=>!request.kind||r.kind===request.kind),rows=(sameKind.length?sameKind:near).slice(0,3);
 const intro='Você pediu '+(request.kind?'chumbador '+request.kind+' ':'chumbador ')+sizeText(request)+'. Não encontrei essa referência exata com estoque confirmado no site.';
 if(!rows.length)return {text:intro+' Não tenho uma alternativa suficientemente próxima nas medidas cadastradas. A equipe pode conferir a peça necessária.',products:[],links:[{label:'Conferir com a loja',href:'/atendimento/'}],anchor:request};
 const metricNote=request.diameter===10&&rows.some(r=>Math.abs(r.dimensions.diameter-9.525)<0.005)?'Não considere 3/8″ igual a M10. ':'';
 return {text:intro+' Estas são opções próximas em medida, não equivalentes exatos:\n\n'+rows.map(r=>r.p.name+' — '+sizeText(r.dimensions)+(request.kind&&r.kind!==request.kind?' (tipo '+(r.kind||'não informado')+', diferente do '+request.kind+' pedido)':'')+'.').join('\n')+'\n\n'+metricNote+'Confirme tipo, rosca, furação e aplicação com a equipe antes de substituir.',products:rows.map(r=>r.p),suggestions:['Detalhes do item 1','Falar com um vendedor'],links:[{label:'Conferir a aplicação com a loja',href:'/atendimento/'}],anchor:request};
}
