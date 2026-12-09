import test from 'node:test';
import assert from 'node:assert/strict';
import {rankBestSellers} from '../storefront/sales-ranking.mjs';
const now=new Date('2026-10-26T15:00:00Z');
const products=[{id:'a'},{id:'b'},{id:'c',inStock:false},{id:'d',active:false}];
const sale=(id,productId,quantity,paidAt='2026-10-25T15:00:00Z',extra={})=>({id,paidAt,status:'paid',items:[{productId,quantity,unitPriceCents:100}],...extra});
const rank=orders=>rankBestSellers({orders,products,now});
test('7 and 30 days produce distinct real calculations',()=>{
 const orders=[sale('1','a',3),sale('2','b',10,'2026-10-10T15:00:00Z')];
 assert.deepEqual(rank(orders).map(r=>r.productId),['a']);
 assert.deepEqual(rankBestSellers({orders,products,days:30,now}).map(r=>r.productId),['b','a']);
});
test('cutoff inclusive; future, old and timezone-ambiguous dates excluded',()=>{
 const orders=[sale('1','a',2,'2026-10-19T12:00:00-03:00'),sale('2','a',99,'2026-10-19T14:59:59Z'),sale('3','b',99,'2026-10-27T15:00:00Z'),sale('4','b',99,'2026-10-25T15:00:00')];
 assert.equal(rank(orders)[0].quantity,2);assert.equal(rank(orders).length,1);
});
test('only settled orders count; returned quantities are subtracted',()=>{
 const orders=[sale('1','a',10,undefined,{status:'partially_refunded',items:[{productId:'a',quantity:10,refundedQuantity:4,unitPriceCents:100}]}),...['pending','cancelled','refunded'].map((status,i)=>sale(String(i+2),'b',100,undefined,{status}))];
 assert.deepEqual(rank(orders).map(r=>[r.productId,r.quantity,r.revenueCents]),[['a',6,600]]);
});
test('latest order revision wins without double counting and can cancel a sale',()=>{
 const paid=sale('same','a',20,undefined,{updatedAt:'2026-10-25T16:00:00Z'});
 const cancelled={...paid,status:'cancelled',updatedAt:'2026-10-26T14:00:00Z'};
 assert.equal(rank([paid,paid]).length,1);assert.equal(rank([paid,paid])[0].quantity,20);
 assert.deepEqual(rank([cancelled,paid]),[]);
});
test('unknown, inactive, out of stock and invalid quantities are omitted',()=>{
 assert.deepEqual(rank([sale('1','c',100),sale('2','d',100),sale('3','unknown',10),sale('4','a',-1),sale('5','b',1.2)]),[]);
});
test('ties use net revenue, recency, then stable product ID',()=>{
 const a=sale('1','a',2),b=sale('2','b',2);b.items[0].unitPriceCents=200;
 assert.equal(rank([a,b])[0].productId,'b');b.items[0].refundedTotalCents=200;
 assert.equal(rank([b,a])[0].productId,'a');b.paidAt='2026-10-26T14:00:00Z';
 assert.equal(rank([a,b])[0].productId,'b');
});
test('over-refunds do not create negative ranks, empty data stays empty',()=>{
 const a=sale('1','a',2);a.items[0].refundedQuantity=3;
 assert.deepEqual(rank([a]),[]);assert.deepEqual(rank([]),[]);
 assert.throws(()=>rankBestSellers({orders:[],products,days:8,now}));
});
