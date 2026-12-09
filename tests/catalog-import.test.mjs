import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {validateProduct} from '../lib/product-validation.mjs';
import {toProduct} from '../lib/catalog.mjs';
import {productCard} from '../storefront/ui.mjs';
import {productDetail} from '../storefront/product-detail.mjs';
import {listing,pagination} from '../storefront/catalog-listing.mjs';
import {getPages} from '../src/pages.mjs';
const input={sku:'PAR-TEST',name:'Parafuso sextavado 10 x 30',category:'parafusos',brand:'',unit:'Unidade',description:'Referência de teste',priceCents:null,comparePriceCents:0,stock:null,active:true,imageUrl:'/assets/product-placeholder.svg',imageIllustrative:true};
const row={id:'test',sku:input.sku,name:input.name,category:'parafusos',description:input.description,unit:'Unidade',price_cents:null,compare_price_cents:0,stock:null,active:1,image_url:input.imageUrl,image_illustrative:1};
test('unknown prices and inventory stay distinct from zero and cannot create offers or purchases',()=>{
 assert.equal(validateProduct(input).priceCents,null);assert.equal(validateProduct(input).stock,null);
 assert.throws(()=>validateProduct({...input,comparePriceCents:100}));assert.throws(()=>validateProduct({...input,priceCents:0}));
 const product=toProduct(row);assert.equal(product.inStock,false);assert.equal(product.badge,'');
 for(const markup of [productCard(product),productDetail(product)]){assert(markup.includes('Preço sob consulta'));assert(markup.includes('Imagem ilustrativa'));assert(!markup.includes('R$'));assert(!markup.includes('data-add='));assert(!markup.includes('Sem estoque'));}
 const priced=toProduct({...row,price_cents:6200});assert(productCard(priced).includes('Falar com a loja'));assert.equal(priced.price,6200);
 assert(!productCard(toProduct({...row,price_cents:6200,stock:0})).includes('data-add='));
});
test('new schema preserves every existing product column while adding the image flag',()=>{
 const db=new DatabaseSync(':memory:'),dir=new URL('../drizzle/',import.meta.url),files=fs.readdirSync(dir).filter(f=>f.endsWith('.sql')).sort();
 for(const file of files.filter(f=>f<'0004'))db.exec(fs.readFileSync(new URL(file,dir),'utf8'));
 db.prepare('INSERT INTO products (id,sku,name,category,brand,unit,description,price_cents,compare_price_cents,stock,active,image_url,version,last_change_id,created_at,updated_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)').run('preserve','KEEP','Existing product','parafusos','Existing brand','Unidade','Keep description',6200,6500,18,1,'/assets/product-placeholder.svg',4,'audit-key',10,20);
 const before={...db.prepare('SELECT * FROM products').get()};db.exec(fs.readFileSync(new URL(files.find(f=>f.startsWith('0004')),dir),'utf8'));const after={...db.prepare('SELECT * FROM products').get()};assert.equal(after.image_illustrative,0);delete after.image_illustrative;assert.deepEqual(after,before);
 db.prepare('UPDATE products SET price_cents=NULL,compare_price_cents=0,stock=NULL WHERE id=?').run('preserve');assert.equal(db.prepare('SELECT stock FROM products').get().stock,null);
});
test('large catalogs paginate with no lost or repeated items and only render the requested page',()=>{
 const products=Array.from({length:1633},(_,i)=>({...toProduct({...row,price_cents:i+1}),id:String(i),category:i%2?'parafusos-sextavados':'parafusos',name:'Parafuso '+i}));
 const first=listing(products,{category:'parafusos'});assert.equal(first.total,1633);assert.equal(first.items.length,24);assert.equal(first.pages,69);
 const ids=[];for(let p=1;p<=first.pages;p++)ids.push(...listing(products,{category:'parafusos',page:p}).items.map(x=>x.id));assert.equal(new Set(ids).size,1633);assert.equal(ids.length,1633);
 assert.equal(listing(products,{page:999}).page,69);assert.equal(listing(products,{page:'invalid'}).page,1);assert(pagination(first,'?q=10+30&ordem=name').includes('pagina=2'));
 const pages=getPages(products,{path:'/produtos/'});assert.equal(pages.length,1);assert.equal((pages[0].content.match(/class="product-card"/g)||[]).length,24);
 const detail=getPages(products,{path:'/produto/1600/'});assert.equal(detail.length,1);assert(detail[0].content.includes('Parafuso 1600'));
});
test('price sorting places unpriced products last in either direction',()=>{const p=[{...row,price:10,category:'parafusos'},{...row,price:null,category:'parafusos'},{...row,price:5,category:'parafusos'}];assert.deepEqual(listing(p,{sort:'low'}).items.map(x=>x.price),[5,10,null]);assert.deepEqual(listing(p,{sort:'high'}).items.map(x=>x.price),[10,5,null]);});
