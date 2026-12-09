import {normalizeBabi,availableProduct,familyFor,findBabiProducts} from './babi-catalog.mjs';

// Reviewed manufacturer applications, not inferred from product brand or search tags.
export const adhesiveSources={
 silicone:'https://www.tekbond.com.br/produtos/sela-e-veda/silicones/silicone-acetico',
 mamut:'https://diy.bostik.com/sites/default/files/2026-03/Bostik-DIY-Brazil-Adesivo-Mamut-Glue-tds.pdf',
 wood:'https://casadascolas.com.br/wp-content/uploads/2023/10/FT-CASCOREZ-EXTRA.pdf'
};
const material=/\b(?:vidro|espelho|madeira|mdf|ceramica|azulejo|louca|marmore|granito|plastico|acrilico|policarbonato|polietileno|polipropileno|teflon|borracha|eva|pe|pp|pc|pmma|ptfe|metal|aluminio|inox)\b/;
const glue=/\b(?:cola|colar|colagem|adesivo|silicone|selante|grudar)\b/;
const seal=/\b(?:vedar|vedacao|selar|silicone|box|janela)\b/;
// Negation is scoped to a clause: "não é aquário, é uma janela" must not
// retain the aquarium, and "não é madeira, é vidro" must replace the material.
function positiveContext(value){
 return normalizeBabi(value).replace(/\b(?:nao|nem|sem)\b[^,;.!?]*(?=[,;.!?]|$)/g,' ').trim();
}
export function answerAdhesive(question,previous,products){
 const q=normalizeBabi(question);
 const continuation=previous?.type==='adhesive';
 const starts=glue.test(q)&&material.test(q);
 const follow=continuation&&(material.test(q)||seal.test(q)||/submers|\b(?:colar|colagem|unir|juntar|grudar|seco|seca|interno|interna|externo|externa|agua|chuva|respingos|imersao|aquario|piscina|transparente|incolor|branco|pesad[oa]|peso|estrutural|alimento|comida|prato|copo|parabrisa)\b/.test(q));
 if(!starts&&!follow)return null;
 // Preserve specialized bathroom, plumbing and tyre guidance, ordinary product
 // lookup and detail/quantity commands. Those routes own their context.
 if(/\b(?:pvc|cpvc|tubo|cano|vaso|rejunte|chumbar|pneu|camara)\b/.test(q)||/^(?:tem|voces tem|vcs tem|buscar|mostr[ae]|quero comprar)\b/.test(q)||/detalhes?|estoque|preco|quanto custa|quantas|marca do|item\s*\d/.test(q))return null;
 if(previous&&previous.type!=='adhesive'&&!starts)return null;
 const otherFamily=familyFor(q);
 if(otherFamily&&!starts)return null;
 const deniedMaterial=/\bnao (?:e|era|quero|vou)\b[^,;.!?]*/.exec(q)?.[0]||'';
 const fresh=starts&&!continuation||/\b(?:agora|na verdade|quer dizer)\b/.test(q)||material.test(deniedMaterial);
 const context=positiveContext((fresh?'':continuation?previous.context+' ':'')+q).slice(-900);
 const surfaces=value=>value.match(/\b(?:vidro|espelho|madeira|mdf|ceramica|azulejo|louca|marmore|granito|metal|aluminio|inox)\b/g)||[];
 const pair=surfaces(positiveContext(q)).length>=2||(!fresh&&previous?.pair===true)||new Set(surfaces(context)).size>=2;
 const finish=(text,rows=[],suggestions=[],source)=>({text,products:rows,suggestions:[...suggestions,...rows.slice(0,2).map((_,i)=>'Adicionar item '+(i+1))].slice(0,4),source,job:{type:'adhesive',context,pair}});
 const brands=[...new Set(products.map(p=>normalizeBabi(p.brand)).filter(Boolean))].filter(b=>(' '+context+' ').includes(' '+b+' '));
 const sizes=[...context.matchAll(/\b\d+(?:[.,]\d+)?\s*(?:kg|g|ml)\b/g)].map(m=>m[0]);
 const pick=(skus)=>{
  const rows=skus.flatMap(sku=>products.filter(p=>p.sku===sku&&availableProduct(p)&&(!brands.length||brands.includes(normalizeBabi(p.brand)))));
  return (sizes.length?findBabiProducts(rows,sizes.join(' ')):rows).slice(0,4);
 };
 const offer=(skus,intro,question,source,suggestions=[])=>{
  const rows=pick(skus);
  return finish((rows.length?intro+' Opções com estoque: '+rows.map(p=>p.name).join('; ')+'.':'Não encontrei essa opção com estoque confirmado no catálogo agora.')+' '+question,rows,suggestions,source);
 };
 if(/aquario|imersao|submers|piscina|estrutural|para.?brisa|laminado|\b(?:alimento|comida|prato|copo|pressao|gas)\b/.test(context))return finish('Essa aplicação precisa de adesivo específico. Para aquário/imersão, contato com alimentos, vidro laminado, para-brisa ou fixação estrutural, não vou indicar silicone ou cola de uso geral. Diga a peça e as condições de uso para a equipe conferir a especificação.',[],['Falar com um vendedor']);
 if(/vidro.*(?:quebrad|trincad)|(?:quebrad|trincad).*vidro/.test(context))return finish('Qual peça de vidro quebrou: objeto decorativo, janela, box ou outra? Colar uma trinca não recupera automaticamente a resistência do vidro. Para box, janela ou peça que sustenta peso, a equipe precisa avaliar a substituição; não vou indicar uma cola genérica para esse reparo.',[],['Falar com um vendedor']);
 if(/\b(?:plastico|acrilico|policarbonato|polietileno|polipropileno|teflon|borracha|eva|pe|pp|pc|pmma|ptfe)\b/.test(context))return finish('Qual é o tipo de material e em que ele será colado? Plásticos como PE, PP, PC, PMMA e PTFE exigem conferir o adesivo; o Mamut Glue não é indicado para eles. Na borracha, a composição também muda a escolha. Se houver uma sigla na peça, me diga qual é.',[],['Falar com um vendedor']);
 if(/pesad[oa]|\bpeso\b|movimento/.test(context))return finish('Qual é o peso da peça, a outra superfície e como ela será apoiada? O adesivo não substitui a fixação estrutural. Peças pesadas precisam de suporte durante a cura; a equipe deve conferir o sistema antes da escolha.',[],['Falar com um vendedor']);
 const glass=/\bvidro\b/.test(context),mirror=/\bespelho\b/.test(context),wood=/\b(?:madeira|mdf)\b/.test(context);
 const exposure=/\b(?:seco|seca|respingos|chuva|agua|interno|interna|externo|externa)\b/.test(context);
 const followup=pair&&exposure?'Se quiser, escolha o item abaixo para eu confirmar a quantidade antes de adicionar ao orçamento.':!pair?'Em qual outra superfície será aplicado? Vai ficar em local seco ou ter contato com água?':'Vai ficar em local seco ou exposto à água?';
 const sealing=/\b(?:vedar|vedacao|selar)\b/.test(q)||(!/\b(?:colar|colagem|unir|juntar|grudar)\b/.test(q)&&seal.test(context));
 if(sealing){
  if(mirror||/marmore|granito|metal|aluminio|concreto|cimento/.test(context))return finish('Para essa superfície, preciso conferir um selante compatível. O silicone acético não é uma indicação automática para espelho, pedra, concreto ou metal. É vedação de uma junta ou colagem de uma peça?',[],['É colagem','Falar com um vendedor']);
  if(glass||/azulejo|louca|ceramica/.test(context))return offer(['L2-10920'],'Para vedação de vidro e superfícies vitrificadas, o silicone acético incolor Tekbond 50 g é uma opção. Ele não serve para fixação estrutural, espelhos ou imersão contínua.',followup,adhesiveSources.silicone,pair&&exposure?[]:['Vidro e azulejo, só respingos','Vidro com vidro, só respingos']);
 }
 if(glass&&!/\b(?:colar|colagem|grudar|juntar|unir)\b/.test(context)){
  const silicone=pick(['L2-10920']),mamut=/transparente|incolor/.test(context)?[]:pick(['L2-117733']);
  const parts=[];
  if(silicone.length)parts.push('Para vedar vidro, temos o silicone acético incolor Tekbond 50 g. Ele é para vedação, não para sustentar ou reparar estruturalmente uma peça de vidro.');
  if(mamut.length)parts.push('Para colagem, o Mamut Glue Fortaleza aceita vidro entre os materiais indicados; ele é branco, então a emenda pode aparecer. Precisamos conferir a outra superfície.');
  return finish((parts.join('\n\n')||'Não encontrei essas opções com estoque confirmado agora.')+'\n\nVocê quer vedar o box/janela ou colar uma peça? Em qual material?', [...silicone,...mamut],['Vedar vidro e azulejo','Colar vidro com vidro'],adhesiveSources.mamut);
 }
 if(wood&&!glass&&!mirror&&!/ceramica|azulejo|marmore|granito|metal|aluminio|inox/.test(context)){
  if(/agua|chuva|externo|externa|molha/.test(context))return finish('A cola branca Cascorez Extra é para uso interno e seco; não vou indicá-la para uma peça exposta à água. A madeira será colada em madeira ou em outro material? É respingo, chuva ou imersão?',[],['Falar com um vendedor']);
  if(pick(['L2-6330','L2-4784']).length)return offer(['L2-6330','L2-4784'],'Para madeira com madeira em ambiente interno e seco, a cola Cascorez Extra é uma opção. Siga a preparação, prensagem e cura da embalagem.',followup,adhesiveSources.wood,pair&&exposure?[]:['Madeira com madeira, local seco']);
 }
 if(glass||mirror||wood||/ceramica|azulejo|marmore|granito/.test(context)){
  if(/transparente|incolor/.test(context))return finish('Para colagem transparente, o Mamut Glue branco não atende ao acabamento que você pediu. O silicone incolor é uma opção de vedação, não um substituto automático para colar ou sustentar vidro. Qual peça e quais superfícies serão unidas?',[],['Falar com um vendedor']);
  return offer(['L2-117733'],'Para colagem de materiais como vidro, espelho, madeira ou cerâmica, o Mamut Glue branco Fortaleza é uma opção conforme a aplicação. A cor branca pode aparecer na emenda; não é para fixação estrutural nem juntas de movimento.',followup+(mirror?' No espelho, precisamos conferir também o revestimento do verso e o apoio durante a cura.':''),adhesiveSources.mamut,pair&&exposure?[]:['Colar vidro com vidro','Colar madeira em madeira']);
 }
 return finish('Quais são os dois materiais que você quer unir? Vai colar uma peça ou vedar uma fresta? Me diga também se ficará exposto à água, para eu escolher uma opção do estoque.',[],['Cola para vidro','Cola para madeira']);
}
