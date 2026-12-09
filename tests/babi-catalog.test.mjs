import test from 'node:test';
import assert from 'node:assert/strict';
import {answerBabi,findBabiProducts,compareBabiProducts} from '../storefront/babi-guide.mjs';

const p=(id,name,extra={})=>({id,sku:id,name,brand:'',category:'manuais',active:true,stock:20,price:98765,unit:'Unidade',saleUnit:'unit',description:'Especificação pública conferida.',reviewNotes:'ANOTACAO PRIVADA',...extra});
const products=[
 p('b6','Broca 6 mm Irwin',{category:'brocas',brand:'Irwin'}),
 p('b16','Broca 16 mm Irwin',{category:'brocas',brand:'Irwin'}),
 p('b65','Broca 6,5 mm Irwin',{category:'brocas',brand:'Irwin'}),
 p('b165','Broca 16,5 mm Irwin',{category:'brocas',brand:'Irwin'}),
 p('concrete','Broca para concreto 6 mm SDS Plus',{category:'brocas',description:'Broca para concreto. Encaixe SDS Plus.'}),
 p('widia','Broca de Widia 8 mm Irwin',{category:'brocas',brand:'Irwin'}),
 p('t5','Trena 5 m Lufkin',{category:'trenas',brand:'Lufkin'}),
 p('t10','Trena 10 m Lufkin',{category:'trenas',brand:'Lufkin'}),
 p('t75','Trena 7,5 m Starrett',{category:'trenas',brand:'Starrett'}),
 p('t750','Trena 75 m Starrett',{category:'trenas',brand:'Starrett'}),
 p('sku5','Trena 8 m Starrett KTS1-8ME-S',{sku:'L2-5',category:'trenas',brand:'Starrett'}),
 p('boot40','Botina sem bico nº 40 Cartom',{category:'botinas',brand:'Cartom',unit:'Par'}),
 p('boot33','Botina sem bico nº 33 Cartom',{sku:'L2-40',category:'botinas',brand:'Cartom'}),
 p('ph','Chave Phillips PH2 Gedore',{brand:'Gedore'}),
 p('flat','Chave de fenda Gedore',{brand:'Gedore'}),
 p('epe4','Filtro de linha Intelbras EPE 1004, 4 tomadas',{category:'produtos-intelbras',brand:'Intelbras',description:'Quatro tomadas. Confira os limites elétricos na etiqueta.'}),
 p('epe8','Filtro de linha Intelbras EPE 1008+, 8 tomadas',{category:'produtos-intelbras',brand:'Intelbras'}),
 p('phone','Telefone Intelbras TS 2510',{category:'produtos-intelbras',brand:'Intelbras',stock:0}),
 p('raven','Extrator e instalador da bucha Raven 143335',{category:'chaves-especiais-e-automotivas',brand:'Raven',description:'Aplicação cadastrada: braço oscilante dianteiro Uno. Confira a referência e versão.'}),
 p('disc','Disco para madeira 185 mm',{category:'discos-para-madeira',description:'Aplicação cadastrada: corte de madeira. Confira a máquina, furo e rotação.'}),
 p('holesaw','Serra copo bimetálica 35 mm',{category:'serras-copo'}),
 p('patch','Remendo para câmara nº 2',{category:'borracharia'}),
 p('glove','Luva de proteção tamanho M',{category:'luvas-de-protecao'}),
 p('anchor','Bucha para parede 8 mm',{category:'buchas-para-parede'}),
 p('hose','Mangueira de ar 1/2 pol',{category:'mangueiras',saleUnit:'m',unit:'Metro',stock:4.5}),
 p('cable','Cabo de aço 3 mm',{category:'cabos-de-aco',saleUnit:'m',unit:'Metro'}),
 p('meter','Alicate amperímetro ET-3200A Minipa',{category:'multimetros-e-amperimetros',brand:'Minipa',description:'Confirme funções, faixa e categoria de medição no manual.'}),
 p('drill','Furadeira 220 V Bosch',{category:'eletricas',brand:'Bosch',description:'Modelo com fio, tensão de 220 V.'}),
 p('deleted','Trena 5 m removida',{removedAt:1}),
 p('inactive','Trena 5 m inativa',{active:false}),
 p('unknown','Trena 5 m saldo não confirmado',{stock:null}),
 p('zero','Trena 5 m zerada',{stock:0})
];
const catalog={products,settings:{showPrices:false}};

test('exact measures do not match suffixes, decimals, SKU numbers or unknown stock',()=>{
 assert.deepEqual(findBabiProducts(products,'broca 6 mm').map(p=>p.id).sort(),['b6','concrete']);
 assert.deepEqual(findBabiProducts(products,'broca 6.5 mm').map(p=>p.id),['b65']);
 assert.deepEqual(findBabiProducts(products,'broca 6,5mm').map(p=>p.id),['b65']);
 assert.deepEqual(findBabiProducts(products,'trena 5m').map(p=>p.id),['t5']);
 assert.deepEqual(findBabiProducts(products,'botina 40').map(p=>p.id),['boot40']);
 assert.deepEqual(findBabiProducts(products,'botina40').map(p=>p.id),['boot40']);
 assert.deepEqual(findBabiProducts(products,'L2-40').map(p=>p.id),['boot33']);
});

