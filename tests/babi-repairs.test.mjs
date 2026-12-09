import test from 'node:test';
import assert from 'node:assert/strict';
import {answerBabi} from '../storefront/babi-guide.mjs';
import {repairSources} from '../storefront/babi-repairs.mjs';

const p=(id,name,extra={})=>({id,sku:id,name,brand:'',category:'colas-e-selantes',active:true,stock:4,price:4850,unit:'Unidade',saleUnit:'unit',description:'Descrição pública.',...extra});
const products=[p('L2-116850','Espuma expansiva Fortaleza 500 ml / 340 g'),p('L2-4786','Espuma expansiva Orbifoam Orbi 500 ml / 340 g'),p('worker','Espuma expansiva Worker 500 ml'),p('tekbond','Espuma expansiva Tekbond 500 ml',{stock:0}),p('L2-117733','Adesivo Mamut Glue Fortaleza'),p('L2-10920','Silicone acético incolor 50 g Tekbond'),p('t5','Trena 5 m',{category:'trenas'}),p('b6','Broca para concreto 6 mm SDS Plus',{category:'brocas',description:'Broca para concreto com encaixe SDS Plus.'})];
const catalog={products,settings:{showPrices:false}};
function turns(questions,cat=catalog){let answer={state:{}};const replies=[];for(const q of questions){answer=answerBabi(q,cat,answer.state);replies.push(answer);}return replies;}
const frameDetails='Quero preencher o vão entre o batente de madeira e a parede de alvenaria, 3 cm, está seco, sem água';

test('slang repair request asks short questions, remembers each answer and reaches documented foam',()=>{
 const replies=turns(['quero tampar algo na minha parada o que uso?','Vão no batente da porta','Madeira e alvenaria','3 cm','não está vazando, não é estrutural, sem água']);
 for(const reply of replies.slice(0,-1)){assert.equal(reply.products.length,0);assert(reply.text.length<180);assert(!reply.action);}
 assert.match(replies[0].text,/Onde fica/);assert.match(replies[1].text,/material/);assert.match(replies[2].text,/largura/);assert.match(replies[3].text,/água|vazamento/);
 const last=replies.at(-1);assert.deepEqual(last.products.map(p=>p.sku),['L2-116850','L2-4786']);assert.match(last.text,/espuma expansiva/);assert.equal(last.source,repairSources.fortaleza);assert.equal(last.state.repair,null);assert(!last.action);assert.equal(last.state.pendingAdd,null);
});

test('all relevant information in one message does not cause repeated questions',()=>{
 const a=answerBabi(frameDetails,catalog);assert.equal(a.products.length,2);assert.match(a.text,/espuma expansiva/);assert(!a.action);
});

test('air conditioner gap is distinguished from a hole in the device and uses the documented wall-filling SKU',()=>{
 const a=turns(['Preciso tampar o buraco do ar condicionado','sim','parede de alvenaria','2 cm','não']);
 assert.match(a[0].text,/ao redor dos tubos/);assert.match(a[1].text,/material/);assert.deepEqual(a.at(-1).products.map(p=>p.sku),['L2-116850']);
 const wrong=turns(['Quero tampar o buraco do ar condicionado','É no próprio aparelho']).at(-1);assert.equal(wrong.products.length,0);assert.match(wrong.text,/próprio aparelho/);
});

test('wind language reaches the location question and moving window parts are not filled with foam',()=>{
 const a=turns(['tá entrando vento nesse negócio','na janela','Na parte que abre']);assert.match(a[0].text,/Onde fica/);assert.match(a[1].text,/batente|parte.*abre/);assert.equal(a[2].products.length,0);assert.match(a[2].text,/movimento/);
});

test('active water, gas, pressure and structural use never produce a foam offer',()=>{
 for(const detail of ['está vazando água','é um tubo de gás','é para água com pressão','precisa sustentar peso','é uma vedação corta-fogo']){
  const a=answerBabi(frameDetails+', mas '+detail,catalog);assert.equal(a.products.length,0,detail);assert(!a.action);assert.equal(a.state.pendingAdd,null);
 }
 const tube=answerBabi('Quero tampar o próprio tubo que está vazando',catalog);assert.equal(tube.products.length,0);assert.match(tube.text,/vazamento|cano/);
});

test('negative mentions do not masquerade as hazards, but an affirmative hazard in another clause does',()=>{
 for(const statement of ['não está vazando, sem água','não é estrutural, está seco','não vou usar em gás, está seco','não tem água nem pressão']){
  const a=answerBabi('Preencher vão no batente de madeira e alvenaria, 3 cm, '+statement,catalog);assert.equal(a.products.length,2,statement);
 }
 const contrast=answerBabi('Preencher vão no batente de madeira e alvenaria, 3 cm, não é água, é gás',catalog);assert.equal(contrast.products.length,0);assert.match(contrast.text,/gás/);
});

