import test from 'node:test';
import assert from 'node:assert/strict';
import {managedBanners} from '../src/managed-banners.mjs';

const banner={id:'default-black-friday-banner-2026',title:'Black Friday',highlight:'15% OFF',subtitle:'Em toda a loja',note:'Nos preços regulares de itens em estoque. Promoções atuais mantidas. Não cumulativo.',imageUrl:'/assets/hero-ferramentas.png',mobileImageUrl:'',imageOnly:false,href:'/ofertas/',productId:null,buttonText:'Ver ofertas',endsAt:Date.parse('2026-11-28T00:00:00-03:00')};

test('Black Friday uses editable native text, a real offers link and the existing carousel controls',()=>{
 const other={...banner,id:'other-banner',title:'Outra oferta'};
 const html=managedBanners([banner,other],[]),first=html.split('</article>')[0];
 assert.match(first,/managed-banner--black-friday/);
 assert.match(first,/<h1>Black Friday<span>15% OFF<\/span><\/h1>/);
 assert.match(first,/BLACK DA SIMÃO/);
 assert.match(first,/<p class="managed-black-friday-scope">Em toda a loja<\/p>/);
 assert.match(first,/Nos preços regulares de itens em estoque/);
 assert.match(first,/Promoções atuais mantidas\. Não cumulativo\./);
 assert.match(first,/<a class="button primary" href="\/ofertas\/">Ver ofertas<\/a>/);
 assert.match(first,/fetchpriority="high"/);assert.match(first,/alt=""/);
 assert(!first.includes('managed-artwork'));assert(!first.includes('<svg'));
 assert.equal((html.match(/data-banner-to=/g)||[]).length,2);assert.match(html,/data-banner-play/);
 assert.match(html,/aria-hidden="true" inert/);
});

test('exclusive deadline is displayed in Brasilia time and follows master edits',()=>{
 const html=managedBanners([banner],[]);
 assert.match(html,/Até 27\/11, às 23h59/);assert.match(html,/Horário de Brasília/);
 const edited=managedBanners([{...banner,title:'Black da loja',highlight:'Desconto especial',subtitle:'Texto editado',note:'Condições editadas',buttonText:'Conferir produtos',href:'/produtos/',mobileImageUrl:'/media/products/mobile.webp',endsAt:Date.parse('2026-11-30T00:00:00-03:00')}],[]);
 for(const text of ['Black da loja','Desconto especial','Texto editado','Condições editadas','Conferir produtos','Até 29/11, às 23h59'])assert(edited.includes(text),text);
 assert.match(edited,/href="\/produtos\/"/);assert.match(edited,/source media="\(max-width:700px\)" srcset="\/media\/products\/mobile\.webp"/);
 assert(!edited.includes('15% OFF'));
 assert(!managedBanners([{...banner,endsAt:null}],[]).includes('managed-black-friday-deadline'));
});

test('custom text is escaped and an image-only override stays an image-only banner',()=>{
 const html=managedBanners([{...banner,title:'<script>bad</script>',highlight:'<b>edited</b>',note:'<img src=x>'}],[]);
 assert(!html.includes('<script>'));assert.match(html,/&lt;script&gt;/);assert(!html.includes('<b>edited'));
 const artwork=managedBanners([{...banner,imageOnly:true}],[]);assert.match(artwork,/managed-slide--artwork/);assert(!artwork.includes('managed-banner--black-friday'));
});