test('model references tolerate spaces or hyphens without matching another model',()=>{
 for(const q of ['EPE1004','EPE 1004','Intelbras EPE1004'])assert.deepEqual(findBabiProducts(products,q).map(p=>p.id),['epe4'],q);
 for(const q of ['ET3200A','ET-3200A','ET 3200A'])assert.deepEqual(findBabiProducts(products,q).map(p=>p.id),['meter'],q);
 assert.equal(findBabiProducts(products,'ET3200B').length,0);
 assert.deepEqual(findBabiProducts(products,'Raven 143335').map(p=>p.id),['raven']);
});

test('vídea spelling finds the named product, while parede does not imply a material',()=>{
 assert.deepEqual(findBabiProducts(products,'broca de vídea 8mm').map(p=>p.id),['widia']);
 const answer=answerBabi('qual broca para furar parede?',catalog);assert.match(answer.text,/De qual material é a parede/);assert.equal(answer.products.length,0);assert.equal(answer.state.guide.family,'brocas');
});

test('product wording does not trigger store contact, return policy, bot help or cart',()=>{
 const phone=answerBabi('tem telefone Intelbras?',catalog);assert.equal(phone.products.length,0);assert.doesNotMatch(phone.text,/3415|Loja 1/);
 const raven=answerBabi('ferramenta para trocar bucha do Uno',catalog);assert.doesNotMatch(raven.text,/horários|trocas e garantia/);assert.match(raven.text,/veículo|compatibilidade/);
 const use=answerBabi('qual bucha colocar na parede?',catalog);assert(!use.action);assert.equal(use.state.pendingAdd,null);assert.match(use.text,/base|peso/);assert.doesNotMatch(use.text,/Qual produto você quer colocar no carrinho/);
 const drill=answerBabi('como funciona uma furadeira?',catalog);assert.doesNotMatch(drill.text,/Posso buscar produtos/);assert(drill.products.some(p=>p.id==='drill'));assert.match(drill.text,/220 V/);
 assert.match(answerBabi('posso trocar?',catalog).text,/confirmadas pela equipe/);
 assert.match(answerBabi('qual telefone da loja?',catalog).text,/3415/);
});

test('new topics leave measurement and application contexts while short answers stay in them',()=>{
 const a=answerBabi('3/8 em mm',catalog);
 assert.match(answerBabi('1/2',catalog,a.state).text,/12[,.]7/);
 const b=answerBabi('tem trena?',catalog,a.state);assert(b.products.some(p=>p.category==='trenas'));assert.equal(b.state.measurement,null);
 const c=answerBabi('qual broca para furar concreto?',catalog);
 assert.equal(c.state.guide.family,'brocas');
 const d=answerBabi('6 mm',catalog,c.state);assert.match(d.text,/encaixe/);assert.equal(d.state.guide.family,'brocas');
 const e=answerBabi('tem botina 40?',catalog,d.state);assert.deepEqual(e.products.map(p=>p.id),['boot40']);assert.equal(e.state.guide,null);
});

test('brand and dimension refinements remain in the previous family, including a missing variant',()=>{
 const a=answerBabi('trena',catalog);
 const b=answerBabi('e a de 5 m?',catalog,a.state);assert.deepEqual(b.products.map(p=>p.id),['t5']);
 const changedSize=answerBabi('e a de 10 m?',catalog,b.state);assert.deepEqual(changedSize.products.map(p=>p.id),['t10']);
 const c=answerBabi('e da Lufkin',catalog,a.state);assert.deepEqual(c.products.map(p=>p.id).sort(),['t10','t5']);
 const d=answerBabi('e a de 3 m?',catalog,a.state);assert.match(d.text,/Não encontrei essa variação/);assert(d.products.every(p=>p.category==='trenas'));assert.equal(d.state.query,a.state.query);
});

test('pagination returns subsequent live results and ordinal details follow the displayed page',()=>{
 const a=answerBabi('trena',catalog);assert.equal(a.products.length,4);assert(a.suggestions.includes('Mostrar mais'));
 const b=answerBabi('Mostrar mais',catalog,a.state);assert.equal(b.products.length,1);assert(!b.products.some(p=>a.products.some(x=>x.id===p.id)));
 const details=answerBabi('Detalhes do item 1',catalog,b.state);assert.equal(details.products[0].id,b.products[0].id);assert.match(details.text,/Especificação pública/);
 const end=answerBabi('Mostrar mais',catalog,b.state);assert.match(end.text,/todas as opções/);
});

