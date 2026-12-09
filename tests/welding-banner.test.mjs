import test from 'node:test';
import assert from 'node:assert/strict';
import {setup,product,request} from './helpers/shopping-db.mjs';
import {readCatalog} from '../lib/catalog.mjs';
import {defaultMarketing,marketingApi,validateRule,readMarketing} from '../lib/marketing.mjs';
import {managedBanners} from '../src/managed-banners.mjs';

const welding=defaultMarketing.find(r=>r.id==='default-eletrodo-welding-banner');
async function stockedWelding(env){
 const id=await product(env,{name:'Eletrodo Welding 6013 - 2,5',saleUnit:'kg',stock:2});
 await env.DB.prepare('UPDATE products SET id=?,description=? WHERE id=?').bind(welding.data.productId,'Vendemos no KG e caixa fechada (caixa 5kg).',id).run();
}

test('Welding banner follows stock and respects the master pause after stock returns',async()=>{
 const env=setup();
 assert(!(await readCatalog(env.DB)).banners.some(b=>b.id===welding.id));
 await stockedWelding(env);
 assert.equal((await readCatalog(env.DB)).banners.filter(b=>b.id===welding.id).length,1);
 await env.DB.prepare('UPDATE products SET stock=0 WHERE id=?').bind(welding.data.productId).run();
 assert(!(await readCatalog(env.DB)).banners.some(b=>b.id===welding.id));
 const response=await marketingApi(request('/api/admin/marketing',{id:welding.id,kind:'banner',version:0,data:{...welding.data,active:false}},{master:true}),env);
 assert.equal(response.status,200);
 await env.DB.prepare('UPDATE products SET stock=2 WHERE id=?').bind(welding.data.productId).run();
 assert(!(await readCatalog(env.DB)).banners.some(b=>b.id===welding.id));
});

test('online box price and in-person bulk restriction stay readable in the third slide',async()=>{
 const env=setup();await stockedWelding(env);
 const {products}=await readCatalog(env.DB);
 const banners=defaultMarketing.filter(r=>r.kind==='banner').map(r=>({id:r.id,...r.data}));
 const html=managedBanners(banners,products);
 assert.match(html,/<small>Preço online<\/small><strong>R\$ 75,00<\/strong><span>por caixa de 5 kg<\/span>/);
 assert.match(html,/Bitola <strong>2,5 mm<\/strong>/);
 assert.match(html,/Caixa fechada de 5 kg/);
 assert.match(html,/A granel: somente presencial na loja\./);
 assert(!html.includes('Venda por kg'));
 assert(!html.includes('R$ 15,00'));
 assert(html.includes('href="/produto/'+welding.data.productId+'/"'));
 assert.match(html,/Welding ESAB\./);
 assert.match(html,/hero-eletrodo-welding-mobile\.webp/);
 assert.equal((html.match(/data-banner-to=/g)||[]).length,banners.length);
 assert.match(html,/data-banner-play/);
 assert.equal(validateRule('banner',welding.data).productId,welding.data.productId);
 assert.equal(products.find(p=>p.id===welding.data.productId).saleUnit,'kg');
});

test('Welding details follow catalog edits and are not invented for another linked product',()=>{
 const p={id:welding.data.productId,name:'Eletrodo Welding 6013 - 3,25',saleUnit:'kg',description:'',pricesHidden:true};
 const html=managedBanners([welding.data],[p]);
 assert.match(html,/3,25 mm/);
 assert(!html.includes('Caixa fechada de 5 kg</span>'));
 const otherId=crypto.randomUUID();
 const other=managedBanners([{...welding.data,productId:otherId}],[{...p,id:otherId,description:'caixa 5kg'}]);
 assert(!other.includes('Bitola'));
 assert(!other.includes('Caixa fechada'));
 const edited=managedBanners([{...welding.data,subtitle:'R$ 80,00 / caixa'}],[p]);
 assert.match(edited,/<strong>R\$ 80,00<\/strong>/);
 assert(!edited.includes('75,00'));
});

test('a product promotion priced per kg cannot replace the advertised online box price',()=>{
 const p={id:welding.data.productId,name:'Eletrodo Welding 6013 - 2,5',saleUnit:'kg',description:'caixa 5kg',stock:2,price:1500,pricesHidden:false,promotion:{label:'Oferta por kg',paymentText:'',deliveryText:''}};
 const html=managedBanners([welding.data],[p]);
 assert.match(html,/<strong>R\$ 75,00<\/strong><span>por caixa de 5 kg<\/span>/);
 assert(!html.includes('R$ 15,00'));
});

