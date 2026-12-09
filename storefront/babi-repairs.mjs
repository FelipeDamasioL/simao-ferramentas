import {normalizeBabi,availableProduct,familyFor} from './babi-catalog.mjs';

// A small conversation state for problems expressed without a product name.
// Customer statements fill slots; they never become product specifications.
const fillWords=/\b(?:tampar|tapar|tampando|tapando)\b|\b(?:fechar|preencher|vedar)\b.*\b(?:buraco|furo|fresta|vao|abertura|parada|negocio)\b|\b(?:buraco|fresta|vao)\b.*\b(?:ar condicionado|batente|porta|janela)\b|(?:entrando|entra|passando|passa) vento/;
const vague=/\b(?:algo|coisa|negocio|parada|trem)\b/;
const materialPattern=/\b(?:alvenaria|concreto|tijolo|bloco|cimento|madeira|mdf|metal|aluminio|aco|ferro|vidro|ceramica|azulejo|louca|gesso|drywall|plastico|pvc|cpvc|borracha|marmore|granito|espelho)\b/g;
const plainYes=/^(?:sim|s|tem|esta|ta|isso)[.! ]*$/;
const plainNo=/^(?:nao|n|nao tem|nao esta)[.! ]*$/;
export const repairSources={
 fortaleza:'https://diy.bostik.com/sites/default/files/2025-01/Bostik-DIY-Brazil-Fortaleza-Espuma-Expansiva-tds.pdf',
 orbi:'https://orbiquimica.com.br/site/wp-content/uploads/2014/02/BT_6276_ORBIORBIFOAM_ESPUMA_PU_REV_00.pdf'
};

// Negation is scoped to the short clause before each hazard. Thus "não está
// vazando" does not block a dry gap, while "não é água, é gás" still blocks gas.
function negated(text,at){
 const prefix=text.slice(Math.max(0,at-75),at).split(/\b(?:mas|porem|so que)\b|[.!?;]/).at(-1);
 return /(?:^|[\s,])(?:nao|sem)\s+(?:(?:e|eh|esta|ta|tem|ha|nenhum|nenhuma|um|uma|de|com|vazando|vazamento|agua|nem|ou|estrutural|gas|pressao|parte|funcao|vou|vai|usar|uso|envolve|em)\s+){0,8}$/.test(prefix);
}
function positive(text,pattern){
 const flags=pattern.flags.includes('g')?pattern.flags:pattern.flags+'g';
 return [...text.matchAll(new RegExp(pattern.source,flags))].some(m=>!negated(text,m.index));
}
const cleaned=s=>normalizeBabi(s).replace(/\bt[aá]\b/g,'esta');

function identifyIntent(q){
 if(fillWords.test(q))return 'fill';
 if(/\bcolar\b/.test(q))return 'bond';
 if(/\b(?:fixar|prender|pendurar)\b/.test(q))return 'fix';
 if(/\bfurar\b/.test(q))return 'drill';
 if(/\bcortar\b/.test(q))return 'cut';
 if(/\bvedar\b/.test(q)&&vague.test(q))return 'fill';
 return null;
}