test('explicit new comparisons never fall back to products from a different question',()=>{
 const a=answerBabi('chave',catalog);
 const b=answerBabi('compare trenas Starrett e Lufkin',catalog,a.state);assert(!b.comparison);assert(b.products.length);assert(b.products.every(p=>p.category==='trenas'));
 const c=answerBabi('compare os dois primeiros',catalog,b.state);assert(c.comparison);assert(c.products.every(p=>p.category==='trenas'));
 const d=answerBabi('compare trena 5 m Lufkin e 10 m Lufkin',catalog,a.state);assert(d.comparison);assert.deepEqual(d.products.map(p=>p.id),['t5','t10']);
});

test('all families ask for missing fit information without promising compatibility or adding',()=>{
 for(const [q,family,required] of [
  ['qual broca usar para concreto?','brocas',/diâmetro|encaixe/],
  ['qual serra copo usar para cortar metal?','serras-copo',/diâmetro|encaixe/],
  ['qual remendo usar no pneu?','borracharia',/dano|câmara/],
  ['qual disco usar para madeira?','discos',/máquina|rotação/],
  ['qual ferramenta Raven usar no Uno?','raven',/ano|motor|compatibilidade/],
  ['qual filtro de linha Intelbras usar?','intelbras',/tomadas|corrente/],
  ['qual botina usar no trabalho?','calcados',/tamanho|atividade/],
  ['qual luva usar para eletricidade?','epis',/risco|classe|CA/],
  ['qual mangueira usar no compressor?','mangueiras',/pressão|diâmetro/],
  ['qual cabo de aço usar?','cabos',/capacidade|aplicação/],
  ['qual bucha usar na parede?','fixadores',/base|peso/],
  ['qual multímetro usar para corrente?','medidores',/AC|DC|faixa/],
  ['qual furadeira usar para metal?','eletricas',/tensão|bateria/],
  ['qual martelo usar?','manuais',/serviço|medida/]
 ]){const a=answerBabi(q,catalog);assert.equal(a.state.guide?.family,family,q);assert.match(a.text,required,q);assert(!a.action,q);assert.equal(a.state.pendingAdd,null,q);assert(a.products.every(p=>p.stock>0),q);}
});

test('a newly added product can be found and explained from public data without a code change',()=>{
 const newProduct=p('new','Medidor digital modelo X900',{brand:'Nova Marca',description:'Mede a variável declarada na ficha. Uso previsto: bancada.'});
 const fresh={...catalog,products:[...products,newProduct]};
 const a=answerBabi('X900',fresh);assert.deepEqual(a.products.map(p=>p.id),['new']);
 const details=answerBabi('para que serve o item 1?',fresh,a.state);assert.match(details.text,/Uso previsto: bancada/);
 assert(!JSON.stringify(details).includes('ANOTACAO PRIVADA'));assert(!JSON.stringify(details).includes('98765'));assert.equal(details.products[0].price,null);
});

test('recommendation questions ask the application, and follow-up fit quotes only registered facts',()=>{
 const a=answerBabi('qual a melhor broca para concreto?',catalog);assert.equal(a.state.guide.family,'brocas');assert.match(a.text,/diâmetro|encaixe/);assert(!a.comparison);
 const b=answerBabi('Raven 143335',catalog);
 const c=answerBabi('serve no Uno?',catalog,b.state);assert.match(c.text,/braço oscilante dianteiro Uno/);assert.match(c.text,/ano|motor/);assert.doesNotMatch(c.text,/serve sim|compatível com todos/i);assert(!c.action);
});

test('comparisons include dimensions and public descriptions while respecting per-product price privacy',()=>{
 const compared=compareBabiProducts([products.find(p=>p.id==='epe4'),products.find(p=>p.id==='drill')]);
 assert(compared.rows.find(r=>r.label==='Medidas e tensão no nome').values.includes('220 v'));
 assert(compared.rows.find(r=>r.label==='Descrição cadastrada').values.some(v=>v.includes('Quatro tomadas')));
 assert(compared.rows.at(-1).values.every(v=>v==='Sob consulta'));
 const privatePrice={...products[0],pricesHidden:true};
 const a=answerBabi('detalhes do item 1',{products:[privatePrice],settings:{showPrices:true}},{results:[privatePrice.id]});
 assert.match(a.text,/Preço sob consulta/);assert(!a.text.includes('987,65'));
});

test('details or a new search cancel stale add consent, and final consent rechecks stock',()=>{
 let a=answerBabi('Raven 143335',catalog);a=answerBabi('Adicionar item 1',catalog,a.state);assert.equal(a.state.pendingAdd.id,'raven');
 const detail=answerBabi('Detalhes do item 1',catalog,a.state);assert.equal(detail.state.pendingAdd,null);assert(!answerBabi('sim',catalog,detail.state).action);
 const changed={...catalog,products:products.map(p=>p.id==='raven'?{...p,stock:0}:p)};
 assert(!answerBabi('sim',changed,a.state).action);
 assert(!answerBabi('sim, mas outro produto',catalog,a.state).action);
});