const boxPromotion=()=>({id:welding.data.productId,name:'Eletrodo Welding 6013 - 2,5 mm — caixa de 5 kg',saleUnit:'unit',unit:'Caixa fechada de 5 kg',description:'Venda da caixa fechada de 5 kg.',stock:1,price:6375,old:7500,pricesHidden:false,promotion:{id:'default-black-friday-2026',label:'Black Friday',endsAt:Date.parse('2026-11-28T00:00:00-03:00')}});

test('confirmed sealed 5 kg box uses its live price, previous price, discount and Brasilia deadline',t=>{
 t.mock.method(Date,'now',()=>Date.parse('2026-11-27T12:00:00-03:00'));
 const html=managedBanners([welding.data],[boxPromotion()]);
 assert.match(html,/<strong>R\$\s63,75<\/strong><span>por caixa de 5 kg<\/span>/);
 assert.match(html,/<del class="managed-welding-previous"[^>]*>R\$\s75,00<\/del>/);
 assert.match(html,/<span class="managed-welding-discount">15% OFF<\/span>/);
 assert.match(html,/Até 27\/11, às 23h59 · Brasília/);
 assert.match(html,/datetime="2026-11-28T02:59:59\.999Z"/);
 assert.match(html,/Caixa fechada de 5 kg/);
 assert.match(html,/A granel: somente presencial na loja\./);
 assert(!html.includes('por kg'));assert(!html.includes('por unidade'));
});

test('box promotion cannot reuse kg pricing or an unconfirmed box size',t=>{
 t.mock.method(Date,'now',()=>Date.parse('2026-11-27T12:00:00-03:00'));
 for(const changes of [{saleUnit:'kg'},{description:'Caixa de 20 kg'},{description:''},{price:null}]){
  const html=managedBanners([welding.data],[{...boxPromotion(),...changes}]);
  assert.match(html,/<strong>R\$ 75,00<\/strong>/);
  assert.doesNotMatch(html,/R\$\s63,75/);assert(!html.includes('15% OFF'));assert(!html.includes('managed-welding-deadline'));
 }
});

test('paused, expired and hidden box promotions revert to the editable advertised price',t=>{
 t.mock.method(Date,'now',()=>Date.parse('2026-11-27T12:00:00-03:00'));
 const base=boxPromotion();
 for(const changes of [{promotion:null},{promotion:{...base.promotion,endsAt:Date.now()}},{pricesHidden:true}]){
  const html=managedBanners([welding.data],[{...base,...changes}]);
  assert.match(html,/<small>Preço online<\/small><strong>R\$ 75,00<\/strong><span>por caixa de 5 kg<\/span>/);
  assert(!html.includes('managed-welding-previous'));assert(!html.includes('managed-welding-discount'));assert(!html.includes('managed-welding-deadline'));
 }
 const custom=managedBanners([{...welding.data,subtitle:'R$ 80,00 / caixa'}],[{...base,promotion:null}]);
 assert.match(custom,/<strong>R\$ 80,00<\/strong>/);assert(!custom.includes('R$ 75,00'));
});

test('legacy offer copy upgrades without resuming a paused banner or overwriting master customization',async()=>{
 const env=setup();await stockedWelding(env);
 const data={...welding.data,title:'Título do master',active:false,position:4,startsAt:Date.now()-1000,endsAt:Date.now()+86400000,subtitle:'R$ 15,00 / kg',note:'Preço por kg. Consulte a disponibilidade com nossa equipe. Imagem ilustrativa.'};
 const response=await marketingApi(request('/api/admin/marketing',{id:welding.id,kind:'banner',version:0,data},{master:true}),env);
 assert.equal(response.status,200);
 let saved=(await readMarketing(env.DB)).find(r=>r.id===welding.id);
 assert.deepEqual(saved.data,{...data,subtitle:welding.data.subtitle,note:welding.data.note});
 assert.equal(saved.version,1);
 await env.DB.prepare('UPDATE marketing_rules SET data_json=? WHERE id=?').bind(JSON.stringify({...data,subtitle:'R$ 80,00 / caixa'}),welding.id).run();
 saved=(await readMarketing(env.DB)).find(r=>r.id===welding.id);
 assert.deepEqual(saved.data,{...data,subtitle:'R$ 80,00 / caixa'});
});
