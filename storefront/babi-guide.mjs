import {hasPublicPrice,promotionFor} from './promotions.mjs';
import {answerMeasurement} from './measurement-guide.mjs';
import {answerAnchor} from './babi-anchors.mjs';
import {minQuantity,defaultQuantity,validQuantity,maxQuantity,quantityText} from './quantities.mjs';
import {normalizeBabi,availableProduct,keywords,findBabiProducts,applicationGuide,familyFor,productFacts} from './babi-catalog.mjs';
import {answerRepair} from './babi-repairs.mjs';
import {answerWheel,isWheelFastener} from './babi-wheels.mjs';
import {answerAdhesive,adhesiveSources} from './babi-adhesives.mjs';
export {normalizeBabi,availableProduct,findBabiProducts} from './babi-catalog.mjs';

// Curated guidance is tied to exact catalogue codes, never inferred from a brand.
export const applicationSources={
 silicone:adhesiveSources.silicone,
 pvc:'https://tigrecombr-prod.s3.amazonaws.com/default/files/produtos/ficha-tecnica/199%20-%20FT_Adesivo%20Plastico%20para%20PVC_0.pdf',
 mamut:'https://diy.bostik.com/sites/default/files/2026-03/Bostik-DIY-Brazil-Adesivo-Mamut-Glue-tds.pdf',
 vaso:'https://produtos.deca.com.br/P.28.17/pdf/10000048792.pdf'
};
export const babiSuggestions=['Procurar um produto','Qual produto usar?','Como comparar produtos?','Converter medidas'];
export function publicBabiProduct(p,showPrices=false){
 return {id:p.id,sku:p.sku,name:p.name,brand:p.brand||'',category:p.category,categoryLabel:p.categoryLabel||'',unit:p.unit,saleUnit:p.saleUnit||'unit',stock:p.stock,active:p.active!==false,removedAt:p.removedAt??null,imageUrl:p.imageUrl,imageIllustrative:!!p.imageIllustrative,description:p.description||'',price:hasPublicPrice(p,showPrices)?p.price:null,pricesHidden:!hasPublicPrice(p,showPrices),...(hasPublicPrice(p,showPrices)&&promotionFor(p)?{promotion:promotionFor(p)}:{})};
}
function size(p){return p.name.match(/\b\d+(?:[.,]\d+)?\s*(?:kg|gr|g|ml|lt|l)\b/i)?.[0]||'Não informada';}
export function compareBabiProducts(rows,showPrices=false){
 const products=rows.map(p=>publicBabiProduct(p,showPrices));
 return {products,rows:[
  {label:'Marca',values:products.map(p=>p.brand||'Não informada')},
  {label:'Apresentação',values:products.map(p=>size(p))},
  {label:'Medidas e tensão no nome',values:products.map(p=>productFacts(p).measurements)},
  {label:'Modelo ou referência no nome',values:products.map(p=>productFacts(p).reference)},
  {label:'Descrição cadastrada',values:products.map(p=>productFacts(p).description)},
  {label:'Unidade de venda',values:products.map(p=>p.unit||'A confirmar')},
  {label:'Estoque cadastrado',values:products.map(p=>Number.isFinite(p.stock)?quantityText(p.stock,p):'A confirmar')},
  {label:'Preço',values:products.map(p=>p.price!=null?(p.price/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})+(p.promotion?' — '+p.promotion.paymentText+' '+p.promotion.deliveryText:''):'Sob consulta')}
 ]};
}
const yes=/^(?:sim|s|pode|pode sim|pode colocar|pode adicionar|adiciona|adicione|coloca|coloque|confirmo|confirmar|sim pode|sim pode colocar|sim pode adicionar|ok|okay|beleza)[.! ]*$/;
const no=/^(?:nao|n|nao obrigado|nao obrigada|nao quero|cancelar|cancela|cancelado|deixa|deixa pra la)[.! ]*$/;
const generalJobSuggestions=['Fixar o vaso sanitário','Vedar o box','Unir tubos de PVC','Preencher rejunte'];
function jobAnswer(q,previous,products){
 const bathroom=/banheiro|chumbar/.test(q);
 let job=/vaso|bacia sanitaria/.test(q)?'vaso':/rejunt/.test(q)?'rejunte':/tubo|cano|\bpvc\b/.test(q)?'pvc':/box|pia|vedar|vedacao|silicone.*usar/.test(q)?'seal':/colar|colagem|qual cola|adesivo.*usar/.test(q)?'bond':null;
 if(bathroom&&(!job||job==='bond')&&!/madeira|vidro|ceramica/.test(q))return {text:'Você quer fixar o vaso, vedar a pia ou o box, unir tubos ou preencher o rejunte? Me diga também quais materiais vão encostar. Cada serviço pede um produto diferente.',suggestions:generalJobSuggestions,job:{type:'bathroom'}};
 if(previous&&previous.type!=='bathroom'&&!job)job=previous.type;
 if(!job)return null;
 const context=normalizeBabi((previous?.type===job?previous.context||'':'')+' '+q);
 const offer=(skus,text,source)=>{const found=products.filter(p=>skus.includes(p.sku)&&availableProduct(p));return {text:text+(found.length?' Separei estas opções com estoque cadastrado. Escolha uma para eu confirmar a quantidade antes de colocar no carrinho de orçamento.':' Não encontrei essa opção com estoque confirmado no catálogo agora. A equipe pode conferir uma alternativa.'),products:found.slice(0,4),source,job:null,suggestions:found.map((_,i)=>'Adicionar item '+(i+1))};};
 if(job==='vaso')return {text:'Se o vaso está solto, precisamos conferir a fixação prevista pelo fabricante e a vedação da saída. Cola ou silicone não substituem automaticamente os parafusos, suportes e o anel de vedação. Qual é a marca/modelo do vaso e o piso onde ele será instalado? Posso mostrar os parafusos para vaso que temos, mas o encaixe precisa ser conferido.',products:findBabiProducts(products,'parafuso vaso').slice(0,3),source:applicationSources.vaso,suggestions:['Mostrar parafusos para vaso','Falar com um vendedor'],job:null};
 if(job==='rejunte')return {text:'É para preencher o espaço entre peças ou uma junta de movimento? Qual é o revestimento e a largura da junta? Silicone, adesivo e rejunte têm funções diferentes. Não encontrei um rejunte identificado com estoque confirmado para recomendar aqui; a equipe pode conferir o produto adequado.',suggestions:['Falar com um vendedor'],job:null};
 if(job==='pvc'){
  if(/cpvc|agua quente|anel|roscado|rosca|flexivel|\bppr\b/.test(context))return {text:'Nesse caso, preciso confirmar a linha e o tipo de união. O adesivo comum de PVC não é uma indicação automática para CPVC, água quente, peças roscadas ou encaixes com anel. Confira a referência do tubo com a equipe.',suggestions:['Falar com um vendedor'],job:null};
  if(!/soldavel/.test(context))return {text:'Os tubos são de PVC rígido soldável para água fria/esgoto? Ou o encaixe é de rosca ou com anel de borracha? Me diga também o diâmetro; isso evita indicar a cola errada.',suggestions:['PVC rígido soldável, água fria','É de rosca','Tem anel de borracha'],job:{type:'pvc',context}};
  return offer(['L2-211462','L2-12099'],'Para PVC rígido e conexões soldáveis compatíveis, temos adesivo PVC Tigre em 17 g e 175 g. Escolha a apresentação conforme o serviço e respeite a preparação e o tempo de cura da embalagem.',applicationSources.pvc);
 }
 if(job==='seal'){
  if(/espelho|marmore|granito|cimento|concreto|metal|aluminio|aquario|imersao|piscina/.test(context))return {text:'Esse material ou uso exige conferir o selante específico. O silicone acético não é uma escolha automática para espelhos, pedras, cimento, metais ou imersão. Vou encaminhar essa compatibilidade para a equipe, sem indicar uma cola genérica.',suggestions:['Falar com um vendedor'],job:null};
  if((context.match(/vidro|azulejo|louca|ceramica/g)||[]).length<2)return {text:'Você vai vedar entre quais materiais: vidro e azulejo, louça e azulejo, pedra, metal ou outro? A superfície terá contato contínuo com água ou apenas respingos?',suggestions:['Vidro e azulejo, só respingos','Louça e azulejo, só respingos','É pedra ou metal'],job:{type:'seal',context}};
  return offer(['L2-10920'],'Para vedar vidro, azulejo ou louça, o silicone acético incolor Tekbond 50 g é uma opção. A superfície deve estar limpa e seca. Ele não serve para fixação estrutural, espelhos, superfícies porosas ou imersão contínua e não aceita pintura.',applicationSources.silicone);
 }
 if(job==='bond'){
  if(/peso|pesad|estrutur|movimento|submers|aquario/.test(context))return {text:'Para peças pesadas, fixação estrutural, juntas de movimento ou imersão, preciso do material, peso e modo de fixação antes de indicar um adesivo. O Mamut Glue não é indicado para fixação estrutural nem juntas de movimento. Fale com a equipe para conferir o sistema adequado.',suggestions:['Falar com um vendedor'],job:null};
  if(/plastico|polietileno|polipropileno|policarbonato|acrilico|teflon|\b(?:pe|pp|pc|pmma|ptfe)\b/.test(context))return {text:'Preciso identificar o tipo de plástico antes de escolher um adesivo. O Mamut Glue não é indicado para vários plásticos, como PE, PP, PC, PMMA e PTFE. A equipe pode conferir a marcação do material com você.',suggestions:['Falar com um vendedor'],job:null};
  if((context.match(/madeira|mdf|ceramica|azulejo|vidro|espelho|marmore|granito/g)||[]).length<2)return {text:'O que você quer colar e em qual superfície? Me diga os dois materiais e se ficará exposto à água. “Cola para banheiro” pode significar trabalhos bem diferentes.',suggestions:['Colar cerâmica em cerâmica','Colar madeira em madeira','Vedar o box'],job:{type:'bond',context}};
  return offer(['L2-117733'],'Para colagens de materiais como madeira, cerâmica ou vidro, o Mamut Glue branco Fortaleza é uma opção a conferir conforme os dois materiais. Não use para fixação estrutural ou juntas de movimento; peças pesadas precisam de suporte durante a cura. Para vedar o box ou fixar vaso, me diga essa aplicação primeiro.',applicationSources.mamut);
 }
}
export function answerBabi(question,catalog,state={}){
 const q=normalizeBabi(question).slice(0,500),consent=q.replace(/[,.!?]/g,' ').replace(/\s+/g,' ').trim(),showPrices=catalog.settings?.showPrices===true;
 const products=(catalog.products||[]).filter(p=>p.active!==false&&p.removedAt==null);
 const byId=new Map(products.map(p=>[p.id,p]));
 const previousResults=(state.results||[]).map(id=>byId.get(id)).filter(Boolean);
 const reply=(text,extra={})=>{const next={...state,pendingAdd:null,job:null,guide:null,repair:null,measurement:null,wheel:null,anchor:null,...extra.state};const rows=extra.products||[];if(extra.products)next.results=rows.map(p=>p.id);return {text,suggestions:babiSuggestions,...extra,products:rows.map(p=>publicBabiProduct(p,showPrices)),state:next};};
 const repairReply=answer=>{
  if(answer.handoff){
   if(['bond','vaso','seal'].includes(answer.handoff)){const result=jobAnswer(answer.context,{type:answer.handoff},products);return reply(result.text,{...result,state:{job:result.job,query:null,results:(result.products||[]).map(p=>p.id)}});}
   const guide=applicationGuide(answer.context,{family:answer.handoff,context:''},products);return reply(guide.text,{products:guide.products,suggestions:guide.suggestions,state:{guide:guide.guide,query:null,page:0}});
  }
  return reply(answer.text,{products:answer.products||[],suggestions:answer.suggestions,source:answer.source,state:{repair:answer.repair,query:null,page:0}});
 };
 if(!(state.pendingAdd&&yes.test(consent))&&!/falar.*(?:vendedor|equipe|loja)|atendente|horario|pagamento|frete|entrega/.test(q)){
  const wheel=answerWheel(q,state.wheel,products,{previousResults});
  if(wheel)return reply(wheel.text,{...wheel,state:{wheel:wheel.wheel,query:null,page:0,results:(wheel.products||[]).map(p=>p.id)}});
 }
 if(state.repair&&!state.pendingAdd&&/^(?:sim|s|nao|n|tem|nao tem)$/.test(consent)&&state.repair.stage==='water'){const answer=answerRepair(q,state.repair,products);if(answer)return repairReply(answer);}
 if(state.repair&&!state.pendingAdd&&/^(?:sim|s)$/.test(consent)&&state.repair.stage==='gap'){const answer=answerRepair(q,state.repair,products);if(answer)return repairReply(answer);}
 if(no.test(consent))return reply('Tudo bem, não adicionei nada. Podemos procurar outro produto.',{state:{results:state.results||[]}});
 if(state.pendingAdd&&yes.test(consent)){
  const p=byId.get(state.pendingAdd.id),n=state.pendingAdd.quantity;
  if(!availableProduct(p)||!validQuantity(n,p)||n>maxQuantity(p))return reply('Esse item ou essa quantidade não está disponível no catálogo agora. Vamos conferir outra opção?',{products:[]});
  return reply('Vou conferir o estoque e adicionar '+quantityText(n,p)+' de '+p.name+'.',{action:{type:'add',id:p.id,quantity:n},state:{results:[p.id]}});
 }
 if(yes.test(consent))return reply('Qual produto você quer adicionar? Escolha um dos itens ou diga o nome. Eu confirmo o produto e a quantidade antes.',{products:previousResults.filter(availableProduct).slice(0,4)});
 if(/^(?:oi|ola|bom dia|boa tarde|boa noite)[,! .]*(?:babi)?[! .]*$/.test(q))return reply('Olá! Sou a Babi. Posso encontrar produtos da loja, comparar opções, ajudar com aplicações e medidas e montar seu carrinho de orçamento. O que você precisa?');
 if(/^(?:obrigad[oa]|valeu|muito obrigad[oa])[! .]*$/.test(q))return reply('Por nada! Quando precisar de outra peça ou comparação, é só me chamar.',{state:{results:state.results||[]}});
 if(/o que (?:voce|vc) (?:faz|sabe)|como (?:voce|vc|a babi) (?:ajuda|funciona)|ajuda da babi|^menu[.!?]*$|comecar de novo/.test(q))return reply('Posso buscar produtos com estoque, comparar os dados cadastrados, ajudar a conferir a aplicação e montar seu orçamento. Diga o que procura ou o serviço que vai fazer. Quando faltarem medidas ou compatibilidade, eu pergunto antes de indicar.',{state:{query:null,results:[],page:0}});
 if(q==='procurar um produto')return reply('Qual produto você procura? Pode dizer o nome, marca, código ou medida. Por exemplo: “trena 5 m”, “broca 6,5 mm” ou “produtos Intelbras”.',{suggestions:['Tem trena 5 m?','Produtos Intelbras','Ferramentas Raven']});
 if(q==='qual produto usar?')return reply('O que você vai fazer e em qual material ou equipamento? Se souber, diga também as medidas. Eu procuro opções no catálogo e ajudo a conferir o que falta para escolher.',{suggestions:['Qual broca para furar concreto?','Qual disco para cortar madeira?','Qual cola usar no banheiro?']});
 if(/como.*comprar|fazer.*pedido|finalizar.*compra|comprar.*site/.test(q))return reply('Escolha os produtos com a minha ajuda e confirme as quantidades. Depois, abra o carrinho de orçamento e escolha a loja para consultar pelo WhatsApp. A equipe confirma preços, disponibilidade e condições da compra.',{links:[{label:'Ver meu carrinho',href:'/carrinho/'}]});
 if(/(?:luva|calcado|botina|bota|sapato).*(?:por par|um par|1 par|unidade.*par)|unidade.*(?:significa|quer dizer)/.test(q))return reply('Nos calçados cadastrados por par, 1 unidade no carrinho corresponde a 1 par. Nas luvas comuns da loja, 1 unidade também corresponde a 1 par. Confira sempre a apresentação indicada no produto; outros EPIs são vendidos por unidade.',{state:{results:state.results||[]}});
 if(/falar.*(?:vendedor|equipe|loja)|atendente|atendimento humano/.test(q))return reply('A equipe pode conferir a aplicação, preço e disponibilidade com você. Escolha uma das lojas no atendimento.',{links:[{label:'Falar com a loja',href:'/atendimento/'}]});
 if(/horario|que horas|(?:loja|voces).*(?:abert[ao]|fechad[ao])|funciona.*(?:domingo|sabado|feriado)|entrega|frete|prazo|parcel|pagamento|desconto|\bpix\b|cartao|boleto|dinheiro|(?:posso|pode|como|quero) trocar(?:[?! .]*$| (?:o |um |esse )?(?:produto|pedido|compra))|politica.*troca|\btrocas?\b|devolu|garantia|defeito|nota fiscal|assistencia|atacado|reserva/.test(q))return reply('Essas condições precisam ser confirmadas pela equipe: horários, entrega, frete, pagamento, trocas e garantia. Posso montar sua lista de produtos para você consultar tudo junto, sem prometer uma condição que ainda não foi informada.',{links:[{label:'Consultar a loja',href:'/atendimento/'}]});
 if(/whatsapp|numero.*loja|telefone (?:da|de voces|das) (?:loja|voces)|^(?:qual (?:e )?(?:o )?)?(?:telefone|contato)[?!. ]*$|(?:falar|entrar) em contato/.test(q)&&!/(?:cola|adesivo) de contato/.test(q))return reply('Loja 1: (63) 3415-4500. Loja 2: (63) 3415-2930. Você pode escolher a unidade e abrir o WhatsApp na página de atendimento.',{links:[{label:'Escolher a loja',href:'/atendimento/'}]});
 if(/meu pedido|minha compra|rastrea|acompanhar.*pedido/.test(q))return reply('Eu não consigo consultar pedidos ou rastreio por esta conversa. Em Minha conta você pode ver as compras registradas pela equipe; para andamento, retirada ou entrega, fale diretamente com a loja. Não precisa enviar CPF ou senha aqui.',{links:[{label:'Minha conta',href:'/minha-conta/'},{label:'Falar com a loja',href:'/atendimento/'}]});
 if(/criar conta|cadastro|esqueci.*senha|recuperar.*senha|como.*(?:entrar|login)/.test(q))return reply('Você pode criar seu cadastro com CPF ou CNPJ e acessar Minha conta. Se esqueceu a senha, use a recuperação de acesso. Não envie sua senha nesta conversa.',{links:[{label:'Minha conta',href:'/minha-conta/'},{label:'Criar conta',href:'/criar-conta/'},{label:'Recuperar acesso',href:'/recuperar-senha/'}]});
 if(/endereco|onde fica|localiza/.test(q))return reply('Temos duas lojas em Araguaína–TO: Loja 1, Av. Cônego João Lima, 22, Entrocamento; Loja 2, Rua das Gaivotas, 163, Pedro Borges. No atendimento você encontra os mapas e WhatsApp de cada unidade.',{links:[{label:'Ver endereços e contato',href:'/atendimento/'}]});
 if(/ver (?:o |meu )?carrinho|abrir carrinho|meu orcamento/.test(q))return reply('Confira os itens e quantidades no seu carrinho de orçamento. A inclusão não reserva estoque nem conclui uma compra.',{links:[{label:'Abrir meu carrinho',href:'/carrinho/'}]});
 const ordinal=q.match(/\b(?:item|opcao|produto)\s*([1-4])\b/)?.[1]||({primeiro:1,primeira:1,segundo:2,segunda:2,terceiro:3,terceira:3,quarto:4,quarta:4})[q.match(/\b(primeir[oa]|segund[oa]|terceir[oa]|quart[oa])\b/)?.[1]];
 const selected=ordinal?previousResults[Number(ordinal)-1]:previousResults.length===1?previousResults[0]:null;
 const quantityWords={um:1,uma:1,dois:2,duas:2,tres:3,quatro:4,cinco:5,seis:6,sete:7,oito:8,nove:9,dez:10};
 const numericQuantity=q.match(/\b(\d+(?:[.,]\d+)?)\s*(?:unidades?|un\.?|pares?|metros?|m|kg)\b/)?.[1]||q.match(/(?:adiciona\w*|coloc\w*|quero|leva\w*)\s+(\d+(?:[.,]\d+)?)(?!\d)/)?.[1]||String(quantityWords[q.match(/\b(um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez)\s+(?:unidades?|pares?|metros?|m|kg|dess[ae]s?)\b/)?.[1]]||'');
 const addRequest=/^(?:(?:por favor|babi|pode)\s+)*(?:adiciona\w*|coloc\w*|poe)\b/.test(q)||/\b(?:por|adicionar|colocar) (?:no|ao) carrinho\b|quero (?:esse|essa|o primeiro|a primeira)|levar esse/.test(q)||state.pendingAdd&&numericQuantity&&/^\d/.test(q);
 if(addRequest){
  const remaining=q.replace(/\b\d+(?:[.,]\d+)?\s*(?:metros?|m|kg)\b/g,' ').replace(/(?:adiciona\w*|coloc\w*|poe|no carrinho|ao carrinho|carrinho|unidades?|pares?|metros?|kg|item|por favor)/g,' ').replace(/\b(?:\d+(?:[.,]\d+)?|um|uma|dois|duas|tres|quatro|cinco|seis|sete|oito|nove|dez|quero|eu|de|do|da|o|a|esse|essa|desse|dessa|este|esta|dele|dela)\b/g,' ').trim();
  const implicit=!!ordinal||!remaining;
  const candidate=implicit?(selected||(state.pendingAdd?byId.get(state.pendingAdd.id):null)):null;
  let matches=candidate?[candidate]:findBabiProducts(products,q.replace(/(?:adiciona\w*|coloc\w*|poe|no carrinho|ao carrinho|carrinho|unidades?|metros?|kg|item)/g,' ').replace(/^\s*\d+\s+/,''));
  if(matches.length!==1)return reply(matches.length?'Encontrei mais de uma opção. Qual delas você quer colocar no carrinho?':'Qual produto você quer colocar no carrinho? Diga o nome ou escolha um item da lista.',{products:matches.slice(0,4),suggestions:matches.slice(0,4).map((_,i)=>'Adicionar item '+(i+1))});
  const p=matches[0],n=numericQuantity?Number(numericQuantity.replace(',','.')):defaultQuantity(p);
  if(!availableProduct(p)||!validQuantity(n,p)||n>maxQuantity(p))return reply('Não consigo adicionar essa quantidade. '+(availableProduct(p)?'Informe de '+minQuantity(p)+' a '+maxQuantity(p)+(p.saleUnit==='kg'?' kg.':p.saleUnit==='m'?' m.':' unidades inteiras.'):'O item está sem estoque confirmado.'),{products:availableProduct(p)?[p]:[]});
  return reply('Posso colocar '+quantityText(n,p)+' de '+p.name+' no seu carrinho de orçamento?'+(p.unit==='Par'?' Cada unidade corresponde a um par.':'')+' O preço será confirmado pela loja.'+(isWheelFastener(p)?' A inclusão no orçamento não confirma o encaixe: a equipe precisa conferir a referência para o veículo e a roda.':''),{products:[p],suggestions:['Sim, pode adicionar','Não'],state:{pendingAdd:{id:p.id,quantity:n},results:[p.id]}});
 }
 if(/compar|diferenca|qual.*mais barato|qual.*melhor.*(?:item|opcao|desses|dessas|primeiro|segundo)/.test(q)){
  if(/como comparar/.test(q))return reply('Pesquise um tipo de produto e peça “compare os dois primeiros”. Você também pode dizer, por exemplo, “compare cola PVC Tigre 17 g e 175 g”. Comparo os dados cadastrados, sem inventar desempenho ou preços.',{state:{results:state.results||[]}});
  const parts=q.replace(/^(?:compare?|comparar|qual a diferenca entre)\s*/,'').split(/\s+(?:e|com|versus|vs)\s+/);
  let rows=[],choices=[];
  if(parts.length===2){const first=findBabiProducts(products,parts[0]);let second=findBabiProducts(products,parts[1]);if(first.length===1&&second.length!==1){const base=parts[0].replace(/\d+(?:[.,]\d+)?\s*(?:kg|gr|g|ml|mm|cm|lt)?\b/g,' ');second=findBabiProducts(products,base+' '+parts[1]);}if(first.length===1&&second.length===1)rows=[first[0],second[0]];}
  if(parts.length===2&&rows.length<2){
   const first=findBabiProducts(products,parts[0]);
   const second=findBabiProducts(products,parts[1]);
   // If the second phrase is only a brand, reuse the first product family.
   const firstFamily=familyFor(parts[0],first);
   choices=[...first,...second.filter(p=>!firstFamily||firstFamily.test(p))];
  }
  const explicitPrevious=/\b(?:dois primeiros|primeiro e (?:o )?segundo|itens?\s*[1-4]|opcoes?\s*[1-4]|produtos?\s*[1-4]|esses dois|essas duas)\b/.test(q);
  if(rows.length<2&&explicitPrevious&&previousResults.length>=2){const nums=[...q.matchAll(/\b(?:itens?|opcoes?|produtos?)\s*([1-4])(?:\s*e\s*([1-4]))?/g)].flatMap(m=>[m[1],m[2]].filter(Boolean));rows=nums.length>=2?nums.map(n=>previousResults[Number(n)-1]).filter(availableProduct):previousResults.filter(availableProduct).slice(0,2);}
  if(rows.length<2){const found=choices.length?[...new Map(choices.map(p=>[p.id,p])).values()]:findBabiProducts(products,q.replace(/compar\w*|diferenca|entre|melhor|mais barato/g,''));if(found.length===2&&!choices.length)rows=found;else return reply('Quais dois produtos você quer comparar? Informe os nomes/códigos ou escolha itens da lista. Se houver várias medidas ou modelos, preciso dessa escolha primeiro.',{products:found.slice(0,4),suggestions:found.length>=2?['Compare os dois primeiros']:babiSuggestions,state:{query:null,page:0}});}
  rows=[...new Map(rows.map(p=>[p.id,p])).values()];if(rows.length<2)return reply('Escolha dois produtos diferentes para comparar.');
  return reply('Aqui estão as diferenças que constam no catálogo. A marca sozinha não indica qual é melhor; a escolha depende do serviço, material e medida. Qual é a sua aplicação?',{products:rows,comparison:compareBabiProducts(rows,showPrices),suggestions:rows.map((_,i)=>'Adicionar item '+(i+1)),state:{results:rows.map(p=>p.id)}});
 }
 const anchor=!/\b(?:converter|converta|conversao)\b/.test(q)&&answerAnchor(q,state.anchor,products);
 if(anchor)return reply(anchor.text,{...anchor,state:{anchor:anchor.anchor,query:null,page:0}});
 const repairAnswer=answerRepair(q,state.repair,products);
 if(repairAnswer)return repairReply(repairAnswer);
 const repairFamily=familyFor(q);
 if(repairFamily?.id==='borracharia'&&/qual|que.*usar|colar|consertar|reparar/.test(q)){const guide=applicationGuide(q,state.guide,products);return reply(guide.text,{products:guide.products,suggestions:guide.suggestions,state:{guide:guide.guide,query:null,page:0}});}
 const adhesive=answerAdhesive(q,state.job,products);
 if(adhesive)return reply(adhesive.text,{...adhesive,state:{job:adhesive.job,query:null,page:0}});
 const jobTrigger=/chumbar|(?:qual|que).*(?:cola|selante|silicone).*usar|colar|colagem|vedar|fixar.*vaso|unir.*(?:tubo|cano)|preencher.*rejunte|vazamento/.test(q);
 const newSearch=/^(?:tem|voces tem|vcs tem|buscar|procuro|quero comprar|mostr[ae])\b/.test(q);
 const nextFamily=familyFor(q);
 if((jobTrigger&&!/\b(?:fita|rosca)\b/.test(q))||state.job&&state.job.type!=='adhesive'&&!newSearch&&!nextFamily){const answer=jobAnswer(q,state.job,products);if(answer)return reply(answer.text,{...answer,state:{job:answer.job,query:null,results:(answer.products||[]).map(p=>p.id)}});}
 if(q==='converter medidas')return reply('Você pode usar a calculadora abaixo ou escrever uma medida, como “3/8 em mm”.',{calculator:true,suggestions:['3/8 em mm','11 mm em polegadas']});
 const measurementFollowup=state.measurement&&!newSearch&&(/^(?:e |agora |e a |e o |e se for )?[\d\s,.\/+\-]+\s*(?:mm|cm|pol|polegadas?|["″])?[?!]*$/.test(q)||/^(?:nao sei|nao entendi|medi |med[iu] |e a porca|e a chave|e rosca |rosca |passo |fina|grossa|unc|unf|nao tenho|como assim)/.test(q));
 const measure=measurementFollowup||/conver|polegada.*(?:mm|milimetro)|(?:mm|milimetro).*polegada|\b\d+\/\d+\s+em\s+mm|qual chave.*(?:parafuso|porca)|chave para m\d|como medir|passo.*rosca|porca para/.test(q);
 if(measure){const result=answerMeasurement(question,state.measurement);return reply(result.text,{suggestions:result.suggestions,state:{measurement:result.pending||null}});}
 const detailIntent=/preco|valor|custa|quant[ao]|estoque|saldo|detalhe|medida|marca|unidade|especifica|para que serve|como funciona/.test(q);
 const detailTerms=keywords(q.replace(/\b(?:item|opcao|produto)\s*[1-4]\b/g,' ').replace(/\b(?:primeir[oa]|segund[oa]|terceir[oa]|quart[oa])\b/g,' ')).filter(w=>!['esse','essa','desse','dessa','dele','dela','isso','este','esta','ele','ela','detalhes','detalhe','medida','marca','unidade','especificacoes','especificacao','para','que','serve','como','funciona','sobre','mais','conte'].includes(w));
 let detailProduct=selected&&detailIntent&&!detailTerms.length?selected:null;
 if(!detailProduct&&detailIntent&&detailTerms.length){const found=findBabiProducts(products,detailTerms.join(' '));if(found.length===1)detailProduct=found[0];}
 if(detailProduct){const p=publicBabiProduct(detailProduct,showPrices);return reply(p.name+'. '+(p.price!=null?(p.price/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):'Preço sob consulta.')+(p.promotion?' '+p.promotion.paymentText+' '+p.promotion.deliveryText:'')+' Estoque cadastrado: '+(Number.isFinite(p.stock)?quantityText(p.stock,p).replace(/\.$/,''):'a confirmar')+'.\n\n'+productFacts(p).description,{products:availableProduct(detailProduct)?[detailProduct]:[],suggestions:availableProduct(detailProduct)?['Adicionar item 1','Ver meu carrinho']:['Falar com um vendedor']});}
 if(detailIntent&&!detailTerms.length&&previousResults.length>1)return reply('De qual item você quer os detalhes? Escolha pelo número da lista.',{products:previousResults.filter(availableProduct),suggestions:previousResults.filter(availableProduct).slice(0,4).map((_,i)=>'Detalhes do item '+(i+1))});
 const applicationRequest=/\b(?:qual|que)\b.*\b(?:usar|uso|serve|indica|recomenda|melhor|furar|cortar|colocar|instalar)\b|\b(?:qual|que) (?:broca|disco|botina|luva|mangueira|multimetro|martelo|furadeira)\b|\bcomo funciona\b|\b(?:preciso|quero|procuro)\b.*\b(?:para|pra)\b|\b(?:serve|usar|uso)\b.*\b(?:para|pra|em|no|na)\b|\b(?:ferramenta para|para trocar|para extrair|para tirar)\b/.test(q);
 const selectedFamily=selected?familyFor('',[selected]):null;
 if(applicationRequest&&selectedFamily&&(!nextFamily||nextFamily.id===selectedFamily.id)&&/\b(?:serve|posso usar|funciona)\b/.test(q))return reply('Sobre '+selected.name+': '+productFacts(selected).description+'\n\n'+selectedFamily.question+' Só posso confirmar a aplicação que está descrita; outros usos precisam ser conferidos com a equipe.',{products:availableProduct(selected)?[selected]:[],suggestions:['Falar com um vendedor','Detalhes do item 1'],state:{guide:{family:selectedFamily.id,context:selected.name+' '+q},query:null,page:0}});
 const practicalRequest=/\b(?:furar|cortar|lixar|pendurar|fixar|vedar rosca|isolar fio|soltar parafuso|parafuso enferrujado)\b/.test(q)||/\b(?:broca|disco|serra copo|lixa|bucha|fita)\b.*\b(?:para|pra|pro|em)\b/.test(q)||/\b(?:indicar|indicaria|recomendaria|recomendar|sugere)\b/.test(q);
 if(applicationRequest||practicalRequest||state.guide&&!newSearch&&(!nextFamily||nextFamily.id===state.guide.family)){
  const guide=applicationGuide(q,state.guide,products);
  if(guide)return reply(guide.text,{products:guide.products,suggestions:guide.suggestions,state:{guide:guide.guide,query:null,page:0}});
 }
 const more=/^(?:mostrar?|ver|tem|quero) (?:mais|outr[oa]s?)(?: (?:opcoes|produtos?|itens))?[?!. ]*$/.test(q)||/^proxim[oa]s?(?: (?:opcoes|produtos?|itens))?[?!. ]*$/.test(q);
 const renderResults=(matches,query,page=0)=>{const offset=page*4,rows=matches.slice(offset,offset+4),hasMore=matches.length>offset+4;return reply('Encontrei '+matches.length+' '+(matches.length===1?'opção':'opções')+' com estoque cadastrado.'+(matches.length>4?' Mostrando '+(offset+1)+' a '+(offset+rows.length)+'. Você pode pedir mais opções ou informar marca e medida.':'')+' Escolha um item para ver detalhes, comparar ou montar o carrinho de orçamento.',{products:rows,suggestions:[...(hasMore?['Mostrar mais']:[]),...(rows.length>=2?['Compare os dois primeiros']:[]),...(rows.length?['Detalhes do item 1','Adicionar item 1']:[])],state:{query,page,results:rows.map(p=>p.id)}});};
 if(more&&state.query){const matches=findBabiProducts(products,state.query);const page=Number.isInteger(state.page)?state.page+1:1;if(page*4>=matches.length)return reply('Essas são todas as opções dessa busca com estoque confirmado. Você pode informar outra marca, medida ou produto.',{products:previousResults.filter(availableProduct),state:{query:state.query,page:state.page||0}});return renderResults(matches,state.query,page);}
 const refinedTerm=q.replace(/[?!]+$/,'').replace(/^(?:e\s+)?(?:(?:a|o|as|os)\s+)?(?:(?:de|da|do|marca|so|somente|tem)\s+)*/,'').trim();
 const previousFamily=familyFor(state.query||'',previousResults);
 const knownBrand=products.some(p=>p.brand&&normalizeBabi(p.brand)===refinedTerm);
 const refinement=!!state.query&&!newSearch&&(!nextFamily||nextFamily.id===previousFamily?.id)&&(knownBrand||/^(?:\d+(?:[.,]\d+)?(?:\/\d+)?\s*(?:mm|cm|m|g|kg|ml|pol|v|w)?|ph\d|sds (?:plus|max)|com bico pvc|sem bico|com bico de aco)$/.test(refinedTerm));
 let query=q;
 let matches=[];
 if(refinement){
  let base=state.query;
  if(knownBrand){for(const brand of new Set(products.map(p=>normalizeBabi(p.brand)).filter(Boolean)))base=base.split(brand).join(' ');}
  else if(/^\d/.test(refinedTerm)){base=base.replace(/\b\d+(?:[.,]\d+)?(?:\/\d+)?\s*(?:mm|cm|m|g|kg|ml|pol|v|w)?\b/g,' ');}
  const refined=(base+' '+refinedTerm).replace(/\s+/g,' ').trim();matches=findBabiProducts(products,refined);if(matches.length)return renderResults(matches,refined);return reply('Não encontrei essa variação com estoque confirmado dentro da busca anterior. Quer manter as opções anteriores ou informar outra medida ou marca?',{products:previousResults.filter(availableProduct),state:{query:state.query,page:state.page||0},suggestions:['Mostrar mais','Procurar um produto']});
 }
 if(!matches.length)matches=findBabiProducts(products,q);
 if(matches.length)return renderResults(matches,query);
 return reply('Não encontrei uma correspondência com estoque confirmado. Tente informar o produto, a marca ou a medida — por exemplo, “chave Phillips”, “cola PVC” ou “botina 40”. Se for uma aplicação, diga o que vai fazer e em qual material.',{products:[],links:[{label:'Conferir com a loja',href:'/atendimento/'}],state:{query:null,results:[]}});
}
