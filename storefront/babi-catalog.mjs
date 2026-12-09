import {minQuantity} from './quantities.mjs';

const aliases={vidros:'vidro',espelhos:'espelho',azulejos:'azulejo',madeiras:'madeira',lixas:'lixa',fitas:'fita',pro:'para',p:'para',ch:'chave',jg:'jogo',botinas:'botina',botas:'bota',sapatos:'sapato',luvas:'luva',chaves:'chave',parafusos:'parafuso',colas:'cola',adesivos:'adesivo',selantes:'selante',silicones:'silicone',brocas:'broca',videa:'widia',vidia:'widia',trenas:'trena',alicates:'alicate',martelos:'martelo',discos:'disco',mangueiras:'mangueira',cabos:'cabo',buchas:'bucha',soquetes:'soquete',antenas:'antena',multimetros:'multimetro',amperimetros:'amperimetro',ferramentas:'ferramenta',metros:'m',metro:'m',milimetros:'mm',milimetro:'mm',centimetros:'cm',centimetro:'cm',gramas:'g',grama:'g',gr:'g',litros:'l',litro:'l',lt:'l',polegadas:'pol',polegada:'pol'};
export const normalizeBabi=value=>String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/\b(?:phil+ips|fil+ips|fil+ipes|phillips)\b/g,'phillips').replace(/fenda cruzada/g,'phillips').replace(/[“”″]/g,'"').replace(/\b[a-z]+\b/g,w=>aliases[w]||w).replace(/\s+/g,' ').trim();
export const availableProduct=p=>!!p&&p.active!==false&&p.removedAt==null&&Number.isFinite(p.stock)&&p.stock>=minQuantity(p);
// Keep dimensions intact. In particular 6,5 is not 6, 16 is not 6, and a
// catalogue SKU is not evidence of a shoe size or a drill diameter.
const canonical=value=>normalizeBabi(value).replace(/(\d),(?=\d)/g,'$1.').replace(/(\d)\s*(mm|cm|kg|ml|pol|g|m|l|v|w)\b/g,'$1 $2').replace(/(\d)\s*(?:''|")/g,'$1 pol').replace(/\b([a-z]+)-(\d+[a-z]*)\b/g,'$1$2').replace(/\b(et|epe|ae|lde|lea|ist|esp|mci|eac|fx|ph)\s+(\d+[a-z]*)\b/g,'$1$2').replace(/\b(botina|bota|broca|trena)(\d)/g,'$1 $2');
const words=value=>canonical(value).match(/[a-z]+\d+[a-z0-9]*|\d+(?:\.\d+)?(?:\/\d+)?|[a-z]+/g)||[];
const stop=new Set('oi ola babi tem voces voce vc vcs quero preciso procuro procurando busco buscando buscar encontrar mostra mostrar mostre ver algum alguma uma um de da do das dos as os a o pra para por com e ou ai pode me qual quais disponivel disponiveis item produto produtos favor comprar quanto quantos quanta quantas custa custam preco valor estoque saldo bom dia boa tarde noite na no loja site em por favor codigo referencia modelo'.split(' '));
for(const word of ['queria','gostaria','recomendaria','indicaria','recomenda','indica'])stop.add(word);
export const keywords=value=>words(value).filter(w=>!stop.has(w));
const dimensions=value=>[...canonical(value).matchAll(/\b(\d+(?:\.\d+)?(?:\/\d+)?)\s+(mm|cm|kg|ml|pol|g|m|l|v|w)\b/g)].map(m=>({number:m[1],unit:m[2],key:m[1]+' '+m[2]}));
const index=new WeakMap();
function indexed(p){
 let item=index.get(p);
 if(!item){const name=words(p.name),brand=words(p.brand),category=words(p.categoryLabel||p.category),description=words(p.description||'');item={name,brand,category,description,dimensions:dimensions(p.name),title:canonical(p.name),sku:canonical(p.sku)};index.set(p,item);}
 return item;
}
const wordMatch=(t,list)=>list.includes(t)||(t==='cola'&&list.includes('adesivo'));
export function findBabiProducts(products,query,{details=false}={}){
 const tokens=keywords(query),dims=dimensions(query);
 if(!tokens.length)return [];
 const exactSku=canonical(query).replace(/^(?:codigo|referencia|sku)\s*/,'').trim();
 const exact=products.filter(p=>availableProduct(p)&&canonical(p.sku)===exactSku);
 if(exact.length)return exact;
 return products.filter(availableProduct).map(p=>{
  const ix=indexed(p);
  if(dims.some(d=>!ix.dimensions.some(pd=>pd.key===d.key)))return null;
  let score=0;
  for(const t of tokens){
   // Numbers and model references must occur in the name, never in category,
   // admin notes, stock, SKU or a generic description.
   const numeric=/\d/.test(t),name=wordMatch(t,ix.name),brand=wordMatch(t,ix.brand),category=!numeric&&wordMatch(t,ix.category),detail=details&&!numeric&&wordMatch(t,ix.description);
   if(!name&&!brand&&!category&&!detail)return null;
   score+=name?8:brand?6:category?2:1;
  }
  if(tokens.includes('phillips')&&!ix.name.includes('phillips'))return null;
  if(tokens.includes('fenda')&&(!ix.name.includes('fenda')||ix.name.includes('phillips')&&!ix.name.includes('jogo')))return null;
  return {p,score};
 }).filter(Boolean).sort((a,b)=>b.score-a.score||a.p.name.localeCompare(b.p.name,'pt-BR')).map(x=>x.p);
}

export const familyRules=[
 {id:'lubrificantes',match:/desengripante|parafuso enferrujado|soltar.*(?:parafuso|porca)|lubrificar/,test:p=>/desengripante|lubrificante/.test(normalizeBabi(p.name)),label:'lubrificantes e desengripantes',question:'É para destravar uma peça enferrujada ou lubrificar durante o uso? Qual é o mecanismo e o material? A especificação precisa corresponder ao equipamento.'},
 {id:'fitas',match:/\bfita\b|vedar rosca|isolar fio/,test:p=>/\bfita\b/.test(normalizeBabi(p.name)),label:'fitas',question:'É para vedar uma rosca, isolar uma ligação elétrica ou proteger durante a pintura? Diga a aplicação e a largura necessária.'},
 {id:'lixas',match:/\blixa\b|\blixar\b/,test:p=>/\blixa\b/.test(normalizeBabi(p.name)),label:'lixas',question:'Qual material vai lixar? É para retirar material ou fazer acabamento? Diga a granulação e se usará lixa manual ou máquina.'},
 {id:'raven',match:/\braven\b|(?:trocar|extrair|tirar|sacar).*(?:bucha|terminal|retentor|rolamento)|sincronismo|comando de valvulas/,test:p=>normalizeBabi(p.brand)==='raven'||p.category==='chaves-especiais-e-automotivas',label:'ferramentas automotivas',question:'Qual serviço vai fazer e qual é o veículo, ano, motor e, se envolver transmissão, o câmbio? Se já tiver o código da ferramenta, me diga. O modelo do carro sozinho não confirma a compatibilidade.'},
 {id:'intelbras',match:/\bintelbras\b/,test:p=>normalizeBabi(p.brand)==='intelbras',label:'produtos Intelbras',question:'Você procura antena, filtro de linha, iluminação de emergência, sensor, fechadura ou mouse? Diga a finalidade e, se souber, o modelo. Conexões, tensão e acessórios necessários precisam corresponder ao seu equipamento.'},
 {id:'serras-copo',match:/\bserras?[ -]?copo\b/,test:p=>p.category==='serras-copo'||/\bserras?[ -]?copo\b/.test(normalizeBabi(p.name)),label:'serras-copo',question:'Qual material vai furar e qual é o diâmetro do furo? Depois conferimos o encaixe e a máquina para escolher a serra-copo cadastrada.'},
 {id:'borracharia',match:/\bborracharia\b|\bpneu\b|\bcamara\b|\bremendo\b|\bmacarrao\b|\bmanchao\b|vulcaniz/,test:p=>p.category==='borracharia',label:'produtos para borracharia',question:'Qual serviço vai fazer e em qual pneu ou câmara? Diga a medida ou referência. Para um reparo, a equipe precisa avaliar o dano antes de confirmar o remendo adequado.'},
 {id:'brocas',match:/\bbroca\b|\bfurar\b/,test:p=>/broca/.test(normalizeBabi(p.category+' '+p.name))&&!/serra[ -]?copo/.test(normalizeBabi(p.name)),label:'brocas',question:'Qual material vai furar, qual o diâmetro do furo e qual é o encaixe da máquina: comum, SDS Plus ou SDS Max? Posso filtrar as medidas cadastradas; o encaixe precisa ser conferido.'},
 {id:'discos',match:/\bdisco\b|\blamina\b|\bcortar\b/,test:p=>/discos-|disco|lamina de serra/.test(normalizeBabi(p.category+' '+p.name)),label:'discos e lâminas',question:'Qual material vai cortar e qual máquina vai usar? Preciso do diâmetro do disco, medida do furo e rotação permitida pela máquina. A compatibilidade deve ser conferida no disco e no manual.'},
 {id:'calcados',match:/\bbotina\b|\bbota\b|\bsapato\b|\bcalcado\b/,test:p=>/botinas?|botas?|sapatos?/.test(p.category||'')||/\b(?:botina|bota|sapato)\b/.test(normalizeBabi(p.name)),label:'calçados',question:'Qual é o tamanho e a atividade? Precisa de bico de aço, PVC ou sem bico? Vou usar a proteção indicada no cadastro; a certificação e a adequação ao trabalho devem ser conferidas na etiqueta.'},
 {id:'epis',match:/\bepi\b|\bluva\b|\brespirador\b|\bmascara\b|\boculos\b|\bcapacete\b|\bprotetor auricular\b/,test:p=>/protecao|respiradores|capacetes|cintos-/.test(p.category||''),label:'EPIs',question:'Qual é a atividade e o risco: impacto, poeira, produto químico, ruído ou eletricidade? Diga também o tamanho. O nome do EPI não comprova proteção para qualquer risco; a equipe confere a classe, o CA e a aplicação.'},
 {id:'mangueiras',match:/\bmangueira\b/,test:p=>p.category==='mangueiras'||/\bmangueira\b/.test(normalizeBabi(p.name)),label:'mangueiras',question:'É para água, ar, gás ou sistema hidráulico? Qual o diâmetro, comprimento, pressão e conexão? Mangueiras avulsas são vendidas por metro; kits e mangueiras prontas seguem a unidade indicada no produto.'},
 {id:'cabos',match:/\bcabo de aco\b/,test:p=>p.category==='cabos-de-aco'||/cabo de aco/.test(normalizeBabi(p.name)),label:'cabos de aço',question:'Qual a aplicação, diâmetro e comprimento? Para sustentar ou elevar cargas, a capacidade depende também da construção, terminais e instalação; a equipe precisa confirmar a especificação. Os cabos avulsos cadastrados são vendidos por metro.'},
 {id:'fixadores',match:/\bbucha\b|\bparafuso\b|\bchumbador\b|\bprego\b|\bpendurar\b|\bfixar\b/,test:p=>/buchas-para-parede|parafusos|chumbadores|pregos/.test(p.category||''),label:'fixadores',question:'O que você vai fixar, em qual base e com qual peso? Se já tiver a medida, informe diâmetro, comprimento e tipo de rosca. Buchas para parede e peças automotivas têm aplicações diferentes.'},
 {id:'medidores',match:/\bmultimetro\b|\bamperimetro\b|medir (?:corrente|tensao|voltagem)/,test:p=>p.category==='multimetros-e-amperimetros'||/multimetro|amperimetro/.test(normalizeBabi(p.name)),label:'multímetros e amperímetros',question:'Vai medir tensão, corrente, resistência ou outra função? Qual a faixa e se é AC ou DC? A função e a categoria de medição precisam constar na ficha do modelo; não dá para concluir isso só pela marca.'},
 {id:'eletricas',match:/\bfuradeira\b|\bmartelete\b|\besmerilhadeira\b|\bparafusadeira\b|\bserra\b/,test:p=>p.category==='eletricas',label:'ferramentas elétricas',question:'Qual trabalho e material, e qual a tensão disponível? Prefere ferramenta com fio ou bateria? Para bateria, precisamos confirmar também a plataforma e os itens incluídos no kit.'},
 {id:'manuais',match:/\bmartelo\b|\balicate\b|\bchave\b|\btrena\b|\bcaixa de ferramenta\b/,test:p=>/martelos|alicates|chaves-|trenas|caixas-de-ferramentas|manuais/.test(p.category||''),label:'ferramentas',question:'Qual serviço vai fazer e qual medida ou tipo de ferramenta precisa? Posso mostrar as características cadastradas e comparar as opções disponíveis.'}
];
export function familyFor(text,products=[]){
 const q=normalizeBabi(text);return familyRules.find(r=>r.match.test(q))||((products.length&&familyRules.find(r=>products.every(r.test)))||null);
}
export function familyProducts(products,family){return products.filter(p=>availableProduct(p)&&family.test(p));}
// Material guidance deliberately uses product titles/categories, not a loose
// description mentioning unsuitable uses. Dimensions/brands/fittings stay exact.
function practicalOptions(context,family,pool){
 const kind=family.id;
 let test,intro;
 const title=p=>normalizeBabi(p.name),named=p=>normalizeBabi(p.name+' '+p.category);
 if(kind==='brocas'){
  if(/\b(?:porcelanato|vidro|ceramica|inox)\b/.test(context)){
   const m=context.match(/\b(?:porcelanato|vidro|ceramica|inox)\b/)[0];test=p=>new RegExp('\\b'+m+'\\b').test(title(p));intro='Para esse material, procuro brocas que o identifiquem expressamente no cadastro.';
  }else if(/concreto|alvenaria|tijolo/.test(context)){test=p=>/widia|concreto|alvenaria/.test(named(p));intro='Para concreto ou alvenaria, procure broca de vídea (metal duro) própria para esse material.';}
  else if(/\b(?:metal|aco|ferro|aluminio)\b/.test(context)){test=p=>/hss|aco rapido|para metal|p\/metal/.test(named(p));intro='Para aço comum e outros metais compatíveis, procure broca HSS (aço rápido). Inox exige conferir uma broca indicada para ele.';}
  else if(/madeira|mdf/.test(context)){test=p=>/madeira|broca chata|serpentina/.test(named(p));intro='Para madeira, separei brocas identificadas para madeira; o formato depende do diâmetro e da profundidade do furo.';}
 }else if(kind==='serras-copo'){
  if(/\b(?:metal|aco|ferro)\b/.test(context)){test=p=>/bimetal|metal|hss/.test(title(p));intro='Para abrir furos maiores em metal, procure serra-copo identificada para metal/bimetálica, conforme o material e o diâmetro.';}
  else if(/madeira|mdf/.test(context)){test=p=>/madeira/.test(title(p));intro='Para madeira, separei serras-copo com essa aplicação identificada no nome.';}
  else if(/porcelanato|vidro|ceramica|concreto/.test(context)){const m=context.match(/porcelanato|vidro|ceramica|concreto/)[0];test=p=>title(p).includes(m);intro='Nesse material, a serra-copo precisa ter a aplicação específica indicada pelo fabricante.';}
 }else if(kind==='discos'){
  if(/madeira|mdf/.test(context)){
   if(/esmerilhadeira|emerilhadeira|lixadeira/.test(context))return {matches:[],intro:'Para cortar madeira com esmerilhadeira, não vou sugerir lâmina dentada nem disco de corrente. Use uma serra apropriada e confira os acessórios admitidos pelo fabricante.'};
   test=p=>/madeira/.test(named(p))&&!/corrente|motos?serra/.test(title(p));intro='Para cortar madeira, procure lâmina ou disco próprio para madeira e para a sua serra.';
  }else if(/porcelanato|ceramica/.test(context)){test=p=>/porcelanato|ceramica/.test(title(p));intro='Para revestimento, a indicação de cerâmica ou porcelanato precisa corresponder ao material que você vai cortar.';}
  else if(/concreto|alvenaria|parede/.test(context)){test=p=>/diamantad|concreto|alvenaria/.test(named(p));intro='Para concreto ou alvenaria, há discos diamantados; confirme o material de corte e a máquina. “Parede” pode ter outro revestimento.';}
  else if(/\b(?:metal|aco|ferro|inox)\b/.test(context)){test=p=>/corte/.test(named(p))&&/metal|aco|ferro|inox/.test(named(p))&&!/madeira|desbaste/.test(title(p));intro='Para cortar metal, procure disco de corte indicado para o metal; disco de desbaste tem outra função.';}
 }else if(kind==='fixadores'&&/gesso|drywall/.test(context)){
  test=p=>/bucha/.test(title(p))&&/gesso|drywall/.test(title(p));intro='Para gesso/drywall, procure bucha própria para esse tipo de parede. Preciso saber se é placa oca e o peso do objeto; o nome da bucha não confirma a carga suportada.';
 }else if(kind==='lixas'){
  if(/madeira|mdf/.test(context)){test=p=>/madeira/.test(title(p));intro='Para lixar madeira, comece por uma lixa indicada para madeira. A granulação depende de quanto precisa remover e do acabamento desejado.';}
  else if(/metal|ferro|aco/.test(context)){test=p=>/ferro|metal/.test(title(p));intro='Para lixar metal, procure lixa identificada para ferro/metal; a granulação muda entre remoção e acabamento.';}
 }else if(kind==='fitas'){
  if(/rosca/.test(context)){test=p=>/veda[ -]?rosca/.test(title(p));intro='Para uma conexão roscada compatível que veda na rosca, procure fita veda-rosca. Ela não substitui anel/junta nem é indicação automática para gás, alta pressão ou qualquer material.';}
  else if(/isolar|eletric|\bfio\b|isolante/.test(context)){test=p=>/isolante/.test(title(p));intro='Para isolamento elétrico, procure fita isolante com especificação adequada à tensão e temperatura. A ligação deve ser feita com o circuito desenergizado e conexão apropriada.';}
  else if(/pintura|crepe/.test(context)){test=p=>/crepe/.test(title(p));intro='Para mascarar durante a pintura, procure fita crepe; a superfície e o tempo de remoção precisam corresponder à indicação da embalagem.';}
 }else if(kind==='lubrificantes'&&/enferrujad|desengrip|soltar/.test(context)){
  test=p=>/desengripante/.test(title(p));intro='Para ajudar a soltar parafuso ou porca enferrujada, um desengripante é a categoria indicada. Confira a compatibilidade da superfície e as instruções da embalagem.';
 }
 if(!test)return null;
 const dims=dimensions(context),brands=[...new Set(pool.map(p=>normalizeBabi(p.brand)).filter(Boolean))].filter(b=>(' '+context+' ').includes(' '+b+' '));
 const fitting=context.match(/\bsds (?:plus|max)\b/)?.[0];
 const numbers=['brocas','serras-copo','discos','lixas'].includes(kind)?keywords(context).filter(t=>/\d/.test(t)):[];
 const matches=pool.filter(p=>test(p)&&dims.every(d=>indexed(p).dimensions.some(pd=>pd.key===d.key))&&numbers.every(n=>indexed(p).name.includes(n))&&(!brands.length||brands.includes(normalizeBabi(p.brand)))&&(!fitting||normalizeBabi(p.name).includes(fitting))&&(!/mandril comum|encaixe comum/.test(context)||!/sds/.test(title(p))));
 return {matches,intro};
}
export function applicationGuide(question,previous,products){
 const q=normalizeBabi(question),explicitFamily=familyFor(q),family=explicitFamily||familyRules.find(r=>r.id===previous?.family);
 if(!family)return null;
 const context=(explicitFamily&&explicitFamily.id!==previous?.family||/na verdade|quer dizer|nao (?:e|era|quero)/.test(q)?'':previous?.context||'')+' '+q.replace(/\b(?:nao|nem)\b[^,;.!?]*(?=[,;.!?]|$)/g,' ');
 const pool=familyProducts(products,family);
 // This guide asks for fit information. It never turns an unverified phrase
 // in a customer's question into a product specification.
 const ignored=new Set('qual que melhor bom boa usar uso usa serve servir funciona como para fazer colocar instalar recomendaria recomenda recomendar indica indicado adequada adequado preciso quero me o a e em na no nessa nesse material furar cortar trabalhar trabalho pode posso trocar extrair tirar sacar parada negocio trem coisa algo'.split(' '));
 const relevant=keywords(context).filter(t=>!ignored.has(t));
 const meaningful=relevant.filter(t=>!['raven','intelbras','ferramenta','produto'].includes(t));
 let matches=meaningful.length?findBabiProducts(pool,relevant.join(' '),{details:true}):[];
 // A named reference can be shown even if the rest of the question asks
 // about an application not present in its description. No fit claim follows.
 const references=pool.filter(p=>relevant.some(t=>/\d/.test(t)&&t.length>=4&&indexed(p).name.includes(t)));
 if(!matches.length&&references.length===1)matches=references;
 const practical=practicalOptions(context,family,pool);
 if(practical)matches=practical.matches;
 let prompt=family.question;
 if(family.id==='brocas'){
  const material=/\b(?:concreto|alvenaria|metal|aco|inox|madeira|ceramica|vidro|porcelanato)\b/.test(context),diameter=/\d\s*(?:mm|pol)|\d+\/\d+/.test(context),fitting=/sds|encaixe comum|mandril comum/.test(context);
  if(material&&!diameter)prompt='Qual é o diâmetro do furo e qual o encaixe da máquina: comum, SDS Plus ou SDS Max? Vou cruzar esses dados com o material informado e com a descrição de cada broca.';
  else if(material&&diameter&&!fitting)prompt='Qual é o encaixe da máquina: mandril comum, SDS Plus ou SDS Max? Já tenho o material e a medida; falta conferir o encaixe e a aplicação indicada para o modelo.';
  else if(material&&diameter&&fitting)prompt='Vou considerar o material, medida e encaixe informados. Confira também a aplicação indicada pelo fabricante da broca e da máquina.';
  if(/\bparede\b/.test(context)&&!material)prompt='De qual material é a parede: concreto, alvenaria, gesso ou outro? Ela tem revestimento? Me diga também o diâmetro do furo e o encaixe da máquina. “Parede” sozinho não identifica a broca.';
 }
 if(family.id==='discos'&&/madeira|concreto|parede|alvenaria|metal|aco|inox|ceramica|porcelanato/.test(context))prompt='Qual máquina vai usar e quais são o diâmetro, furo e rotação permitidos? Com o material informado, ainda preciso conferir esses dados para escolher o disco ou lâmina.';
 if(family.id==='calcados'&&/\b(?:3\d|4\d)\b/.test(context))prompt='Para qual atividade e qual proteção de bico você precisa: aço, PVC ou sem bico? Vou respeitar a numeração informada e a proteção descrita no cadastro.';
 if(family.id==='intelbras'&&/filtro|tomada|usb/.test(context))prompt='Quantas tomadas precisa e quer portas USB? Confira também a corrente, tensão e potência total dos equipamentos com os limites do modelo; o nome “filtro de linha” sozinho não confirma a capacidade.';
 if(practical&&family.id==='lixas')prompt='É para remover material ou dar acabamento? Qual granulação precisa, e vai usar manualmente ou em uma máquina?';
 if(practical&&family.id==='fitas')prompt=/rosca/.test(context)?'Qual é o material e a medida da conexão, e o que passa pelo tubo?':/isolante|isolar|eletric|fio/.test(context)?'Qual é a tensão, a temperatura de uso e a largura necessária?':'Qual a superfície e a largura da fita que precisa?';
 if(practical&&family.id==='lubrificantes')prompt='Qual peça e material estão travados? Há pintura ou plástico por perto?';
 const text=(practical?practical.intro+'\n\n':'')+prompt+(matches.length?' Separei opções com estoque cadastrado para conferir essas características.':' Não encontrei uma opção que corresponda a todos esses dados com estoque confirmado.');
 return {text,products:matches.slice(0,4),suggestions:matches.length?['Detalhes do item 1','Adicionar item 1','Compare os dois primeiros'].slice(0,matches.length>1?3:2):['Falar com um vendedor','Procurar um produto'],guide:{family:family.id,context:context.trim().slice(-900)}};
}

export function productFacts(p){
 const name=String(p.name||'');
 const measured=[...new Set(dimensions(name).map(d=>d.key.replace('.',',')))];
 const model=canonical(name).match(/\b(?:[a-z]{1,6}\d+[a-z0-9]*|\d{6})\b/g)||[];
 return {measurements:measured.length?measured.join(' · '):'Não informadas',reference:model.length?[...new Set(model)].join(' · ').toUpperCase():'Não informada',description:String(p.description||'').trim()||'Aplicação não detalhada no cadastro.'};
}
