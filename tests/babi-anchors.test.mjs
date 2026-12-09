import test from 'node:test';
import assert from 'node:assert/strict';
import {answerBabi} from '../storefront/babi-guide.mjs';
import {anchorDimensions} from '../storefront/babi-anchors.mjs';
import {conversationState} from '../lib/babi-api.mjs';
const p=(id,name,extra={})=>({id,name,sku:id,brand:'',category:'chumbadores-e-prisioneiros',stock:10,active:true,unit:'Unidade',saleUnit:'unit',price:12345,...extra});
const cba=p('cba','CHUMBADOR C/ PARAFUSO 3/8 X 3.1/2 CBA');
const pba=p('pba','CHUMBADOR PARABOLT 3/8 X 3.3/4 PBA');
const exact=p('metric','Chumbador PBA M10 × 100 mm');
const catalog=products=>({products,settings:{showPrices:false}});
const question='quero um chumbador parabolt de 10mm de espessura e 10cm de comprimento';

test('cm, mixed metric units, M10 and inch fractions retain diameter and length roles',()=>{
 for(const q of [question,'parabolt 10 mm por 10 cm','chumbador 10 x 100 mm','chumbador M10x100','chumbador comprimento 10cm e diâmetro 10mm'])assert.deepEqual(anchorDimensions(q),{diameter:10,length:100},q);
 assert.deepEqual(anchorDimensions(cba.name),{diameter:9.524999999999999,length:88.89999999999999});
 assert.equal(anchorDimensions(pba.name).length,95.25);
 assert.equal(anchorDimensions('parabolt 3/8″ × 3 3/4″').length,95.25);
});
test('an exact available metric anchor outranks nearby inch references without exposing hidden prices',()=>{
 const a=answerBabi(question,catalog([cba,pba,exact]));
 assert.deepEqual(a.products.map(p=>p.id),['metric']);assert.match(a.text,/10 × 100 mm/);
 assert.equal(a.products[0].price,null);assert(!a.action);assert.equal(a.state.pendingAdd,null);
});
test('imperial alternatives remain explicitly approximate and PBA is not silently replaced by CBA',()=>{
 const a=answerBabi(question,catalog([cba,pba]));assert.deepEqual(a.products.map(p=>p.id),['pba']);
 assert.match(a.text,/9,525 × 95,25 mm/);assert.match(a.text,/não equivalentes exatos/);assert.match(a.text,/Não considere 3\/8″ igual a M10/);
 const b=answerBabi(question,catalog([cba]));assert.deepEqual(b.products.map(p=>p.id),['cba']);assert.match(b.text,/tipo CBA, diferente do PBA/);assert.match(b.text,/9,525 × 88,9 mm/);
});
test('unavailable anchors and unrelated stock, SKUs, descriptions or accessories cannot satisfy dimensions',()=>{
 const a=answerBabi(question,catalog([p('zero',exact.name,{stock:0}),p('hidden',exact.name,{active:false}),p('removed',exact.name,{removedAt:1}),p('unknown',exact.name,{stock:null}),p('L2-10','Chumbador PBA 1/2 X 5',{stock:100,description:'10 mm x 100 mm'}),p('hook','Gancho para rede com chumbador 10 x 100 mm'),p('spare','Jaqueta e cone para chumbador 10 x 100 mm')]));
 assert.equal(a.products.length,0);assert.match(a.text,/Não encontrei/);assert(!a.action);
});
test('short dimension replies continue the anchor request and a new product abandons it',()=>{
 const cat=catalog([pba,exact,p('trena','Trena 5 m',{category:'trenas'})]);
 const a=answerBabi('parabolt 10mm',cat);assert.match(a.text,/Qual é o comprimento/);
 const state=conversationState(a.state);assert.equal(state.anchor.diameter,10);
 const b=answerBabi('10cm',cat,state);assert.deepEqual(b.products.map(p=>p.id),['metric']);
 const c=answerBabi('tem trena 5m?',cat,a.state);assert.deepEqual(c.products.map(p=>p.id),['trena']);assert.equal(c.state.anchor,null);
});
test('requested drill-hole diameter is not treated as the thread diameter',()=>{
 const a=answerBabi('parabolt para furo 10mm e comprimento 10cm',catalog([exact]));assert.equal(a.products.length,0);assert.match(a.text,/furo não é necessariamente/);
});
test('a follow-up cannot lose the specified material or claim unspecified units',()=>{
 const cat=catalog([exact]);const a=answerBabi('parabolt inox de 10mm',cat);const b=answerBabi('10cm',cat,a.state);assert.equal(b.products.length,0);
 const unitless=answerBabi('parabolt 10x100',cat);assert.equal(unitless.products.length,0);assert.match(unitless.text,/confirmar as unidades/);
 const invalid=answerBabi('10cm',cat,{anchor:{diameter:'invalid',length:{},kind:'unknown'}});assert(!invalid.action);
});
test('natural-language inch query finds the exact title and details remain available',()=>{
 const cat=catalog([pba,cba]);const a=answerBabi('tem parabolt 3/8 por 3.3/4 polegadas?',cat);assert.deepEqual(a.products.map(p=>p.id),['pba']);assert.match(a.text,/9,525 × 95,25 mm/);
 assert.equal(answerBabi('Detalhes do item 1',cat,a.state).products[0].id,'pba');
});
