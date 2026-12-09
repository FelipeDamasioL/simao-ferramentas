import {test} from 'node:test';
import assert from 'node:assert/strict';
import {categoryTree,flattenCategories,categoryTrail,categoryIncludes,departmentDefinitions} from '../storefront/category-tree.mjs';
import {listing} from '../storefront/catalog-listing.mjs';
import {categories as defaults,categoryUrl} from '../storefront/products.mjs';
import {getPages} from '../src/pages.mjs';
import {departmentDirectory} from '../src/category-navigation.mjs';
import {categoryViews,categoryViewById,navigationCategory} from '../storefront/category-views.mjs';
const leafIds=def=>typeof def==='string'?[def]:def.children.flatMap(leafIds);
const ids=departmentDefinitions.flatMap(leafIds);
const sourceIds=[...new Set(ids.flatMap(id=>categoryViewById.get(id)?.sources||[id]))];
const categories=[...defaults,...sourceIds.filter(id=>!defaults.some(c=>c.id===id)).map(id=>({id,name:id,description:'Descrição',url:categoryUrl(id),icon:'grid'}))];
const product=(id,category)=>({id,category,categoryLabel:category,name:id,brand:'Marca',unit:'Unidade',description:'Descrição',price:null,old:0,stock:3,active:true,imageUrl:'/assets/product-placeholder.svg',demo:false});
test('all saved categories have navigation coverage and their legacy URLs survive',()=>{
 const tree=categoryTree(categories),savedIds=tree.flatMap(c=>c.sourceCategoryIds);
 assert.equal(tree.length,19);assert.equal(new Set(ids).size,ids.length);
 assert.deepEqual(new Set(savedIds),new Set(categories.map(c=>c.id)));
 for(const c of categories)assert(getPages([],{categories,path:categoryUrl(c.id)}).length,`Legacy category ${c.id} remains available`);
});
test('manual tools, fasteners and nested groups include only their descendants',()=>{
 const products=[product('chave','chaves-de-fenda-e-phillips'),product('alicate','alicates'),product('porca','porcas'),product('parafuso','parafusos-allen'),product('botina','botinas'),product('luva','luvas-de-protecao'),product('disco','discos-diamantados')];
 const listed=category=>listing(products,{category,categories}).items.map(p=>p.id);
 assert.deepEqual(listed('manuais'),['chave','alicate']);assert.deepEqual(listed('chaves-manuais'),['chave']);
 assert.deepEqual(listed('parafusos'),['porca','parafuso']);assert.deepEqual(listed('tipos-de-parafusos'),['parafuso']);
 assert.deepEqual(listed('epis-e-sinalizacao'),['botina','luva']);assert.deepEqual(listed('calcados'),['botina']);assert.deepEqual(listed('acessorios'),['disco']);
 assert.deepEqual(listed('chaves-de-fenda-e-phillips'),['chave']);assert(!categoryIncludes('manuais','pecas-para-ferramentas'));
});
test('future custom categories stay reachable and filterable without changing product records',()=>{
 const extra={id:'nova-linha',name:'Nova linha <especial>',description:'<script>unsafe</script>'},all=[...categories,extra];
 const rows=[product('novo','nova-linha'),product('outro','alicates')],snapshot=JSON.stringify(rows);
 assert.equal(categoryTree(all).at(-1).children[0].id,'nova-linha');
 assert.deepEqual(listing(rows,{category:'outras-categorias',categories:all}).items.map(p=>p.id),['novo']);
 assert.equal(JSON.stringify(rows),snapshot);
 const html=departmentDirectory(categoryTree(all,rows),rows);assert(html.includes('/categorias/nova-linha/'));assert(!html.includes('<script>unsafe'));
});
test('parent and legacy pages show subcategories, correct pagination and breadcrumb paths',()=>{
 const rows=Array.from({length:30},(_,i)=>product('chave-'+i,'chaves-de-fenda-e-phillips'));
 const parent=getPages(rows,{categories,path:'/departamentos/chaves-manuais/',searchParams:'?pagina=2',showPrices:false})[0];
 assert(parent.content.includes('Escolha uma subcategoria'));assert(parent.content.includes('chave-24'));assert(!parent.content.includes('data-product-id="chave-0"'));
 assert(parent.content.includes('/categorias/chaves-de-fenda-e-phillips/'));
 assert.deepEqual(categoryTrail('chaves-de-fenda-e-phillips',categories).map(c=>c.id),['manuais','chaves-manuais']);
 const leaf=getPages(rows,{categories,path:'/categorias/chaves-de-fenda-e-phillips/',showPrices:false})[0];assert(leaf.content.includes('/departamentos/chaves-manuais/'));
 const detail=getPages(rows,{categories,path:'/produto/chave-0/'})[0];assert(detail.content.includes('/categorias/ferramentas-manuais/'));
 const menu=departmentDirectory(categoryTree(categories,rows),rows);
 for(const c of categories.filter(c=>!categoryViews.some(v=>v.sources.includes(c.id))))assert(menu.includes(`href="${categoryUrl(c.id)}"`),`Menu keeps ${c.id} reachable`);
});
test('equipment, ladders, cleaning tools and Branco accessories belong to distinct departments',()=>{
 const rows=[['Escada de alumínio','escadas'],['Betoneira CSM','betoneiras'],['Misturador para tinta MTX','misturadores'],['Lavadora de alta pressão','lavadoras'],['Furadeira Bosch','eletricas'],['Soprador elétrico Branco','eletricas'],['Chave de impacto pneumática','chaves-de-impacto'],['Chave de impacto 20 V','chaves-de-impacto'],['Roçadeira Branco','produtos-branco'],['Motor a gasolina Branco','produtos-branco'],['Jogo de brocas para metal Branco','produtos-branco']].map(([name,category],i)=>({...product(String(i),category),name}));
 const snapshot=JSON.stringify(rows),tree=categoryTree(categories,rows);
 for(const p of rows)assert.equal(tree.filter(root=>root.categoryIds.includes(navigationCategory(p))).length,1,p.name);
 const names=id=>listing(rows,{category:id,categories}).items.map(p=>p.name);
 assert.deepEqual(names('construcao-e-escadas'),rows.slice(0,3).map(p=>p.name));
 assert.deepEqual(names('limpeza'),[rows[3].name,rows[5].name]);
 assert.deepEqual(names('ferramentas-motorizadas'),[rows[4].name,rows[6].name,rows[7].name]);
 assert.deepEqual(names('jardim-motores-e-bombas'),[rows[8].name,rows[9].name]);
 assert.deepEqual(names('acessorios'),[rows[10].name]);
 assert.deepEqual(names('impacto-pneumatico'),[rows[6].name]);
 assert.deepEqual(names('produtos-branco'),rows.slice(8).map(p=>p.name));
 assert.equal(JSON.stringify(rows),snapshot);
 const unknown={...product('new','produtos-branco'),name:'Novo produto sem tipo'};
 assert.equal(navigationCategory(unknown),'outros-produtos-branco');
 assert(categoryTree(categories,[unknown]).some(root=>root.categoryIds.includes('outros-produtos-branco')));
 assert(getPages(rows,{categories,path:'/departamentos/maquinas-e-equipamentos/'}).length);
 const detail=getPages(rows,{categories,path:'/produto/4/'})[0].content;assert(detail.includes('/departamentos/furadeiras-e-parafusadeiras/'));
});
test('storage, measurement, powered tools and repair parts never leak into manual tools',()=>{
 const cases=[
  ['Caixa de ferramentas 5 gavetas','caixas-de-ferramentas','armazenamento-e-organizacao'],
  ['Organizador Stanley','caixas-de-ferramentas','armazenamento-e-organizacao'],
  ['Trena 5 m','trenas','medicao-e-testes'],
  ['Chave de teste 100 a 500 V','chaves-de-fenda-e-phillips','medicao-e-testes'],
  ['Testador digital de bateria Flach','produtos-flach','medicao-e-testes'],
  ['Catraca pneumática 1/2','soquetes-e-catracas','ferramentas-motorizadas'],
  ['Kit de reparo para bomba Yamaguchi','bombas-de-abastecimento-e-oleo','pecas-e-reparos'],
  ['Bomba manual para óleo','bombas-de-abastecimento-e-oleo','oficina-e-lubrificacao'],
  ['Esquadro magnético 30 kg','esquadros','soldagem'],
  ['Esquadro combinado 12 pol','esquadros','medicao-e-testes'],
  ['Régua de alumínio 3 m','reguas','construcao-e-escadas'],
  ['Régua de inox 30 cm','reguas','medicao-e-testes'],
  ['Carregador de bateria Flach','produtos-flach','eletrica-e-iluminacao'],
  ['Mouse com fio Intelbras','produtos-intelbras','eletrica-e-iluminacao'],
  ['Fita isolante 3M','fitas','eletrica-e-iluminacao'],
  ['Fita zebrada 200 m','fitas','epis-e-sinalizacao'],
  ['Fita crepe 3M','fitas','colas-fitas-e-acabamentos'],
  ['Mangueira para jardim','mangueiras','mangueiras-e-aplicacoes'],
  ['Cinta de elevação 3 t','cintas-prontas','movimentacao-e-amarracao'],
  ['Rolamento 6206 ZZ','pecas-para-ferramentas','pecas-e-reparos'],
  ['Inversora de solda 140 A','maquinas-e-acessorios-de-solda','soldagem'],
  ['POTENCIÈMETRO P/ MAQUINA DE SOLDA B 102','maquinas-e-acessorios-de-solda','pecas-e-reparos'],
  ['Carneira p/ máscara solda','maquinas-e-acessorios-de-solda','epis-e-sinalizacao'],
  ['Alicate universal','alicates','manuais'],
  ['Rebitador manual','alicates','manuais']
 ];
 const rows=cases.map(([name,category],i)=>({...product('use-'+i,category),name})),snapshot=JSON.stringify(rows);
 const tree=categoryTree(categories,rows);
 for(const [i,row] of rows.entries()){
  const roots=tree.filter(root=>listing([row],{category:root.id,categories}).total);
  assert.deepEqual(roots.map(r=>r.id),[cases[i][2]],row.name);
 }
 const idsFor=id=>listing(rows,{category:id,categories}).items.map(p=>p.id);
 assert.deepEqual(idsFor('caixas-de-ferramentas'),['use-0']);
 assert.deepEqual(idsFor('organizadores'),['use-1']);
 assert.deepEqual(idsFor('manuais'),['use-23','use-24']);
 assert(!idsFor('bombas-de-abastecimento-e-oleo').includes('use-6'));
 assert(!idsFor('alicates').includes('use-24'));
 assert(!idsFor('soquetes-e-catracas').includes('use-5'));
 assert.deepEqual(idsFor('produtos-flach'),['use-4','use-12']);
 assert.equal(JSON.stringify(rows),snapshot);
 const detail=getPages(rows,{categories,path:'/produto/use-1/'})[0].content;
 assert(detail.includes('/departamentos/armazenamento-e-organizacao/'));
 assert(detail.includes('Ver mais em Organizadores de peças'));
 assert(!detail.includes('Ver mais em caixas-de-ferramentas'));
 for(const id of ['jardim-motores-e-bombas','cabos-cintas-e-mangueiras'])assert(getPages(rows,{categories,path:'/departamentos/'+id+'/'}).length);
});
