import {categoryUrl} from './products.mjs';
import {categoryViewById,navigationCategory,navigationLabels} from './category-views.mjs';

// Navigation groups preserve every saved category and product URL.
const group=(id,name,icon,description,children)=>({id,name,icon,description,children});
export const departmentDefinitions=[
 group('parafusos','Parafusos e fixação','screw','Parafusos, porcas, arruelas e fixadores para cada aplicação.',[
  group('tipos-de-parafusos','Parafusos','screw','Escolha o formato ou a aplicação.',['parafusos-sextavados','parafusos-allen','parafusos-rosca-soberba','parafusos-flangeados','parafusos-de-latao','parafusos-para-motos','parafusos-para-silos','parafusos-de-roda','parafusos-autoatarraxantes','parafusos-para-drywall','parafusos-cabeca-chata','parafusos-phillips','parafusos-especiais']),
  'porcas','porcas-de-roda','arruelas','chumbadores-e-prisioneiros','buchas-para-parede','pregos','rebites','abracadeiras','ganchos-para-rede','olhais-de-fixacao','fitas-perfuradas'
 ]),
 group('manuais','Ferramentas manuais','wrench','Ferramentas acionadas à mão: chaves, alicates, martelos e rebitadores.',[
  group('chaves-manuais','Chaves manuais','wrench','Escolha pelo formato da chave.',['chaves-combinadas','chaves-de-boca-e-estrela','chaves-de-fenda-e-phillips','chaves-allen-e-torx','chaves-biela-e-cachimbo','chaves-ajustaveis-e-para-tubos','chaves-para-lavatorio','outras-chaves-especiais']),
  'alicates','martelos','rebitadores','soquetes-e-catracas','jogos-de-chaves-e-soquetes'
 ]),
 group('ferramentas-motorizadas','Elétricas e pneumáticas','drill','Ferramentas elétricas, a bateria e a ar comprimido.',[
  'furadeiras-e-parafusadeiras','serras-eletricas','policortes','esmerilhadeiras','marteletes','lixadeiras-e-politrizes','retificadeiras-e-microrretificas','plainas-e-tupias','motoesmeris','sopradores-termicos','impacto-eletrico','impacto-pneumatico','catracas-pneumaticas','soldadores-de-plastico','outras-ferramentas-motorizadas'
 ]),
 group('medicao-e-testes','Medição e testes','level','Medir distâncias, conferir níveis, testar circuitos e verificar pressão.',[
  group('medicao-e-marcacao','Medição e marcação','level','Trenas, níveis, esquadros e réguas de medição.',['trenas','niveis','esquadros','reguas']),
  'multimetros-e-amperimetros','testadores-eletricos','manometros'
 ]),
 group('armazenamento-e-organizacao','Caixas e organização','grid','Guarde, organize e transporte suas ferramentas e peças.',['caixas-de-ferramentas','organizadores']),
 group('construcao-e-escadas','Construção e acesso','grid','Preparação de massas, acabamento e acesso em altura.',['betoneiras','misturadores','escadas','reguas-de-pedreiro','chaves-para-construcao','rodeis-para-cortadores']),
 group('limpeza','Lavadoras e sopradores','grid','Lavadoras de pressão, lavadoras de peças e sopradores elétricos. Confira a configuração de cada equipamento.',['lavadoras','sopradores-eletricos']),
 group('jardinagem-e-poda','Jardinagem e poda','wrench','Ferramentas, máquinas e acessórios para cuidar do jardim.',['machados-e-machadinhas','foices','rastelos-e-ancinhos','tesouras-de-jardinagem','rocadeiras','motosserras','perfuradores-de-solo','sopradores-a-gasolina','atomizadores','acessorios-de-jardinagem']),
 group('motores-bombas-e-geradores','Motores, bombas e geradores','gear','Motores a gasolina, bombeamento de água e geração de energia.',['motores-a-gasolina','motobombas','geradores','outros-produtos-branco']),
 group('acessorios','Corte, furação e abrasivos','bits','Brocas, serras-copo, discos, lixas e acessórios de corte.',[
  'brocas','brocas-branco','serras-copo-e-acessorios',
  group('discos','Discos de corte e acabamento','disc','Escolha o disco pelo material e pela operação.',['discos-de-corte-e-desbaste','discos-flap','discos-diamantados','discos-para-madeira']),
  'lixas-e-abrasivos','escovas-de-aco','chaves-mandril-e-esmerilhadeira'
 ]),
 group('soldagem','Soldagem','welder','Equipamentos, consumíveis e acessórios separados por função.',[
  group('equipamentos-de-soldagem','Equipamentos de soldagem','welder','Máquinas, tochas e equipamentos auxiliares.',['maquinas-de-solda','tochas-de-solda','equipamentos-auxiliares-de-solda','equipamentos-de-solda-a-gas','ferros-de-solda']),
  group('consumiveis-de-soldagem','Consumíveis de soldagem','electrode','Eletrodos, arames, varetas e produtos químicos.',['eletrodos','soldas-e-consumiveis','quimicos-para-soldagem','gases-para-solda']),
  group('acessorios-de-soldagem','Acessórios de soldagem','torch','Conexões, bocais e itens para montar seu conjunto de solda.',['porta-eletrodos-e-garras','cabos-conectores-de-solda','bicos-e-pecas-de-tochas','macaricos-e-bicos','extensoes-para-solda-a-gas','gases-e-reguladores','conexoes-e-reparos-de-gas','esquadros-magneticos','ferramentas-para-soldagem','acessorios-diversos-de-solda'])
 ]),
 group('epis-e-sinalizacao','EPIs e sinalização','mask','Proteção individual, calçados, vestimentas e sinalização.',[
  group('calcados','Calçados','craftsman','Botas, botinas, sapatos e tênis.',['botas','botinas','sapatos-e-tenis']),
  group('protecao-individual','Proteção individual','mask','Proteja mãos, olhos, ouvidos, respiração e pele.',['luvas-de-protecao','oculos-e-protecao-facial','respiradores-e-filtros','protecao-auditiva','capacetes-e-acessorios','cintos-e-protecao-em-altura','protecao-da-pele','bandagens-de-protecao','protecao-para-soldagem','acessorios-para-mascaras']),
  group('roupas-de-protecao','Roupas e capas de proteção','mask','Capas de chuva, coletes, macacões, aventais e outras vestimentas.',['capas-de-chuva','coletes-refletivos','vestimentas-de-protecao']),
  group('sinalizacao-e-seguranca','Sinalização e segurança','grid','Cones, correntes e fitas para sinalizar e proteger áreas.',['cones-e-correntes-de-sinalizacao','fitas-de-sinalizacao','fitas-antiderrapantes'])
 ]),
 group('oficina-e-lubrificacao','Oficina e lubrificação','socket','Manutenção de veículos, borracharia e abastecimento.',[
  'macacos-jacare','ferramentas-automotivas','chaves-de-roda-e-vela','chaves-especiais-de-oficina','bombas-de-abastecimento-e-oleo','lubrificacao-e-graxeiras',
  group('borracharia-e-pneus','Borracharia e pneus','grid','Ferramentas, reparos, válvulas e acessórios para pneus.',['pneus-e-camaras','remendos-e-reparos-de-pneus','valvulas-para-pneus','calibradores-e-bicos','ferramentas-de-borracharia'])
 ]),
 group('pecas-e-reparos','Peças e manutenção','gear','Reposição, reparos e materiais para manutenção. Escolha pelo equipamento.',[
  'pecas-para-betoneira','pecas-para-compressores','pecas-para-ferramentas','pecas-para-lavadoras','pecas-para-pulverizadores','reparos-hidraulicos','reparos-para-bombas','reparos-de-maquinas-de-solda','reparos-de-vulcanizadoras','escovas-de-carvao',
  group('componentes-de-manutencao','Componentes e materiais','gear','Rolamentos, correias, apoios e matérias-primas.',['rolamentos-de-reposicao','correias-de-reposicao','outros-itens-transmissao','niveladores-de-borracha','barras-de-nitanyl'])
 ]),
 group('eletrica-e-iluminacao','Elétrica e eletrônicos','bolt','Iluminação, alimentação elétrica, automação e eletrônicos.',[
  group('iluminacao','Iluminação','bolt','Lâmpadas e iluminação de emergência.',['lampadas','iluminacao-de-emergencia']),
  group('alimentacao-eletrica','Alimentação elétrica','bolt','Transformadores, inversores, carregadores e conexões elétricas.',['autotransformadores','inversores-de-tensao','carregadores-de-bateria','tomadas-e-filtros-de-linha','fitas-isolantes','outros-itens-flach']),
  group('eletronicos-e-automacao','Eletrônicos e automação','bolt','Sensores, fechaduras, antenas e acessórios eletrônicos.',['sensores','fechaduras-eletricas','antenas','informatica','outros-eletronicos-intelbras'])
 ]),
 group('colas-fitas-e-acabamentos','Colas, vedação e fitas','grid','Adesivos, vedação, fixação adesiva e acabamento.',[
  'colas-e-selantes','espumas-expansivas','silicones-e-veda-calhas','adesivos-para-pvc','massas-plasticas-e-catalisadores',
  group('fitas-adesivas-e-vedacao','Fitas adesivas e de vedação','grid','Escolha a fita conforme a aplicação.',['fitas-crepe','fitas-dupla-face','fitas-para-embalagem','fitas-veda-rosca','fitas-asfalticas','fitas-para-parede','outras-fitas'])
 ]),
 group('movimentacao-e-amarracao','Movimentação e amarração','grid','Talhas, guinchos elétricos, manilhas, ganchos, moitões, cabos de aço, cordoalhas e cintas prontas.',['talhas-manuais','talhas-e-guinchos-eletricos','manilhas','ganchos-para-carga','moitoes-e-cadernais','cabos-de-aco','cordoalhas','cintas-de-amarracao','cintas-de-elevacao','cintas-de-reboque','outras-cintas-prontas','carrinhos-para-cilindros']),
 group('mangueiras-e-aplicacoes','Mangueiras','grid','Encontre a mangueira pelo tipo e pela aplicação indicada no cadastro.',['mangueiras-hidraulicas','mangueiras-pneumaticas','mangueiras-para-jardim','mangueiras-para-lavadoras','mangueiras-para-combustivel','mangueiras-cristal','mangueiras-industriais']),
 group('hospitalar','Reguladores hospitalares','gas','Reguladores e válvulas para equipamentos e redes hospitalares.',['produtos-hospitalares'])
];
const legacyGroups=new Set(['parafusos','manuais','acessorios']);
export const categoryRelatedIds={
 manuais:['armazenamento-e-organizacao','medicao-e-testes','oficina-e-lubrificacao'],
 'ferramentas-motorizadas':['acessorios','pecas-para-ferramentas','armazenamento-e-organizacao'],
 'armazenamento-e-organizacao':['manuais','ferramentas-motorizadas'],
 'construcao-e-escadas':['medicao-e-marcacao','pecas-para-betoneira','colas-fitas-e-acabamentos'],
 limpeza:['mangueiras-para-lavadoras','pecas-para-lavadoras'],
 'jardinagem-e-poda':['mangueiras-para-jardim','epis-e-sinalizacao'],
 'motores-bombas-e-geradores':['bombas-de-abastecimento-e-oleo','mangueiras-e-aplicacoes'],
 soldagem:['protecao-para-soldagem','acessorios-para-mascaras','reparos-de-maquinas-de-solda','manometros'],
 'oficina-e-lubrificacao':['carregadores-de-bateria','testadores-eletricos','reparos-para-bombas','reparos-hidraulicos'],
 'eletrica-e-iluminacao':['multimetros-e-amperimetros','testadores-eletricos'],
 'colas-fitas-e-acabamentos':['fitas-isolantes','fitas-de-sinalizacao'],
 'movimentacao-e-amarracao':['olhais-de-fixacao','cintos-e-protecao-em-altura'],
 'medicao-e-testes':['calibradores-e-bicos'],
 'mangueiras-e-aplicacoes':['abracadeiras']
};
export const departmentUrl=id=>legacyGroups.has(id)?categoryUrl(id):'/departamentos/'+encodeURIComponent(id)+'/';
export function flattenCategories(tree){return tree.flatMap(node=>[node,...flattenCategories(node.children||[])]);}
export function categoryTree(categories=[],products=null){
 const saved=new Map(categories.map(c=>[c.id,c])),used=new Set();
 const present=products?new Set(products.filter(p=>p.active!==false&&!p.removedAt).map(navigationCategory)):null;
 function build(def){
  if(typeof def==='string'){
   const view=categoryViewById.get(def);
   if(view){const sources=view.sources.filter(id=>saved.has(id));if(!sources.length)return null;sources.forEach(id=>used.add(id));if(present&&!present.has(view.id))return null;return {...view,url:departmentUrl(view.id),children:[],categoryIds:[view.id],sourceCategoryIds:sources,description:`Confira os produtos de ${view.name.toLowerCase()} disponíveis na loja.`};}
   const c=saved.get(def);if(!c)return null;used.add(def);
   return {...c,...navigationLabels[c.id],url:categoryUrl(c.id),children:[],categoryIds:[c.id],sourceCategoryIds:[c.id]};
  }
  const children=def.children.map(build).filter(Boolean),own=saved.get(def.id);
  if(!own&&!children.length)return null;
  if(own)used.add(own.id);
  return {...def,url:own?categoryUrl(def.id):departmentUrl(def.id),children,categoryIds:[...(own?[own.id]:[]),...children.flatMap(c=>c.categoryIds)],sourceCategoryIds:[...new Set([...(own?[own.id]:[]),...children.flatMap(c=>c.sourceCategoryIds)])]};
 }
 const roots=departmentDefinitions.map(build).filter(Boolean);
 const remaining=categories.filter(c=>!used.has(c.id)).map(c=>({...c,url:categoryUrl(c.id),children:[],categoryIds:[c.id],sourceCategoryIds:[c.id]}));
 if(remaining.length)roots.push({...group('outras-categorias','Outras categorias','grid','Mais produtos da loja.',remaining),url:departmentUrl('outras-categorias'),categoryIds:remaining.map(c=>c.id),sourceCategoryIds:remaining.map(c=>c.id)});
 return roots;
}
export function categoryTrail(id,categories=[]){
 function find(nodes,parents=[]){for(const node of nodes){if(node.id===id)return parents;const found=find(node.children,[...parents,node]);if(found)return found;}return null;}
 return find(categoryTree(categories))||[];
}
const definitionIndex=new Map();
function index(def){if(typeof def==='string')return [def];const ids=[def.id,...def.children.flatMap(index)];definitionIndex.set(def.id,new Set(ids));return ids;}
departmentDefinitions.forEach(index);
const primaryCategories=new Set(departmentDefinitions.flatMap(function leaves(def){return typeof def==='string'?[def]:def.children.flatMap(leaves);}));
export function categoryIncludes(parent,child,categories=[]){
 if(parent===child)return true;
 if(parent==='outras-categorias')return categoryTree(categories).find(c=>c.id===parent)?.categoryIds.includes(child)||false;
 return definitionIndex.get(parent)?.has(child)||(parent==='parafusos'&&String(child).startsWith('parafusos-'))||false;
}
export const legacyMachineCategories=['eletricas','chaves-de-impacto','betoneiras','misturadores','lavadoras','produtos-branco','escadas'];
export const legacyDepartmentDefinitions=[
 group('jardim-motores-e-bombas','Jardim, motores e bombas','grid','Escolha entre jardinagem ou motores, bombas e geradores.',['jardinagem-e-poda','motores-bombas-e-geradores']),
 group('cabos-cintas-e-mangueiras','Cabos, cintas e mangueiras','grid','Encontre os produtos por tipo.',['movimentacao-e-amarracao','mangueiras-e-aplicacoes'])
];
export function matchesNavigationCategory(product,category,categories=[]){
 if(category==='maquinas-e-equipamentos')return legacyMachineCategories.includes(product.category);
 const legacy=legacyDepartmentDefinitions.find(c=>c.id===category);
 if(legacy)return legacy.children.some(id=>matchesNavigationCategory(product,id,categories));
 // Keep old broad source/brand URLs; visible categories use the corrected classification.
 if(category===product.category&&!primaryCategories.has(category))return true;
 return categoryIncludes(category,navigationCategory(product),categories);
}