function updateSlots(q,state){
 const next={...state,materials:[...(state.materials||[])]};
 const materialMentions=[...q.matchAll(materialPattern)];
 const deniedMaterials=materialMentions.filter(m=>negated(q,m.index)).map(m=>m[0]);
 const addMaterials=materialMentions.filter(m=>!negated(q,m.index)).map(m=>m[0]);
 next.materials=[...new Set([...next.materials.filter(m=>!deniedMaterials.includes(m)),...addMaterials])];
 if(/ar[ -]?condicionado|\bac\b|passagem (?:do |de )?tubo/.test(q))next.location='aircon';
 else if(/batente|esquadria|entre.*(?:porta|janela).*(?:parede|alvenaria)/.test(q))next.location='frame';
 else if(/porta|janela/.test(q))next.location=next.location||'door-window';
 else if(/parede|muro/.test(q))next.location=next.location||'wall';
 else if(/cano|tubo|mangueira/.test(q))next.location=next.location||'pipe';
 else if(/telhado|telha|laje/.test(q))next.location='roof';
 if(/batente|fresta|vao|ao redor|em volta|entre|passagem|entrando vento|entra vento/.test(q))next.gap=true;
 if(/dentro (?:do|de um) (?:cano|tubo)|tampar (?:o |um )?(?:cano|tubo)|furo (?:no|do) (?:cano|tubo)|^(?:e )?o proprio (?:cano|tubo)/.test(q))next.insidePipe=true;
 if(/furo.*(?:parafuso|prego)|buraco.*(?:parafuso|prego)/.test(q))next.patch=true;
 const unsuitable=[...q.matchAll(/polietileno|polipropileno|teflon|\b(?:pe|pp|ptfe)\b|silicone/g)];
 const deniedUnsuitable=unsuitable.filter(m=>negated(q,m.index)).map(m=>m[0]);
 next.unsupportedMaterials=[...new Set([...(state.unsupportedMaterials||[]).filter(m=>!deniedUnsuitable.includes(m)),...unsuitable.filter(m=>!negated(q,m.index)).map(m=>m[0])])];
 const size=q.match(/\b(\d+(?:[.,]\d+)?)\s*(mm|cm|centimetros?|milimetros?|m|metros?)\b/);
 if(size)next.size={value:Number(size[1].replace(',','.')),unit:size[2],label:size[0],review:/^(?:m|metros?)$/.test(size[2])};
 else if(/(?:um|dois|tres|quatro|[1-4]) dedos?|pequeno|pequenininho|fininh[oa]|estreit[oa]|grande|largo|enorme/.test(q))next.size={label:q.slice(0,80),approximate:true,review:/grande|largo|enorme/.test(q)};
 else if(state.stage==='size'&&/nao sei|nao tenho.*(?:regua|trena)|nao consigo medir/.test(q))next.size={label:'a confirmar',approximate:true};
 if(state.stage==='dimensions'&&!size){
  if(/comprimento/.test(q))next.size=null;
  else if(/largura|nao sei|enorme|muito grande/.test(q))next.largeGap=true;
 }
 if(next.size?.review&&/largura/.test(q))next.largeGap=true;
 const wet=positive(q,/vazando|vazamento|passa(?:ndo)? agua|entra(?:ndo)? agua|agua sob pressao|agua com pressao|molhad[oa]/);
 const dry=/\b(?:seco|seca|so vento|somente vento|sem agua|sem vazamento)\b|nao (?:esta |ta |tem |ha )?(?:vazando|vazamento|agua)|nao (?:entra|passa) agua/.test(q);
 if(wet)next.water='wet';else if(dry)next.water='dry';
 if(state.stage==='water'){if(plainYes.test(q))next.water='wet';else if(plainNo.test(q))next.water='dry';}
 if(state.stage==='gap'&&state.location==='aircon'&&plainYes.test(q))next.gap=true;
 if(positive(q,/\bgas\b|\bglp\b|\bgasolina\b|\bcombustivel\b/))next.hazard='gas';
 else if(positive(q,/estrutural|sustentar peso|sustentar carga|sustentar (?:uma? )?(?:viga|laje)|segurar (?:uma? )?(?:viga|laje)|\bpressao\b|corta[ -]?fogo|antichama/))next.hazard='technical';
 if(/nao (?:e |eh |tem |ha )?estrutural|sem (?:funcao |uso )?estrutural/.test(q)&&next.hazard==='technical'&&!positive(q,/pressao|corta[ -]?fogo|antichama|sustentar/))next.hazard=null;
 return next;
}

function ask(state,stage,text,suggestions){return {text,products:[],suggestions,repair:{...state,stage}};}
function human(text){return {text,products:[],suggestions:['Falar com um vendedor'],repair:null};}

