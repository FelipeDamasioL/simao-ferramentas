// Dimensional references checked 2026-11-04; see docs/measurement-help.md.
export const metricThreads={
 4:{pitch:[.7,.5],hex:[7,7,7]},5:{pitch:[.8,.5],hex:[8,8,8]},
 6:{pitch:[1,.75],hex:[10,10,10]},8:{pitch:[1.25,1,.75],hex:[13,13,12]},
 10:{pitch:[1.5,1.25,1],hex:[16,17,14]},12:{pitch:[1.75,1.5,1.25],hex:[18,19,17]},
 14:{pitch:[2,1.5],hex:[21,22,19]},16:{pitch:[2,1.5],hex:[24,24,22]},
 18:{pitch:[2.5,2,1.5],hex:[27,27,null]},20:{pitch:[2.5,2,1.5],hex:[30,30,null]},
 24:{pitch:[3,2],hex:[36,36,null]}
};
export const inchThreads={
 '1/4':{unc:20,unf:28,hex:['7/16','3/8']},'5/16':{unc:18,unf:24,hex:['1/2']},
 '3/8':{unc:16,unf:24,hex:['9/16']},'7/16':{unc:14,unf:20,hex:['5/8']},
 '1/2':{unc:13,unf:20,hex:['3/4']},'9/16':{unc:12,unf:18,hex:['13/16']},
 '5/8':{unc:11,unf:18,hex:['15/16']},'3/4':{unc:10,unf:16,hex:['1 1/8']},
 '7/8':{unc:9,unf:14,hex:['1 5/16']},'1':{unc:8,unf:12,hex:['1 1/2']}
};
export const formatMeasure=value=>new Intl.NumberFormat('pt-BR',{maximumFractionDigits:6}).format(value);
const clean=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim()
 .replace(/\bparafuzo/g,'parafuso').replace(/\b(?:meia|meio)\s+polegada/g,'1/2 polegada').replace(/\bum quarto(?: de polegada)?\b/g,'1/4 polegada').replace(/\btres oitavos(?: de polegada)?\b/g,'3/8 polegada').replace(/\btres quartos(?: de polegada)?\b/g,'3/4 polegada');
