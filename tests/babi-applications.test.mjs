import test from 'node:test';
import assert from 'node:assert/strict';
import {answerBabi} from '../storefront/babi-guide.mjs';

const product=(id,name,extra={})=>({id,sku:id,name,stock:5,active:true,unit:'Unidade',saleUnit:'unit',price:98765,reviewNotes:'PRIVATE',...extra});
const products=[
 product('L2-10920','Silicone acético incolor 50 g Tekbond',{brand:'Tekbond'}),
 product('L2-117733','Adesivo Mamut Glue branco Fortaleza',{brand:'Fortaleza'}),
 product('L2-6330','Cola Cascorez Extra 500 g'),product('L2-4784','Cola Cascorez Extra 1 kg'),
 product('not-silicone','Protetor auricular de silicone'),
 product('w6','Broca de widia 6 mm SDS Plus Bosch',{brand:'Bosch',category:'brocas'}),
 product('w16','Broca de widia 16 mm SDS Max Bosch',{brand:'Bosch',category:'brocas'}),
 product('w65','Broca de widia 6,5 mm Stanley',{brand:'Stanley',category:'brocas'}),
 product('wood','Broca chata para madeira 6 mm',{category:'brocas'}),
 product('metal','Broca aço rápido HSS 6 mm',{category:'brocas'}),
 product('mirror-drill','Broca para vidro 6 mm',{category:'brocas'}),
 product('porcelain','Broca para porcelanato 6 mm',{category:'brocas'}),
 product('saw','Disco para madeira 185 mm 24 dentes',{category:'discos-para-madeira'}),
 product('chain','Disco motosserra para esmerilhadeira',{category:'discos-para-madeira'}),
 product('chain-typo','Disco motoserra para emerilhadeira',{category:'discos-para-madeira'}),
 product('metaldisc','Disco de corte metal 115 mm',{category:'discos-de-corte'}),
 product('diamond','Disco diamantado concreto 115 mm',{category:'discos-diamantados'}),
 product('gypsum','Bucha para gesso Fly nº 2',{category:'buchas-para-parede'}),
 product('anchor','Bucha para parede 8 mm',{category:'buchas-para-parede'}),
 product('sandpaper','Lixa para madeira grão 120',{category:'lixas-e-abrasivos'}),
 product('holesaw','Serra copo bimetálica 35 mm',{category:'serras-copo'}),
 product('ptfe','Fita veda-rosca 18 mm x 10 m',{category:'fitas'}),
 product('electric','Fita isolante 18 mm x 10 m',{category:'fitas'}),
 product('masking','Fita crepe 18 mm x 10 m',{category:'fitas'}),
 product('penetrating','Desengripante multiuso 300 ml',{category:'lubrificantes'}),
 product('hammer','Martelo Tramontina 25 mm',{category:'martelos'})
];
const catalog={products,settings:{showPrices:false}};
const ids=a=>a.products.map(p=>p.id);

