import {departmentMenu} from './department-menu.mjs';
import {categories as defaults} from '../storefront/products.mjs';
import {escapeHtml as esc} from '../storefront/ui.mjs';
import {icon} from '../storefront/icons.mjs';
import {categoryTree,flattenCategories,categoryRelatedIds} from '../storefront/category-tree.mjs';
import {categoryPhotoResolver} from './category-photos.mjs';
import {navigationCategory} from '../storefront/category-views.mjs';
function thumbnail(node,photo,className,fallback='grid'){
 const url=photo(node);
 return `<span class="${className}${url?' has-category-photo':''}">${url?`<img src="${esc(url)}" alt="" width="96" height="96" loading="lazy" decoding="async">`:icon(node.icon||fallback)}</span>`;
}
export function applyCategories(html,categories=defaults,products=[]){
 const tree=categoryTree(categories,products);
 return html.replace('{{CATEGORY_MENU}}',departmentMenu(categories,products)).replace('{{CATEGORY_FOOTER}}',tree.slice(0,8).map(c=>'<a href="'+esc(c.url)+'">'+esc(c.name)+'</a>').join(''));
}

export function categoryBrowse(nodes,products,{title='Escolha uma subcategoria',current=null,context=new Map()}={}){
 if(!nodes.length)return '';
 const photo=categoryPhotoResolver(products);
 const counts=new Map();for(const p of products){const id=navigationCategory(p);if(p.active!==false&&!p.removedAt)counts.set(id,(counts.get(id)||0)+1);}
 return `<nav class="container category-browser" aria-label="${esc(title)}"><div class="category-browser-heading"><h2>${esc(title)}</h2>${current?`<a href="/departamentos/">Todos os departamentos ${icon('arrow')}</a>`:''}</div><div class="category-browser-grid">${nodes.map(c=>{const count=c.categoryIds.reduce((sum,id)=>sum+(counts.get(id)||0),0);return `<a href="${esc(c.url)}"${context.has(c.id)?` data-category-context="${esc(context.get(c.id))}"`:''}>${thumbnail(c,photo,'category-browser-photo')}<span><strong>${esc(c.name)}</strong>${context.has(c.id)?`<small class="category-card-context">${esc(context.get(c.id))}</small>`:''}<small>${count} ${count===1?'produto':'produtos'}</small></span>${icon('chevron')}</a>`;}).join('')}</div></nav>`;
}

export function departmentDirectory(tree,products){
 const context=new Map(),nodes=[];
 for(const root of tree)for(const node of flattenCategories(root.children)){context.set(node.id,root.name);nodes.push(node);}
 return `<section class="department-directory"><div class="container"><div class="directory-search" hidden><label for="department-query">Encontre uma categoria</label><div>${icon('search')}<input id="department-query" type="search" placeholder="Ex.: escovas, caixas, brocas…" autocomplete="off"><button type="button" data-clear-department-search aria-label="Limpar busca de categorias" hidden>${icon('close')}</button></div></div></div><div data-department-overview>${categoryBrowse(tree,products,{title:'Escolha um departamento'})}</div><section class="container" data-department-results aria-label="Categorias encontradas" hidden><p data-department-search-status role="status"></p><div class="category-browser-grid" data-department-search-grid></div></section><template id="department-search-index">${categoryBrowse(nodes,products,{context})}</template><div class="container"><a class="directory-all-products text-link" href="/produtos/">Ver todos os produtos ${icon('arrow')}</a></div></section>`;
}

export function relatedCategories(id,navigation){
 const nodes=(categoryRelatedIds[id]||[]).map(key=>navigation.get(key)).filter(Boolean);
 return nodes.length?`<aside class="container category-related" aria-label="Categorias relacionadas"><h2>Veja também</h2><div>${nodes.map(c=>`<a href="${esc(c.url)}">${esc(c.name)}${icon('arrow')}</a>`).join('')}</div></aside>`:'';
}
