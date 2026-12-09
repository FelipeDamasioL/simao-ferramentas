import test from 'node:test';
import assert from 'node:assert/strict';
import {productDetail} from '../storefront/product-detail.mjs';
import {publicProduct} from '../lib/catalog-settings.mjs';
const mixer={id:'mixer',sku:'L2-24524',name:'Betoneira CSM Max 400 L 1 traço 220 V',brand:'CSM',category:'betoneiras',categoryLabel:'Betoneiras',unit:'Unidade',saleUnit:'unit',price:498000,old:0,stock:7,active:true,demo:false,imageIllustrative:false,imageUrl:'/media/products/photo.jpg',description:'Primeiro parágrafo.\n\nSegundo parágrafo.'};
test('product page preserves offer restrictions, current quantity limits and the confirmed photo',()=>{
 const html=productDetail(publicProduct(mixer,{showPrices:false}));
 for(const expected of ['4.980,00','Pagamento</dt>','Somente em dinheiro, Pix ou transferência bancária.','Entrega somente em Araguaína.','data-add="mixer"','id="detail-quantity"','max="7"','target="_blank" rel="noopener noreferrer"'])assert(html.includes(expected),expected);
 assert(!html.includes('Imagem ilustrativa'));assert(html.includes('<p>Primeiro parágrafo.</p><p>Segundo parágrafo.</p>'));
 assert.equal((html.match(/id="detail-quantity"/g)||[]).length,1);
});
test('redesigned detail keeps hidden prices private, fractional inputs precise and unavailable items out of the cart',()=>{
 const hidden=publicProduct({...mixer,sku:'OTHER',saleUnit:'m',unit:'Metro',stock:0.25},{showPrices:false});
 const html=productDetail(hidden);assert(!html.includes('4.980'));assert(!html.includes('PREÇO ESPECIAL'));assert(html.includes('Consulte a loja'));
 for(const expected of ['Comprimento em metros','min="0.001"','step="0.001"','max="0.25"','value="0.25"','id="weight-summary"'])assert(html.includes(expected),expected);
 for(const stock of [0,null]){const unavailable=productDetail({...hidden,stock});assert(!unavailable.includes('data-add="'));assert(!unavailable.includes('id="detail-quantity"'));assert(unavailable.includes('product-contacts'));}
 const escaped=productDetail({...hidden,name:'<script>alert(1)</script>',description:'<img onerror=alert(1)>'});assert(!escaped.includes('<script>'));assert(!escaped.includes('<img onerror'));assert(escaped.includes('&lt;script&gt;'));
});