test('glass adhesive paraphrases immediately offer actual in-stock choices and distinguish bonding from sealing',()=>{
 for(const q of ['cola para vidro','Queria cola para vidro, qual você me recomendaria?','Qual cola pra vidro?','Me indica um adesivo pro vidro','preciso de cola para vidros','gostaria de uma cola para vidro','cola p/ vidro']){
  const a=answerBabi(q,catalog);assert.deepEqual(ids(a),['L2-10920','L2-117733'],q);assert.match(a.text,/vedar vidro/);assert.match(a.text,/branco/);assert.match(a.text,/Em qual material/);assert(!a.action);assert.equal(a.state.pendingAdd,null);assert.equal(a.state.job.type,'adhesive');
 }
});
test('glass conversations remember purpose and materials without repeating answered questions',()=>{
 let a=answerBabi('cola para vidro',catalog);
 a=answerBabi('vedar vidro e azulejo, só respingos',catalog,a.state);
 assert.deepEqual(ids(a),['L2-10920']);assert.doesNotMatch(a.text,/entre quais|Em qual outra|Vai ficar/);
 let b=answerBabi('cola para vidro',catalog);
 b=answerBabi('colar vidro com vidro em local seco',catalog,b.state);
 assert.deepEqual(ids(b),['L2-117733']);assert.match(b.text,/branca/);assert.doesNotMatch(b.text,/Quais são|Vai ficar/);
 const next=answerBabi('Adicionar item 1',catalog,b.state);assert.equal(next.state.pendingAdd.id,'L2-117733');assert(!next.action);
 assert.equal(answerBabi('Sim, pode adicionar',catalog,next.state).action.id,'L2-117733');
});
test('dry wood, mirrors and transparent finish keep distinct applications',()=>{
 assert.deepEqual(ids(answerBabi('cola para madeira',catalog)),['L2-6330','L2-4784']);
 assert.deepEqual(ids(answerBabi('colar espelho em madeira',catalog)),['L2-117733']);
 const transparent=answerBabi('cola transparente para colar vidro',catalog);assert.equal(transparent.products.length,0);assert.match(transparent.text,/branco não atende/);
 const wood=answerBabi('cola para madeira',catalog);assert.equal(answerBabi('vai pegar chuva',catalog,wood.state).products.length,0);
 assert.deepEqual(ids(answerBabi('silicone serve para colar vidro com vidro?',catalog)),['L2-117733']);
});
test('unsupported and dangerous uses do not get generic adhesives, including short follow-ups',()=>{
 for(const q of ['cola para vidro do aquário','cola para vidro com contato com alimento','colar para-brisa de vidro','cola para vidro trincado','cola para plástico','cola para borracha','colar vidro com PE','colar vidro para fixação estrutural']){
  const a=answerBabi(q,catalog);assert.equal(a.products.length,0,q);assert(!a.action);
 }
 const a=answerBabi('cola para vidro',catalog);
 for(const q of ['é para aquário','fica submerso','vidro quebrado','é uma peça pesada','é plástico'])assert.equal(answerBabi(q,catalog,a.state).products.length,0,q);
});
test('negations, corrections and topic changes do not inherit incompatible choices',()=>{
 const a=answerBabi('cola para vidro',catalog);
 const plastic=answerBabi('não é vidro, é plástico',catalog,a.state);assert.equal(plastic.products.length,0);assert.match(plastic.text,/tipo de material/);
 const negative=answerBabi('não é para aquário, é para vedar vidro e azulejo com respingos',catalog,a.state);assert.deepEqual(ids(negative),['L2-10920']);
 const next=answerBabi('tem martelo?',catalog,a.state);assert.deepEqual(ids(next),['hammer']);assert.equal(next.state.job,null);
 const drill=answerBabi('quero furar concreto',catalog,a.state);assert.equal(drill.state.guide.family,'brocas');assert.equal(drill.state.job,null);
});
test('recommendations filter live stock, removals, brand and exact package size',()=>{
 for(const change of [{stock:0},{stock:null},{active:false},{removedAt:1}]){
  const c={...catalog,products:products.map(p=>p.id==='L2-10920'?{...p,...change}:p)};
  const a=answerBabi('cola para vidro',c);assert.deepEqual(ids(a),['L2-117733']);assert.doesNotMatch(a.text,/temos o silicone/);
 }
 assert.deepEqual(ids(answerBabi('cola Tekbond para vidro 50 g',catalog)),['L2-10920']);
 const none=answerBabi('cola para vidro',{...catalog,products:[]});assert.equal(none.products.length,0);assert.match(none.text,/Não encontrei/);
 const a=answerBabi('cola para vidro',catalog);assert(!JSON.stringify(a).includes('98765'));assert(!JSON.stringify(a).includes('PRIVATE'));assert(a.products.every(p=>p.price===null));
});
test('practical drilling uses material evidence, then keeps diameter and fitting filters',()=>{
 for(const [q,expected] of [['quero furar concreto',['w6','w16','w65']],['broca para madeira',['wood']],['quero furar metal',['metal']],['broca para vidro',['mirror-drill']],['broca para porcelanato',['porcelain']]])assert.deepEqual(ids(answerBabi(q,catalog)),expected,q);
 let a=answerBabi('quero furar concreto',catalog);a=answerBabi('6 mm',catalog,a.state);assert.deepEqual(ids(a),['w6']);
 a=answerBabi('SDS Plus',catalog,a.state);assert.deepEqual(ids(a),['w6']);
 assert.deepEqual(ids(answerBabi('broca para concreto 6,5 mm Stanley',catalog)),['w65']);
 assert.equal(answerBabi('broca para concreto 8 mm',catalog).products.length,0);
 assert.deepEqual(ids(answerBabi('serra copo para metal 35 mm',catalog)),['holesaw']);
 assert.deepEqual(ids(answerBabi('lixa para madeira grão 120',catalog)),['sandpaper']);
 assert.equal(answerBabi('lixa para madeira grão 80',catalog).products.length,0);
 assert.deepEqual(ids(answerBabi('na verdade é madeira',catalog,a.state)),['wood']);
});
test('cutting, wall fixing, sanding, tapes and stuck screws show the correct categories',()=>{
 for(const [q,expected] of [['quero cortar madeira',['saw']],['disco para cortar metal',['metaldisc']],['disco para concreto',['diamond']],['bucha para gesso',['gypsum']],['quero pendurar um quadro em drywall',['gypsum']],['quero lixar madeira',['sandpaper']],['preciso vedar rosca',['ptfe']],['quero isolar fio',['electric']],['fita para pintura',['masking']],['como soltar parafuso enferrujado',['penetrating']]]){
  const a=answerBabi(q,catalog);assert.deepEqual(ids(a),expected,q);assert(!a.action);assert.equal(a.state.pendingAdd,null);
 }
 for(const q of ['cortar madeira com esmerilhadeira','cortar madeira na emerilhadeira']){const a=answerBabi(q,catalog);assert.equal(a.products.length,0);assert.match(a.text,/não vou sugerir/);}
});
