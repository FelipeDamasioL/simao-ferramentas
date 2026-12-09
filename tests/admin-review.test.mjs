import test from 'node:test';
import assert from 'node:assert/strict';
import {pendingProducts,reviewReasons,reviewSector,reviewRows} from '../storefront/admin-review.mjs';
const complete={name:'Disco completo',sku:'OK',category:'discos-de-corte-e-desbaste',categoryLabel:'Discos',price:500,stock:12,unit:'Unidade',imageUrl:'/media/products/photo.jpg',reviewNotes:'',removedAt:null};
test('consultation fields remain visible without notes, while zero stock is not an unknown balance',()=>{
 const products=[complete,{...complete,sku:'PRICE',price:null},{...complete,sku:'STOCK',stock:null},{...complete,sku:'ZERO',stock:0},{...complete,sku:'REMOVED',price:null,removedAt:1}];
 assert.deepEqual(pendingProducts(products).map(p=>p.sku),['PRICE','STOCK']);
 assert.deepEqual(reviewReasons({...complete,unit:'Unidade de venda sob consulta'}),['unit']);
 assert.deepEqual(reviewReasons({...complete,imageUrl:'/assets/product-placeholder.svg'}),['photo']);
});
test('sector, reason, category and accent-insensitive search combine without duplicating items',()=>{
 const products=[{...complete,name:'Disco elétrico',sku:'DISC',price:null,stock:null},{...complete,sku:'BOLT',category:'parafusos-allen',categoryLabel:'Parafusos Allen',price:null},{...complete,sku:'HIDDEN',active:false,reviewNotes:'Confirmar fabricante'}];
 assert.equal(reviewSector(products[1]),'fixacao');
 assert.equal(reviewSector({...complete,category:'chaves-de-impacto'}),'eletricas');
 assert.equal(reviewSector({...complete,category:'eletrodos'}),'soldagem');
 assert.equal(reviewSector({...complete,category:'categoria-nova'}),'outros');
 assert.deepEqual(reviewRows(products,{sector:'discos',type:'price',query:'eletrico',category:complete.category}).map(p=>p.sku),['DISC']);
 assert.equal(reviewRows(products,{sector:'discos'}).length,2);
 assert.equal(pendingProducts(products).length,3);
 assert.equal(pendingProducts([{...products[0],price:100,stock:10}]).length,0);
});
