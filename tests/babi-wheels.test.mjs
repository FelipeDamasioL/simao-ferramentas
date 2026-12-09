import test from 'node:test';
import assert from 'node:assert/strict';
import {answerBabi} from '../storefront/babi-guide.mjs';
import {isWheelFastener} from '../storefront/babi-wheels.mjs';

const p=(id,name,extra={})=>({id,sku:id,name,category:'parafusos',brand:'',description:'Confira a referência com a loja.',stock:20,active:true,price:1200,unit:'Unidade',...extra});
const products=[p('gol','Parafuso RO VOLKS 12 X 24 CH17 GOL VOYAGE PRETO'),p('golf','Parafuso RO VOLKS GOLF AUDI 14 X 28 CH17'),p('fox','Parafuso RO VOLKS FOX POLO 14 X 28 CH17'),p('crossfox','Parafuso RO VOLKS CROSS FOX 14 X 27,5'),p('palio','Parafuso RO FIAT 12 X 27 UNO PALIO ORIGINAL'),p('hilux-old','Parafuso RO TOYOTA 12 X 52,5 HILUX DIANT (...2011)'),p('hilux-new','Parafuso RO TOYOTA 12 X 44,5 HILUX/SW4 TRAS 2012...'),p('ranger2','Parafuso RO FORD RANGER 4 X 2 D/T'),p('ranger4','Parafuso RO FORD RANGER 4 X 4 D/T'),p('nut','Porca RO HONDA CIVIC FIT HR-V CH19'),p('honda-stud','Parafuso RO HONDA 12 X 38 CIVIC FIT DIANT TRAS'),p('mesa','Parafuso mesa da quinta roda M16'),p('zero','Parafuso RO VOLKS 12 X 24 GOL',{stock:0}),p('removed','Parafuso RO VOLKS 12 X 24 GOL',{removedAt:1}),p('hidden','Parafuso RO VOLKS 12 X 24 GOL',{active:false}),p('unknown','Parafuso RO VOLKS 12 X 24 GOL',{stock:null}),p('trena','Trena 5 m',{category:'trenas'}),p('onix','Parafuso RO GM 12 X 52 ONIX CRUIZE COBALT DIANT')];
const catalog={products,settings:{showPrices:false}};
const ask=(q,state)=>answerBabi(q,catalog,state);

test('asks vehicle, year and actual wheel before showing wheel fasteners',()=>{
 let a=ask('qual parafuso de roda usar?');assert.equal(a.state.wheel.stage,'vehicle');assert.equal(a.products.length,0);
 a=ask('Volkswagen Gol G5',a.state);assert.equal(a.state.wheel.stage,'year');
 a=ask('2012',a.state);assert.equal(a.state.wheel.stage,'wheel');
 a=ask('Original de ferro, sem espaçador',a.state);
 assert.deepEqual(a.products.map(p=>p.id),['gol']);assert.equal(a.state.wheel.year,2012);assert.match(a.text,/ainda sem encaixe confirmado/);
 assert.match(a.text,/passo da rosca/);assert.match(a.text,/CH/);assert(!a.action);assert.equal(a.state.pendingAdd,null);
 assert.equal(a.products[0].price,null);assert(!JSON.stringify(a).includes('R$'));
});

test('complete question respects model boundaries and positive stock',()=>{
 const a=ask('parafuso de roda Gol 2012, original de ferro, sem espaçador');
 assert.deepEqual(a.products.map(p=>p.id),['gol']);
 const b=ask('parafuso de roda Golf 2012, original de liga leve, sem espaçador');assert.deepEqual(b.products.map(p=>p.id),['golf']);
 const c=ask('parafuso de roda Fox 2012, original de ferro, sem espaçador');assert.deepEqual(c.products.map(p=>p.id),['fox']);
 assert(!isWheelFastener(products.find(p=>p.id==='mesa')));
});

