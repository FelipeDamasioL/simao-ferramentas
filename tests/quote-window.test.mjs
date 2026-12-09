import test from 'node:test';
import assert from 'node:assert/strict';
import {openQuoteWindow} from '../storefront/quote-window.mjs';

function browserFixture(){
 const events=[],tab={opener:{},closed:false,close(){this.closed=true;events.push('close');},location:{replace(url){events.push(url);}}};
 return {events,tab,browser:{open(url,target){events.push([url,target]);return tab;}}};
}

test('reserves a separate tab before checking stock and disconnects its opener',async()=>{
 const {events,tab,browser}=browserFixture();
 const result=await openQuoteWindow(async()=>{assert.equal(tab.opener,null);events.push('stock');await Promise.resolve();return 'https://wa.me/123?text=lista';},browser);
 assert.deepEqual(events,[['about:blank','_blank'],'stock','https://wa.me/123?text=lista']);
 assert.deepEqual(result,{opened:true,url:'https://wa.me/123?text=lista'});
});

test('blocked or closed tabs return the checked URL for a manual new-tab link',async()=>{
 for(const tab of [null,{closed:true}]){
  assert.deepEqual(await openQuoteWindow(async()=>'https://wa.me/123',{open:()=>tab}),{opened:false,url:'https://wa.me/123'});
 }
});

test('stock errors and empty quotations close the reserved tab without sending',async()=>{
 for(const prepare of [async()=>null,async()=>{throw Error('Estoque mudou');}]){
  const {tab,browser,events}=browserFixture();
  try{await openQuoteWindow(prepare,browser);}catch(error){assert.equal(error.message,'Estoque mudou');}
  assert.equal(tab.closed,true);assert.deepEqual(events,[['about:blank','_blank'],'close']);
 }
});
