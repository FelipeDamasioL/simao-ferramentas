import test from 'node:test';
import assert from 'node:assert/strict';
import {searchProducts} from '../storefront/search.mjs';
const products=[
 {id:'a',name:'Nível de alumínio 12',brand:'Starret',sku:'NIV-12',categoryLabel:'Níveis',description:'',active:true},
 {id:'b',name:'Nível 32',brand:'MTX',sku:'NIV-32',categoryLabel:'Níveis',description:'',active:true},
 {id:'c',name:'Eletrodo 6013',brand:'Welding',sku:'005812',categoryLabel:'Eletrodos',description:'Para soldagem'},
 {id:'d',name:'Ferramenta Starret',brand:'Outra',description:'',active:false},
 {id:'e',name:'Nível 12',brand:'Starret',removedAt:1},
 {id:'f',name:'Adaptador para Starret',brand:'Compatível',description:''}
];
const ids=query=>searchProducts(products,query).map(p=>p.id);
test('brands are searchable without requiring the brand in the product name and rank ahead of name mentions',()=>{assert.deepEqual(ids('STARRET'),['a','f']);assert.deepEqual(ids('mtx'),['b']);assert.deepEqual(ids('welding'),['c']);});
test('terms combine across brand/name/category in either order, ignoring accents and stop words',()=>{assert.deepEqual(ids('STARRET nível 12'),['a']);assert.deepEqual(ids('12 de nivel starret'),['a']);assert.deepEqual(ids('soldagem welding'),['c']);assert.deepEqual(ids('eletrodos'),['c']);assert.deepEqual(ids('niveis mtx'),['b']);});
test('exact SKU, partial brand, and a single brand typo work without fuzzy matching short terms',()=>{assert.deepEqual(ids('005812'),['c']);assert.deepEqual(ids('weld'),['c']);assert.deepEqual(ids('starrett nivel'),['a']);assert.deepEqual(ids('NIV-32'),['b']);assert.deepEqual(ids('mtz'),[]);});
test('unmatched combinations stay empty and hidden/removed products never appear',()=>{assert.deepEqual(ids('welding nivel'),[]);assert.deepEqual(ids('<script>'),[]);assert.deepEqual(ids(''),['a','b','c','f']);assert.deepEqual(searchProducts([], 'starret'),[]);});