export function answerRepair(question,previous,products){
 const q=cleaned(question),newIntent=identifyIntent(q);
 const explicitSearch=/^(?:tem|voces tem|vcs tem|buscar|procuro|quero comprar|mostr[ae])\b/.test(q);
 if(explicitSearch&&!newIntent)return null;
 if(!newIntent&&!previous)return null;
 if(previous&&!newIntent&&(familyFor(q)||/^(?:espuma expansiva|cola|adesivo)\b/.test(q)))return null;
 // Existing, specific glue/sealant conversations keep their checked guidance.
 if(!previous&&newIntent!=='fill'&&!vague.test(q))return null;
 const intent=newIntent||previous.intent;
 const initial=previous&&previous.intent===intent?previous:{intent,materials:[]};
 const state=updateSlots(q,{...initial,intent,context:((initial.context||'')+' '+q).trim().slice(-1000)});
 if(intent==='fill'&&/\bbox\b|\bpia\b/.test(q)&&!/tubo|cano|buraco.*parede/.test(q))return {handoff:'seal',context:state.context};
 if(intent!=='fill'){
  if(intent==='bond'){
   const count=[...state.context.matchAll(materialPattern)].length;
   if(count>=2)return {handoff:'bond',context:state.context};
   return ask(state,'materials','O que você quer colar e em qual superfície? Me diga os dois materiais.',[]);
  }
  if(intent==='fix'){
   if(/vaso|bacia sanitaria/.test(state.context))return {handoff:'vaso',context:state.context};
   if(state.materials.length)return {handoff:'fixadores',context:state.context};
   return ask(state,'materials','O que você quer prender e em qual superfície?',[]);
  }
  if(state.materials.length)return {handoff:intent==='drill'?'brocas':'discos',context:state.context};
  return ask(state,'materials',intent==='drill'?'Qual material você quer furar?':'Qual material você quer cortar?',['Madeira','Metal','Concreto']);
 }
 if(state.hazard==='gas')return human('Nesse caso envolve gás ou combustível. Não vou indicar espuma ou cola para fechar esse ponto. A instalação e o reparo precisam ser conferidos por um profissional responsável.');
 if(state.hazard==='technical')return human('Isso envolve pressão, carga estrutural ou uma vedação com exigência específica. Espuma de preenchimento não é uma indicação para esse reparo. A equipe precisa conferir o sistema adequado.');
 if(state.water==='wet'||state.insidePipe)return human('Se há vazamento ou é para fechar o próprio cano, precisamos identificar a tubulação e corrigir a origem. Espuma para preencher vãos não é a indicação para esse reparo. Qual é o tipo de tubo? A equipe pode conferir a peça ou o produto adequado.');
 if(!state.location)return ask(state,'location','Onde fica o que você quer tampar: na parede, perto de uma porta/janela ou em um cano?', ['Vão no batente da porta','Buraco do ar-condicionado','Cano vazando']);
 if(state.location==='pipe'&&!state.gap)return ask(state,'gap','É o próprio tubo ou o espaço entre o tubo e a parede?', ['Espaço ao redor do tubo','É o próprio tubo']);
 if(/parte (?:da porta |da janela )?que abre|folha da porta|folha da janela/.test(q))return human('Na parte que abre, o produto precisa permitir o movimento da porta ou janela. Vou pedir à equipe uma vedação apropriada para esse encaixe; não vou indicar espuma para preencher a parte móvel.');
 if(state.location==='door-window'&&!/batente|esquadria/.test(state.context))return ask(state,'gap','A fresta fica entre o batente e a parede ou na parte da porta/janela que abre?', ['Entre o batente e a parede','Na parte que abre']);
 if(/proprio aparelho|carcaca/.test(q))return human('Se o buraco é no próprio aparelho, preciso identificar a peça e o material. Não vou indicar espuma de construção para esse conserto; a equipe pode conferir a solução adequada.');
 if(state.location==='aircon'&&!state.gap)return ask(state,'gap','É o espaço na parede ao redor dos tubos do ar-condicionado?', ['Sim, ao redor dos tubos','É no próprio aparelho']);
 if(state.location==='roof')return human('No telhado ou na laje, preciso identificar a origem da abertura e da entrada de água antes de indicar o reparo. A equipe pode conferir a solução; não vou tratar espuma de preenchimento como impermeabilização.');
 if(state.patch)return human('Para fechar um furo de prego ou parafuso e dar acabamento à parede, preciso conferir o revestimento e a massa apropriada. Vou encaminhar à equipe para escolher esse acabamento; não vou indicar espuma só por haver um buraco.');
 if(state.unsupportedMaterials?.length)return human('Esse material ou revestimento precisa de uma conferência específica de aderência. Não vou indicar automaticamente essas espumas para plásticos como PE/PP/PTFE ou sobre silicone. A equipe pode conferir uma alternativa.');
 if(!state.materials.length)return ask(state,'materials','De que material são as partes ao redor desse vão?', ['Madeira e alvenaria','Parede de alvenaria','É gesso']);
 if(!state.size)return ask(state,'size','Qual é a largura aproximada do vão? Pode responder em centímetros.', ['Cerca de 1 cm','Cerca de 3 cm','Não sei medir']);
 if(state.largeGap)return human('Para uma abertura desse porte, a equipe precisa conferir largura, profundidade e como será fechado o vão antes de escolher o preenchimento. Não vou calcular latas nem indicar espuma como solução completa sem essa avaliação.');
 if(state.size.review)return ask(state,'dimensions','Essa medida é a largura do buraco ou o comprimento da fresta? Qual é a largura aproximada?',[]);
 if(state.water!=='dry')return ask(state,'water','Nesse ponto está passando água ou há vazamento?', ['Está seco, sem água','Está passando água']);
 // Product-specific recommendations are enabled only for documented filling
 // applications, not every object that happens to contain a hole.
 const masonry=['alvenaria','concreto','tijolo','bloco','cimento'];
 const frame=state.location==='frame';
 const passage=(state.location==='aircon'||state.location==='pipe'&&state.gap)&&state.materials.every(m=>masonry.includes(m));
 if(!frame&&!passage)return human('Entendi: é um vão seco, mas esse local ou material precisa de outra conferência antes de escolher o preenchimento. A equipe pode verificar se cabe massa, selante, uma peça de acabamento ou outro produto.');
 const documented=[];
 if(passage||frame&&state.materials.every(m=>[...masonry,'madeira'].includes(m)))documented.push('L2-116850');
 if(frame&&state.materials.every(m=>[...masonry,'madeira','gesso','metal','aluminio','aco','ferro','vidro'].includes(m)))documented.push('L2-4786');
 if(!documented.length)return human('Preciso conferir a aderência em todos os materiais desse vão. Ter madeira ou alvenaria em um dos lados não basta para recomendar a espuma sobre outro material. A equipe pode verificar uma opção compatível.');
 const foam=products.filter(p=>availableProduct(p)&&documented.includes(p.sku)&&/espuma expansiva/.test(normalizeBabi(p.name)));
 if(!foam.length)return human('Para esse vão, vou conferir uma espuma de preenchimento compatível. No momento não encontrei espuma expansiva com estoque confirmado no catálogo; a equipe pode verificar uma alternativa.');
 return {text:'Para preencher esse vão seco '+(frame?'junto ao batente':'na passagem dos tubos pela alvenaria')+', a espuma expansiva de poliuretano é uma opção prevista nas fichas dos produtos abaixo. Ela preenche o espaço; não substitui reparo de vazamento nem fixação estrutural. Depois da cura, precisa de proteção contra o sol conforme a ficha. Separei as apresentações com estoque; não calculei o rendimento para esse vão. Quer escolher uma para eu confirmar a quantidade antes de colocar no carrinho?',products:foam.slice(0,2),suggestions:['Detalhes do item 1','Adicionar item 1','Falar com um vendedor'],source:foam[0].sku==='L2-4786'?repairSources.orbi:repairSources.fortaleza,repair:null};
}