test('modified wheels, spacers, missing data and torque route to a human without a guessed part',()=>{
 for(const q of ['parafuso de roda Gol 2012 com roda adaptada','parafuso de roda Gol 2012 original de ferro com espaçador','qual torque do parafuso de roda Gol 2012?']){
  const a=ask(q);assert.equal(a.products.length,0);assert.equal(a.state.wheel.stage,'handoff');assert(a.links.length);assert(!a.action);
 }
 const a=ask('parafuso de roda Gol 2012');const b=ask('não sei',a.state);assert.equal(b.state.wheel.stage,'handoff');
});

test('yes and no answer the spacer question, never accidentally add a product',()=>{
 const a=ask('parafuso de roda Gol 2012 original de ferro');assert.equal(a.state.wheel.stage,'spacer');
 const b=ask('não',a.state);assert.deepEqual(b.products.map(p=>p.id),['gol']);assert(!b.action);
 const c=ask('sim',a.state);assert.equal(c.state.wheel.stage,'handoff');assert(!c.action);
});

test('year exclusions, axle and drivetrain narrow references without making fit claims',()=>{
 const a=ask('parafuso de roda Hilux 2014 original de ferro sem espaçador');assert.equal(a.state.wheel.stage,'axle');
 const b=ask('traseira',a.state);assert.deepEqual(b.products.map(p=>p.id),['hilux-new']);
 const c=ask('dianteira',a.state);assert.equal(c.products.length,0);
 const d=ask('parafuso de roda Ranger 2010 original de liga leve sem espaçador');assert.equal(d.state.wheel.stage,'drive');
 const e=ask('4x4',d.state);assert.deepEqual(e.products.map(p=>p.id),['ranger4']);
});

test('nuts, studs and distinct vehicle versions are not treated as interchangeable',()=>{
 const a=ask('porca de roda Civic 2010 original de liga leve sem espaçador');assert.deepEqual(a.products.map(p=>p.id),['nut']);
 const b=ask('parafuso de roda Civic 2010 original de liga leve sem espaçador');assert.deepEqual(b.products.map(p=>p.id),['honda-stud']);
 const c=ask('parafuso de roda Onix Plus 2021 original de ferro sem espaçador');assert.equal(c.products.length,0);
 const d=ask('parafuso de roda Fiat Gol 2012');assert.match(d.text,/marca e o modelo/);assert.equal(d.products.length,0);
});

test('vehicle changes discard old fit data and another product leaves wheel guidance',()=>{
 const a=ask('parafuso de roda Gol 2012 original de ferro sem espaçador');
 const b=ask('e pro Palio?',a.state);assert.equal(b.state.wheel.model,'Palio');assert.equal(b.state.wheel.year,undefined);assert.equal(b.products.length,0);
 const c=ask('tem trena 5m?',a.state);assert.equal(c.state.wheel,null);assert.deepEqual(c.products.map(p=>p.id),['trena']);
 const d=ask('falar com um vendedor',a.state);assert.equal(d.state.wheel,null);assert(d.links.length);
 const e=ask('parafuso do cabeçote do Gol',a.state);assert.equal(e.state.wheel,null);assert(!e.products.some(p=>isWheelFastener(p)));
 const f=ask('parafuso de roda Gol 2015',a.state);assert.equal(f.state.wheel.stage,'wheel');
});

test('short explicit year ranges do not become indefinite fitment',()=>{
 const a=answerBabi('parafuso de roda Ranger 2010 original de ferro sem espaçador',{products:[p('r97','Parafuso RO FORD RANGER 4X4 (97/99) D/T')],settings:{showPrices:false}});
 assert.equal(a.products.length,0);assert.equal(a.state.wheel.stage,'handoff');
});

test('a selected wheel reference still requires explicit consent to enter a quote',()=>{
 const a=ask('parafuso de roda Gol 2012 original de ferro sem espaçador');
 const b=ask('Adicionar item 1',a.state);assert.equal(b.state.pendingAdd.id,'gol');assert.match(b.text,/não confirma o encaixe/);assert(!b.action);
 const c=ask('sim',b.state);assert.equal(c.action.id,'gol');assert.equal(c.action.quantity,1);
 const d=ask('serve no meu carro?',{results:['gol']});assert.equal(d.state.wheel.stage,'vehicle');assert(!d.action);
});
