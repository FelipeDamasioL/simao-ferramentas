import test from 'node:test';
import assert from 'node:assert/strict';
import {initManagedBanners} from '../storefront/managed-banners.js';
import {managedBanners} from '../src/managed-banners.mjs';
import {defaultMarketing} from '../lib/marketing.mjs';

class Element extends EventTarget{
 constructor(){super();this.dataset={};this.attrs={};this.properties={};this.classes=new Set();this.style={setProperty:(k,v)=>this.properties[k]=v};this.classList={toggle:(k,on)=>on?this.classes.add(k):this.classes.delete(k)};}
 setAttribute(k,v){this.attrs[k]=v;}
 fire(type,properties={}){const e=new Event(type,{cancelable:true});Object.assign(e,properties);this.dispatchEvent(e);return e;}
 focus(){this.focused=true;this.fire('focus');}
}

function setup(t,{reduced=false,count=2}={}){
 const root=new Element(),stack=new Element(),play=new Element(),label=new Element(),status=new Element(),doc=new Element(),motion=new Element();
 const slides=Array.from({length:count},()=>new Element()),dots=Array.from({length:count},()=>new Element());
 slides[0].classes.add('is-active');dots[0].attrs['aria-pressed']='true';
 root.querySelectorAll=s=>s==='.managed-slide'?slides:dots;
 root.querySelector=s=>({'.managed-slides':stack,'[data-banner-play]':play,'[data-banner-status]':status})[s];
 play.querySelector=()=>label;doc.querySelector=()=>root;doc.hidden=false;motion.matches=reduced;
 let time=0,sequence=0;const callbacks=new Map();
 const globals={document:doc,matchMedia:()=>motion,requestAnimationFrame:cb=>{const id=++sequence;callbacks.set(id,cb);return id;},cancelAnimationFrame:id=>callbacks.delete(id)};
 for(const [key,value] of Object.entries(globals)){const previous=Object.getOwnPropertyDescriptor(globalThis,key);Object.defineProperty(globalThis,key,{value,configurable:true,writable:true});t.after(()=>{if(previous)Object.defineProperty(globalThis,key,previous);else delete globalThis[key];});}
 t.mock.method(performance,'now',()=>time);
 initManagedBanners();
 const advance=ms=>{time+=ms;const pending=[...callbacks.values()];callbacks.clear();for(const cb of pending)cb(time);};
 return {root,stack,play,label,status,doc,motion,slides,dots,advance,callbacks,index:()=>slides.findIndex(s=>s.classes.has('is-active')),progress:i=>Number(dots[i].properties['--banner-progress']||0)};
}

test('fills the dot, then switches every eight seconds and wraps without exposing inactive slides',t=>{
 const h=setup(t);h.advance(3900);assert.equal(h.progress(0),.5);assert.equal(h.index(),0);
 h.advance(3900);assert.equal(h.progress(0),1);assert.equal(h.index(),0);
 h.advance(200);assert.equal(h.index(),1);assert.equal(h.progress(1),0);
 assert.equal(h.slides[0].inert,true);assert.equal(h.slides[0].attrs['aria-hidden'],'true');assert.equal(h.slides[1].inert,false);
 assert.equal(h.dots[1].attrs['aria-pressed'],'true');assert.equal(h.status.textContent,'Banner 2 de 2');
 h.advance(8000);assert.equal(h.index(),0);assert.equal(h.callbacks.size,1);
});

test('pause freezes progress; continue uses the remaining time; manual dots reset the cycle',t=>{
 const h=setup(t);h.advance(3000);const progress=h.progress(0);h.play.fire('click');
 assert.equal(h.label.textContent,'Continuar');assert.equal(h.play.attrs['aria-pressed'],'true');
 h.advance(60000);assert.equal(h.index(),0);assert.equal(h.progress(0),progress);
 h.play.fire('click');h.advance(4999);assert.equal(h.index(),0);h.advance(1);assert.equal(h.index(),1);
 h.advance(2000);h.dots[0].fire('click');assert.equal(h.index(),0);assert.equal(h.progress(0),0);
 h.advance(7999);assert.equal(h.index(),0);h.advance(1);assert.equal(h.index(),1);
});

test('tab visibility and mouse hover preserve remaining time without undoing explicit pause',t=>{
 const h=setup(t);h.advance(2000);h.doc.hidden=true;h.doc.fire('visibilitychange');h.advance(60000);
 assert.equal(h.index(),0);h.doc.hidden=false;h.doc.fire('visibilitychange');h.advance(1000);
 h.stack.fire('pointerenter',{pointerType:'mouse'});h.advance(60000);assert.equal(h.index(),0);
 h.stack.fire('pointerleave',{pointerType:'mouse'});h.advance(4999);assert.equal(h.index(),0);h.advance(1);assert.equal(h.index(),1);
 h.play.fire('click');h.doc.hidden=true;h.doc.fire('visibilitychange');h.doc.hidden=false;h.doc.fire('visibilitychange');h.advance(20000);assert.equal(h.index(),1);
});

test('reduced motion starts paused; keyboard navigation pauses and moves focus; touch swipe works',t=>{
 const h=setup(t,{reduced:true});h.advance(20000);assert.equal(h.index(),0);assert.equal(h.label.textContent,'Continuar');
 h.play.fire('click');h.advance(8000);assert.equal(h.index(),1);
 const e=h.root.fire('keydown',{key:'ArrowRight'});assert(e.defaultPrevented);assert.equal(h.index(),0);assert(h.dots[0].focused);assert.equal(h.label.textContent,'Continuar');
 h.advance(20000);assert.equal(h.index(),0);
 h.stack.fire('pointerdown',{pointerType:'touch',clientX:200,clientY:100});h.stack.fire('pointerup',{clientX:80,clientY:110});assert.equal(h.index(),1);
 h.play.fire('click');h.stack.fire('focusin');h.advance(20000);assert.equal(h.index(),1);
});

test('initialization is idempotent and a single banner has no timer or controls',t=>{
 const h=setup(t);initManagedBanners();assert.equal(h.callbacks.size,1);h.play.fire('click');assert.equal(h.callbacks.size,0);
 const banner=defaultMarketing.find(r=>r.kind==='banner').data;
 const html=managedBanners([banner],[]);assert(!html.includes('data-banner-play'));assert(!html.includes('data-banner-to'));
});
