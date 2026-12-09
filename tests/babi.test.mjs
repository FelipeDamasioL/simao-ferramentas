import test from 'node:test';
import assert from 'node:assert/strict';
import {answerBabi,findBabiProducts,publicBabiProduct,compareBabiProducts} from '../storefront/babi-guide.mjs';
import {addQuoteItem,reconcileQuoteCart,quoteMessage} from '../storefront/quote-cart.mjs';
import {getPages} from '../src/pages.mjs';
const p=(id,name,extra={})=>({id,sku:id,name,brand:'',active:true,stock:20,price:1500,unit:'Unidade',saleUnit:'unit',description:'Informação conferida.',reviewNotes:'SEGREDO ADMIN',...extra});
const products=[p('ph0','Chave Phillips PH0 Gedore'),p('ph2','CH FENDA CRUZADA PH2 Tramontina'),p('flat','Chave Fenda Tramontina'),p('L2-211462','Adesivo PVC 17g Tigre',{brand:'Tigre'}),p('L2-12099','Adesivo PVC 175 g Tigre',{brand:'Tigre',stock:2}),p('siloc','Adesivo PVC 175 g Siloc'),p('L2-10920','Silicone acético incolor 50 g Tekbond'),p('L2-117733','Adesivo Mamut Glue branco Fortaleza'),p('zero','Botina Fox 40',{stock:0}),p('removed','Botina Fox 41',{removedAt:1}),p('inactive','Botina Fox 42',{active:false}),p('unknown','Botina Fox 43',{stock:null})];
const catalog={products,settings:{showPrices:false}};
test('natural catalogue search handles spelling, abbreviations and gram spacing',()=>{
 assert.deepEqual(findBabiProducts(products,'vcs tem chave filips?').map(p=>p.id).sort(),['ph0','ph2']);
 assert.deepEqual(findBabiProducts(products,'cola PVC Tigre 17 g').map(p=>p.id),['L2-211462']);
 assert.deepEqual(findBabiProducts(products,'chave fenda').map(p=>p.id),['flat']);
 assert.equal(findBabiProducts(products,'botina fox').length,0);
 assert.equal(findBabiProducts(products,'chave Phillips PH0').length,1);
});
test('category mentions do not confuse Phillips and flat head tools',()=>{
 const rows=products.map(p=>({...p,categoryLabel:'Chaves de fenda e Phillips'}));
 assert.deepEqual(findBabiProducts(rows,'chave fenda').map(p=>p.id),['flat']);
 assert.deepEqual(findBabiProducts(rows,'chave Phillips').map(p=>p.id).sort(),['ph0','ph2']);
});
test('follow-up price, stock and brand keep the selected product context',()=>{
 const a=answerBabi('chave Phillips PH0',catalog);
 for(const q of ['qual o preço?','quantas tem?','e da Gedore'])assert.deepEqual(answerBabi(q,catalog,a.state).products.map(p=>p.id),['ph0']);
 const b=answerBabi('adicionar cola PVC Tigre 17 g',catalog,a.state);assert.equal(b.state.pendingAdd.id,'L2-211462');
 assert(!b.action);
});
test('store policies are referred to the team and do not invent hours or payment terms',()=>{
 for(const q of ['tem garantia?','aceita Pix?','tem entrega?','posso trocar?','qual horário?']){const a=answerBabi(q,catalog);assert.match(a.text,/confirmadas pela equipe/);assert.equal(a.products.length,0);assert(!a.action);}
});
test('ambiguous bathroom question asks the purpose before recommending glue',()=>{
 const a=answerBabi('qual cola usar pra chumbar o banheiro?',catalog);
 assert.match(a.text,/fixar o vaso/);assert.equal(a.products.length,0);assert.equal(a.state.job.type,'bathroom');
 const b=answerBabi('vedar o box',catalog,a.state);assert.match(b.text,/quais materiais/);
 const c=answerBabi('vidro e azulejo, só respingos',catalog,b.state);assert.deepEqual(c.products.map(p=>p.sku),['L2-10920']);assert.match(c.text,/não serve para fixação estrutural/);
});
test('PVC guidance clarifies joint and rejects CPVC, hot water and ring',()=>{
 const a=answerBabi('qual cola usar para unir tubos PVC?',catalog);assert.equal(a.products.length,0);
 const b=answerBabi('PVC rígido soldável, água fria',catalog,a.state);assert.equal(b.products.length,2);
 for(const q of ['CPVC para água quente','tem anel de borracha','é de rosca'])assert.equal(answerBabi(q,catalog,a.state).products.length,0);
});
test('silicone is not suggested for mirror, porous material or immersion',()=>{
 const a=answerBabi('vedar o box',catalog);
 for(const material of ['espelho','mármore','concreto','aquário, imersão'])assert.equal(answerBabi(material,catalog,a.state).products.length,0);
});
test('toilet fixing never offers glue as substitute',()=>{const a=answerBabi('quero fixar um vaso solto',catalog);assert.match(a.text,/não substituem/);assert(!a.products.some(p=>p.sku==='L2-117733'));});
test('comparison names exact items and hides private prices and review notes',()=>{
 const a=answerBabi('compare cola PVC Tigre 17 g e 175 g',catalog);assert(a.comparison);assert.deepEqual(a.products.map(p=>p.sku),['L2-211462','L2-12099']);
 assert(!JSON.stringify(a).includes('SEGREDO'));assert(!JSON.stringify(a).includes('15,00'));assert.equal(a.products[0].price,null);
 assert.equal(compareBabiProducts(products.slice(0,2),true).rows.at(-1).values[0],'R$ 15,00');
 assert(!Object.hasOwn(publicBabiProduct(products[0]),'reviewNotes'));
});
test('selecting a product asks consent; exact yes adds once; no cancels',()=>{
 const a=answerBabi('chave Phillips PH0',catalog);
 const b=answerBabi('Adicionar item 1',catalog,a.state);assert(!b.action);assert.equal(b.state.pendingAdd.id,'ph0');
 const c=answerBabi('Sim, pode adicionar',catalog,b.state);assert.deepEqual(c.action,{type:'add',id:'ph0',quantity:1});assert.equal(c.state.pendingAdd,null);
 assert(!answerBabi('sim',catalog,c.state).action);assert(!answerBabi('não',catalog,b.state).action);
 assert(!answerBabi('sim, mas quero outra chave',catalog,b.state).action);
});
test('quantity changes require a new confirmation and stock change prevents add',()=>{
 let a=answerBabi('chave Phillips PH0',catalog);a=answerBabi('adicionar 2 unidades',catalog,a.state);assert.equal(a.state.pendingAdd.quantity,2);assert(!a.action);
 a=answerBabi('3 unidades',catalog,a.state);assert.equal(a.state.pendingAdd.quantity,3);assert(!a.action);
 const empty={...catalog,products:products.map(p=>p.id==='ph0'?{...p,stock:0}:p)};assert(!answerBabi('sim',empty,a.state).action);
 assert(!answerBabi('adicionar 50 unidades',catalog,a.state).state.pendingAdd);
});
test('a new topic clears a pending cart confirmation',()=>{
 let a=answerBabi('chave Phillips PH0',catalog);a=answerBabi('Adicionar item 1',catalog,a.state);a=answerBabi('cola PVC',catalog,a.state);assert.equal(a.state.pendingAdd,null);assert(!answerBabi('sim',catalog,a.state).action);
});
test('existing measurement assistance and follow-up conversions are preserved',()=>{
 const a=answerBabi('3/8 em mm',catalog);assert.match(a.text,/9[,.]525/);
 const b=answerBabi('1/2',catalog,a.state);assert.match(b.text,/12[,.]7/);
});
test('quotation cart accepts hidden prices, validates combined quantity and fractional kg',()=>{
 const item={...products[0],price:null,pricesHidden:true,stock:2};assert.deepEqual(addQuoteItem({},item,1),{ph0:1});assert.deepEqual(addQuoteItem({ph0:1},item,1),{ph0:2});assert.throws(()=>addQuoteItem({ph0:2},item,1));
 assert.throws(()=>addQuoteItem({},item,.5));assert.throws(()=>addQuoteItem({},null,1));
 assert.deepEqual(addQuoteItem({},p('kg','Pregos',{saleUnit:'kg',stock:1}),.25),{kg:.25});
});
test('stale cart entries are removed or clamped and quotation includes exact SKU',()=>{
 assert.deepEqual(reconcileQuoteCart({ph0:25,zero:1,removed:1,inactive:1,unknown:1,missing:2},products),{ph0:20});
 const text=quoteMessage({ph0:2},products);assert.match(text,/2 un./);assert.match(text,/Código: ph0/);assert(!text.includes('R$'));assert(!text.includes('SEGREDO'));
 const page=getPages(products,{path:'/carrinho/',showPrices:false})[0];assert.equal(page.type,'cart');assert(page.content.includes('cart-items'));
});