test('a denied or unknown second material cannot inherit a compatible material from an earlier answer',()=>{
 const replies=turns(['Quero tampar um vão no batente','Madeira e alvenaria','3 cm','não é madeira, é plástico, sem água']);
 assert.equal(replies.at(-1).products.length,0);assert.match(replies.at(-1).text,/todos os materiais|aderência/);
 assert.equal(answerBabi('Preencher vão no batente de madeira com plástico, 3 cm, sem água',catalog).products.length,0);
 const known=answerBabi('Preencher vão no batente de alumínio com gesso, 3 cm, sem água',catalog);
 assert.deepEqual(known.products.map(p=>p.sku),['L2-4786']);assert.equal(known.source,repairSources.orbi);
});

test('meters and very large openings require a dimension clarification instead of a guessed yield',()=>{
 const a=answerBabi('Preencher um vão no batente de madeira e alvenaria, 3 metros, sem água',catalog);
 assert.equal(a.products.length,0);assert.match(a.text,/largura.*comprimento/);
 const b=answerBabi('É a largura',catalog,a.state);assert.equal(b.products.length,0);assert.match(b.text,/equipe precisa conferir/);
 const c=answerBabi('É o comprimento',catalog,a.state);assert.equal(c.products.length,0);assert.match(c.text,/largura aproximada/);
 const d=answerBabi('a largura é 2 cm',catalog,c.state);assert.equal(d.products.length,2);
});

test('answering no to water means dry, while cancelling exits the repair conversation',()=>{
 const a=turns(['Tampar o vão no batente de madeira e alvenaria, 2 cm']);assert.equal(a[0].state.repair.stage,'water');
 const dry=answerBabi('não',catalog,a[0].state);assert.equal(dry.products.length,2);
 const cancel=answerBabi('cancela',catalog,a[0].state);assert.equal(cancel.state.repair,null);assert.equal(cancel.products.length,0);
});

test('unmeasured gap does not loop forever or invent a can quantity or yield',()=>{
 const a=turns(['Quero tampar um vão no batente de madeira e alvenaria','Não sei medir','está seco, sem água']).at(-1);assert.equal(a.products.length,2);assert.match(a.text,/não calculei o rendimento/);assert(!a.action);
});

test('screw holes, unknown materials and roof repair do not become universal foam recommendations',()=>{
 for(const q of ['Quero tampar um furo de parafuso na parede de alvenaria, seco, 3 mm','Quero tampar uma abertura no telhado','Quero preencher o vão no batente de polietileno, 3 cm, sem água']){
  const a=answerBabi(q,catalog);assert.equal(a.products.length,0,q);assert(!a.action,q);
 }
});

test('recommendations use current positive stock and only exact references with checked applications',()=>{
 const noFort={...catalog,products:products.map(p=>p.sku==='L2-116850'?{...p,stock:0}:p)};
 assert.deepEqual(answerBabi(frameDetails,noFort).products.map(p=>p.sku),['L2-4786']);
 const neither={...catalog,products:products.map(p=>/^L2-(116850|4786)$/.test(p.sku)?{...p,stock:0}:p)};
 assert.equal(answerBabi(frameDetails,neither).products.length,0);assert.match(answerBabi(frameDetails,neither).text,/estoque confirmado/);
});

test('a foam offer still requires selection and exact consent, and consent rechecks stock',()=>{
 const a=answerBabi(frameDetails,catalog);assert(!answerBabi('sim',catalog,a.state).action);
 const select=answerBabi('Adicionar item 1',catalog,a.state);assert.equal(select.state.pendingAdd.id,'L2-116850');assert(!select.action);
 const confirm=answerBabi('Sim, pode adicionar',catalog,select.state);assert.deepEqual(confirm.action,{type:'add',id:'L2-116850',quantity:1});
 const changed={...catalog,products:products.map(p=>p.sku==='L2-116850'?{...p,stock:0}:p)};assert(!answerBabi('sim',changed,select.state).action);
});

test('new product searches leave repair slots, while vague bonding and drilling hand off to their guides',()=>{
 const a=answerBabi('quero tampar uma parada',catalog);
 const search=answerBabi('tem trena 5 m?',catalog,a.state);assert.deepEqual(search.products.map(p=>p.id),['t5']);assert.equal(search.state.repair,null);
 const bond=turns(['quero colar um negócio','madeira em madeira']).at(-1);assert.deepEqual(bond.products.map(p=>p.sku),['L2-117733']);
 const drill=turns(['quero furar uma coisa','concreto','6 mm','SDS Plus']).at(-1);assert.equal(drill.state.guide.family,'brocas');assert(drill.products.some(p=>p.id==='b6'));
 const seal=turns(['quero vedar um negócio','é o box, entre vidro e azulejo, só respingos']).at(-1);assert.deepEqual(seal.products.map(p=>p.sku),['L2-10920']);assert(!seal.products.some(p=>/espuma/.test(p.name)));
});