export function parseMeasure(value){
 const s=String(value??'').trim().replace(',','.');
 let n;
 if(/^\d+(?:\.\d+)?$/.test(s))n=Number(s);
 else {const m=s.match(/^(?:(\d+)\s+)?(\d+)\s*\/\s*(\d+)$/);if(m&&Number(m[3])>0)n=Number(m[1]||0)+Number(m[2])/Number(m[3]);}
 return Number.isFinite(n)&&n>0&&n<=1000000?n:null;
}
export function convertMeasure(value,from){
 const n=parseMeasure(value),factor={mm:1,cm:10,in:25.4}[from];
 if(n===null||!factor)return null;
 const mm=n*factor;return {mm,cm:mm/10,inches:mm/25.4};
}
export function nearestSixteenth(inches){
 const steps=Math.round(inches*16);if(steps<1||steps>16000)return null;
 const whole=Math.floor(steps/16);let numerator=steps%16,denominator=16;
 while(numerator&&numerator%2===0){numerator/=2;denominator/=2;}
 return {label:numerator?`${whole?whole+' ':''}${numerator}/${denominator}`:String(whole),inches:steps/16,mm:steps/16*25.4};
}
export function conversionAnswer(value,unit){
 const result=convertMeasure(value,unit);if(!result)return {text:'Digite uma medida positiva. Pode usar 11, 1,5 ou 7/16.',suggestions:['11 mm em polegadas','1/2 polegada em mm']};
 const f=nearestSixteenth(result.inches),exact=f&&Math.abs(result.mm-f.mm)<1e-8;
 const lead=unit==='in'?`${String(value).trim()} de polegada equivale a ${formatMeasure(result.mm)} mm.\nEm centímetros: ${formatMeasure(result.cm)} cm.`:`${formatMeasure(result.mm)} mm = ${formatMeasure(result.cm)} cm = ${formatMeasure(result.inches)} polegada(s).`;
 const showFraction=f&&!(unit==='in'&&String(value).includes('/')&&exact);
 return {text:lead+(showFraction?`\n\n${exact?'Também pode escrever':'Na escala de 1/16 de polegada, a medida mais próxima é'} ${f.label}″ (${formatMeasure(f.mm)} mm).${exact?'':` A diferença é de ${formatMeasure(Math.abs(f.mm-result.mm))} mm. Esse arredondamento não garante que uma chave encaixe: ela precisa ficar firme, sem folga.`}`:''),suggestions:['Qual chave usar?','Qual porca serve?'],pending:{intent:'conversion',from:unit,value:String(value)}};
}
export const defaultSuggestions=['Qual chave usar?','Qual porca serve?','Converter medidas'];
const diameterPattern=/[+-]?(?:\d+\s+)?\d+\s*\/\s*\d+|[+-]?\d+(?:[,.]\d+)*/;
function threadFrom(text){
 const metric=text.match(/\bm\s*(\d+(?:[,.]\d+)?)(?:\s*[x×]\s*(\d+(?:[,.]\d+)?))?\b/);
 if(metric)return {system:'metric',size:Number(metric[1].replace(',','.')),pitch:metric[2]?Number(metric[2].replace(',','.')):null};
 const fraction=text.match(/\b(\d+\s*\/\s*\d+)(?:\s*[-x×]\s*(\d+))?/);
 const whole=!fraction&&text.match(/\b(1)\s*(?:["″]|pol|polegada|unc|unf)/);
 const m=fraction||whole;if(!m)return null;
 const size=m[1].replace(/\s/g,''),series=/\bunc\b/.test(text)?'unc':/\bunf\b/.test(text)?'unf':null;
 const tpi=text.match(/\b(\d+)\s*(?:fios|tpi)\b/);
 const supplied=fraction?.[2]?Number(fraction[2]):tpi?Number(tpi[1]):null;
 return {system:'inch',size,series,tpi:supplied??(series?inchThreads[size]?.[series]:null),conflict:!!(supplied&&series&&inchThreads[size]&&supplied!==inchThreads[size][series])};
}
export function wrenchAnswer(thread){
 const row=thread?.system==='metric'?metricThreads[thread.size]:inchThreads[thread?.size];
 if(!row)return {text:'Você sabe o tamanho da cabeça, onde a chave encaixa, ou a grossura da parte com rosca? Pode escrever “cabeça de 14 mm” ou o código do parafuso, como M8. Se não souber, eu explico como conferir.',suggestions:['Como medir a cabeça?','Como medir a rosca?'],pending:{intent:'wrench'}};
 const metric=thread.system==='metric';
 const common=metric?[...new Set(row.hex.slice(0,2).filter(Boolean))]:row.hex;
 const refs=metric?common.map(formatMeasure).join(' ou ')+' mm':common.map(x=>x+'″').join(' ou ');
 const other=metric&&row.hex[2]&&!common.includes(row.hex[2])?` Alguns modelos usam ${formatMeasure(row.hex[2])} mm.`:'';
 return {text:`Para parafuso ${metric?'M'+thread.size+' (rosca de '+formatMeasure(thread.size)+' mm)':thread.size+' de polegada'}, a chave costuma ser ${refs}.${other}\n\nIsso vale para a cabeça comum de seis lados. Confira onde a chave encaixa: ela deve ficar firme, sem folga. Se a cabeça tiver um furo para chave Allen ou uma estrela para Torx, a medida é outra.`,suggestions:['Como medir a cabeça?','Converter medidas'],pending:{intent:'wrench',thread}};
}
export function nutAnswer(thread){
 if(!thread)return {text:'A porca precisa ter o mesmo tamanho e o mesmo tipo de rosca do parafuso. Você sabe a grossura da parte com rosca ou o código, como M8 ou 3/8? O número da chave, sozinho, não diz qual porca serve.',suggestions:['Porca para M8','Porca para 3/8','Não sei medir a rosca'],pending:{intent:'nut'}};
 const metric=thread.system==='metric',row=metric?metricThreads[thread.size]:inchThreads[thread.size];
 if(!row)return {text:'Não tenho uma referência segura para essa medida. Ela precisa ser conferida pela equipe. Leve o parafuso ou mande uma foto com as medidas para um vendedor identificar a porca.',suggestions:['Como medir a rosca?']};
 if(thread.conflict)return {text:`Esses dados não coincidem: a rosca ${thread.size}″ UNC tem ${row.unc} fios por polegada, e a UNF tem ${row.unf}. São quantidades diferentes de voltas da rosca no mesmo espaço. Confira com a loja qual delas é a sua.`,suggestions:['O que é rosca grossa ou fina?']};
 if(metric&&!thread.pitch)return {text:`A porca deve ser M${thread.size} também. Falta conferir o tipo de rosca: existem voltas mais juntas e mais espaçadas. Essa distância é chamada de passo.\n\nVocê sabe se é rosca grossa ou fina? Se já souber a distância em mm, pode me dizer o valor. Se não souber, não precisa adivinhar.`,suggestions:['É rosca grossa','É rosca fina','Não sei o tipo de rosca'],pending:{intent:'nut',thread}};
 if(!metric&&!thread.tpi)return {text:`A porca deve ser de ${thread.size} de polegada também. Mas há dois tipos nesta referência: rosca grossa (UNC, ${row.unc} fios por polegada) e fina (UNF, ${row.unf}). Na fina, as voltas ficam mais juntas.\n\nVocê sabe qual tipo é o seu?`,suggestions:['É rosca grossa','É rosca fina','Não sei o tipo de rosca'],pending:{intent:'nut',thread}};
 if(metric&&!row.pitch.includes(thread.pitch)||!metric&&![row.unc,row.unf].includes(thread.tpi))return {text:'Essa distância da rosca não está entre as medidas que consigo confirmar para esse parafuso. Confira com a loja antes de escolher a porca.',suggestions:['Como medir a rosca?']};
 const label=metric?`M${thread.size} × ${formatMeasure(thread.pitch)}`:`${thread.size}″-${thread.tpi} ${thread.tpi===row.unc?'UNC':'UNF'}`;
 return {text:`Pelas medidas informadas, procure uma porca ${label}.\n\nEla precisa girar no mesmo sentido da rosca do parafuso e entrar sem forçar. A resistência da porca também deve ser adequada ao trabalho; a equipe da loja pode conferir isso com você.`,suggestions:['Como medir a rosca?','Converter medidas'],pending:{intent:'nut',thread}};
}
const headWords=/cabeca|parte de cima|onde (?:a )?chave (?:entra|encaixa)|entre (?:os )?(?:dois )?lados|abertura/;
const threadWords=/rosca|grossura|diametro|espessura|corpo do parafuso|parte de baixo|voltinhas/;
const wrenchWords=/chave|soquete|cachimbo|catraca|\bboca\b|apertar|soltar|afrouxar/;
const nutWords=/porca|porquinha/;
function headAnswer(value,unit='mm',target='wrench'){
 const size=formatMeasure(parseMeasure(value)),label=size+(unit==='in'?' de polegada':' mm');
 return {text:target==='nut'?`Se ${label} é a largura da cabeça, essa é a medida da chave. Ela não informa qual porca serve. Para a porca, precisamos conferir a grossura da parte com rosca e o tipo de rosca.`:`Se a cabeça mede ${label} de um lado reto até o outro, procure uma chave ou soquete de ${label}. A chave deve encaixar firme, sem folga.\n\nNão meça pelas pontas da cabeça: isso dá um valor maior.`,suggestions:['Como medir a cabeça?','Como medir a rosca?'],pending:target==='nut'?{intent:'nut'}:null};
}
function clarifyMeasurement(value,target='wrench',unit='mm'){
 const n=parseMeasure(value),label=formatMeasure(n)+(unit==='in'?' de polegada':' mm'),row=unit==='mm'?metricThreads[n]:null;
 const possibility=target==='wrench'?`Se ${label} é a largura da cabeça, a chave é de ${label}.`:`Se ${label} é a largura da cabeça, esse é o tamanho da chave, e não o da porca.`;
 const threadHint=row&&target==='wrench'?` Se é a grossura da parte com rosca (M${n}), a chave costuma ser ${[...new Set(row.hex.slice(0,2).filter(Boolean))].map(formatMeasure).join(' ou ')} mm; alguns modelos podem variar.`:'';
 return {text:`${possibility}${threadHint}\n\nOnde você mediu: na cabeça, onde a chave encaixa, ou na parte com rosca?`,suggestions:['Medi a cabeça','Medi a parte com rosca','Não sei onde medir'],pending:{intent:'measurement',value:n,unit,target}};
}
function measuringHelp(q,previous){
 if(previous?.intent==='conversion'&&!headWords.test(q)&&!threadWords.test(q))return {text:'Claro! '+conversionAnswer(previous.value,previous.from).text.split('\n')[0]+' É a mesma medida escrita de outro jeito. Você pode me passar outro valor para converter.',suggestions:defaultSuggestions,pending:previous};
 const head=headWords.test(q)||previous?.intent==='wrench'&&!threadWords.test(q),pitch=/passo|grossa|fina|unc|unf/.test(q)||previous?.intent==='nut'&&previous.thread;
 if(previous?.intent==='measurement'&&!head&&!threadWords.test(q))return {text:`Sem problema! A cabeça é a parte onde a chave encaixa. A rosca é a parte que tem as voltinhas, onde a porca gira.\n\nA medida ${formatMeasure(previous.value)}${previous.unit==='mm'?' mm':' de polegada'} que você falou é de qual dessas partes? Se não tiver como medir, leve o parafuso à loja que a equipe confere para você.`,suggestions:['Medi a cabeça','Medi a parte com rosca'],pending:previous};
 if(head)return {text:'A cabeça é a parte onde a chave encaixa. Se ela tem seis lados, meça com uma régua de uma borda reta até a borda reta do outro lado, sem medir pelas pontas. A régua dá uma ideia; se a medida ficar entre dois números, a loja pode conferir com mais precisão. A chave certa fica firme, sem folga.',suggestions:['Medi a cabeça: 14 mm','Medi a parte com rosca: 14 mm'],pending:previous};
 if(pitch)return {text:'Rosca grossa tem as voltas mais espaçadas; na fina, elas ficam mais juntas. O “passo” é a distância de uma volta até a próxima. Só olhar uma foto pode não ser suficiente para confirmar.\n\nSe você não souber, leve o parafuso ou a porca à loja. Um vendedor confere o encaixe, sem você precisar saber esses nomes.',suggestions:['Como medir a rosca?','Quero saber a chave'],pending:previous};
 return {text:'Para escolher a chave, precisamos da largura da cabeça: é a parte onde a chave encaixa. Para escolher a porca, precisamos da grossura da parte com rosca e do tipo de rosca. O comprimento do parafuso é outra medida.\n\nVocê pode medir a grossura por fora com uma régua para ter uma ideia. Para confirmar a rosca com segurança, leve o parafuso à loja.',suggestions:['Como medir a cabeça?','Quero saber a porca','Converter medidas'],pending:previous};
}
export function answerMeasurement(question,previous=null){
 const q=clean(question).slice(0,500);
 if(!q)return {text:'Me diga a medida ou sua dúvida sobre chave, parafuso ou porca.',suggestions:defaultSuggestions};
 const value=q.match(diameterPattern)?.[0];
 let thread=threadFrom(q);
 const nut=nutWords.test(q),wrench=wrenchWords.test(q),numeric=value?parseMeasure(value):null;
 const metricValue=numeric===null?null:numeric*(/\bcm\b|centim/.test(q)?10:1);
 if(!thread&&!value&&previous?.thread&&(nut||wrench)&&(/\b(?:nele|nela|nesse|nessa|esse|essa|mesmo|mesma|ele|ela)\b/.test(q)||/^e\s+(?:a\s+)?(?:porca|chave)[?.\s]*$/.test(q)))thread={...previous.thread};
 if(/^(?:oi|ola|bom dia|boa tarde|boa noite)(?:[,!\s]+babi)?[!.\s]*$/.test(q))return {text:'Olá! Sou a Babi. Posso ajudar a escolher a chave, conferir uma porca ou converter medidas. Pode perguntar do seu jeito.',suggestions:defaultSuggestions};
 if(/^(?:obrigad[oa]|valeu|muito obrigad[oa])(?:[,!\s]+babi)?[!.\s]*$/.test(q))return {text:'Por nada! Se precisar conferir outra medida, é só me chamar.',suggestions:defaultSuggestions,pending:previous};
 if(/nao sei|nao (?:entendi|entendo)|nao tenho.*(?:regua|medir|ferramenta)|como.*(?:medir|meco|confiro|verificar)|o que (?:e|significa).*(?:passo|rosca|cabeca)|explica.*(?:melhor|simples)|resum|mais simples|como assim/.test(q))return measuringHelp(q,previous);
 if(previous?.intent==='measurement'&&!value&&!wrench&&!nut){
  if(headWords.test(q))return headAnswer(previous.value,previous.unit,previous.target);
  if(threadWords.test(q)){
   if(previous.unit!=='mm')return {text:'Me diga o tamanho da rosca em polegadas, como 3/8. Vou usar essa medida para conferir a referência.',suggestions:['Chave para 3/8','Porca para 3/8']};
   const t={system:'metric',size:previous.value,pitch:null};return previous.target==='nut'?nutAnswer(t):wrenchAnswer(t);
  }
 }
 if(previous?.intent==='nut'&&previous.thread&&!thread&&!wrench&&!nut){
  const base=previous.thread,row=base.system==='metric'?metricThreads[base.size]:inchThreads[base.size];
  if(base.system==='metric'&&/^(?:o passo (?:e )?|passo\s*)?\d+(?:[,.]\d+)?\s*(?:mm)?$/.test(q))return nutAnswer({...base,pitch:numeric});
  if(/grossa|\bunc\b/.test(q))return nutAnswer({...base,...(base.system==='metric'?{pitch:row.pitch[0]}:{series:'unc',tpi:row.unc})});
  if(/fina|\bunf\b/.test(q))return base.system==='inch'?nutAnswer({...base,series:'unf',tpi:row.unf}):{text:`Para M${base.size}, há variações de rosca fina. Preciso da distância entre uma volta da rosca e a próxima para confirmar. Se não souber, a loja confere para você.`,suggestions:row.pitch.slice(1).map(p=>`Passo ${formatMeasure(p)} mm`).concat('Não sei o passo'),pending:previous};
  if(base.system==='inch'&&/^(?:tem\s*)?\d+\s*(?:fios|tpi)?$/.test(q))return nutAnswer({...base,tpi:numeric});
 }
 const shortQuestion=q.replace(/^(?:e se for|e o de|e a de|agora|e)\s+/,'').replace(/[?!]+$/,'').trim();
 const bareMeasure=/^[\d\s,.\/+-]+\s*(?:mm|cm|pol|polegadas?|milimetros?|centimetros?|["″])?$/.test(shortQuestion);
 if(previous?.intent==='conversion'&&value&&bareMeasure){
  const from=/mm|milim/.test(shortQuestion)?'mm':/cm|centim/.test(shortQuestion)?'cm':/pol|["″]/.test(shortQuestion)?'in':previous.from;
  return conversionAnswer(value,from);
 }
 if(previous?.intent==='wrench'&&!thread&&numeric&&bareMeasure)return clarifyMeasurement(/pol|["″]/.test(q)?numeric:metricValue,'wrench',/pol|["″]/.test(q)?'in':'mm');
 const requestedUnit=q.match(/\b(?:quantos?|quantas?|qts?)\s*(mm|milimetros?|cm|centimetros?|polegadas?|pol)\b/)?.[1];
 const conversion=/conver|transform|equival|(?:em|para|pra)\s+(?:pol|mm|milim|cm|centim)|(?:quanto|quantas).*polegad/.test(q)||bareMeasure||!!requestedUnit;
 if(conversion&&value){
  const after=q.slice(q.indexOf(value)+value.length).trim();
  let from=/^(?:mm|milim)/.test(after)?'mm':/^(?:cm|centim)/.test(after)?'cm':/^(?:pol|["″])/.test(after)?'in':/(?:em|para|pra)\s+(?:mm|milim)/.test(after)?'in':/(?:em|para|pra)\s*(?:pol)/.test(after)?'mm':null;
  if(!from&&value.includes('/')&&(/^(?:mm|milim|cm|centim)/.test(requestedUnit||'')||/(?:em|para|pra)\s+(?:cm|centim)/.test(after)))from='in';
  if(from)return conversionAnswer(value,from);
  if(requestedUnit)return {text:`Esse ${value} está em milímetros, centímetros ou polegadas? Me diga a unidade para eu converter corretamente.`,suggestions:[`${value} mm em polegadas`,`${value} polegada em mm`]};
 }
 if(wrench&&/allen|torx|flangead|sextavad[oa] pesad/.test(q))return {text:'Nesse modelo, só o tamanho da rosca não diz a chave. Allen entra num furo de seis lados; Torx entra num furo em forma de estrela. Para uma cabeça especial ou com uma base larga, a medida também pode mudar. Leve o parafuso ou mostre uma foto ao vendedor para conferir o encaixe.',suggestions:['Como medir a cabeça?']};
 if(numeric&&headWords.test(q)&&(!thread||thread.system==='inch'&&/\bcabeca\s*(?:de\s*|mede\s*)?\d/.test(q))){
  const inches=/pol|["″]/.test(q)||value.includes('/');
  return headAnswer(inches?numeric:metricValue,inches?'in':'mm',nut||!wrench&&(previous?.intent==='nut'||previous?.target==='nut')?'nut':'wrench');
 }
 if(!thread&&numeric&&threadWords.test(q)&&/mm|milim|\bcm\b|centim/.test(q))thread={system:'metric',size:metricValue,pitch:null};
 if(wrench&&!thread&&value&&/parafuso/.test(q)&&/chave\s*(?:de\s*)?\d/.test(q)&&/mm|milim/.test(q)){
  const matches=Object.entries(metricThreads).filter(([,row])=>row.hex.includes(numeric)).map(([size])=>'M'+size);
  return {text:(matches.length?`Uma chave de ${formatMeasure(numeric)} mm pode servir em alguns parafusos ${matches.join(' ou ')}.`:'Não consigo identificar o parafuso só pelo número dessa chave.')+' Mas o tamanho da chave não identifica a rosca: para saber qual parafuso ou porca comprar, precisamos medir a parte com rosca.',suggestions:['Como medir a rosca?']};
 }
 if((wrench||nut)&&numeric&&!thread){
  if(/comprimento|comprido|longo/.test(q))return {text:'O comprimento do parafuso não indica qual chave ou porca serve. Para a chave, precisamos da largura da cabeça; para a porca, da grossura e do tipo da rosca.',suggestions:['Como medir a cabeça?','Como medir a rosca?']};
  if(/mm|milim|\bcm\b|centim/.test(q))return clarifyMeasurement(metricValue,nut?'nut':'wrench');
  return {text:`Esse ${formatMeasure(numeric)} está em milímetros ou polegadas? E é a medida da cabeça ou da parte com rosca? Pode responder, por exemplo, “cabeça ${formatMeasure(numeric)} mm”.`,suggestions:[`Cabeça ${formatMeasure(numeric)} mm`,`Rosca ${formatMeasure(numeric)} mm`],pending:{intent:nut?'nut':'wrench'}};
 }
 if(nut)return nutAnswer(thread);
 if(wrench)return wrenchAnswer(thread);
 if(previous?.intent==='measurement'&&thread)return previous.target==='nut'?nutAnswer(thread):wrenchAnswer(thread);
 if(previous?.intent==='nut'&&thread)return nutAnswer(thread);
 if(previous?.intent==='wrench'&&thread)return wrenchAnswer(thread);
 if(thread||/parafus/.test(q))return {text:'Você quer saber qual chave usar ou qual porca serve nesse parafuso?',suggestions:thread?[`Chave para ${thread.system==='metric'?'M'+thread.size:thread.size}`,`Porca para ${thread.system==='metric'?'M'+thread.size:thread.size}`]:['Quero saber a chave','Quero saber a porca','Como medir a cabeça?']};
 return {text:'Ainda não entendi o que você quer conferir. Você quer saber qual chave usar, qual porca serve ou converter uma medida? Pode escolher uma opção abaixo. Para dúvidas sobre resistência, aperto ou uma peça especial, fale com a equipe da loja.',suggestions:defaultSuggestions,pending:null};
}
