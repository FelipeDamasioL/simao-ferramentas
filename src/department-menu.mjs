import {categories as defaults} from '../storefront/products.mjs';
import {escapeHtml as esc} from '../storefront/ui.mjs';
import {icon} from '../storefront/icons.mjs';
import {categoryTree} from '../storefront/category-tree.mjs';
import {categoryPhotoResolver} from './category-photos.mjs';
import {navigationCategory} from '../storefront/category-views.mjs';
function thumbnail(node,photo,className,fallback='grid'){
 const url=photo(node);
 return `<span class="${className}${url?' has-category-photo':''}">${url?`<img src="${esc(url)}" alt="" width="96" height="96" loading="lazy" decoding="async">`:icon(node.icon||fallback)}</span>`;
}
export function departmentMenu(categories=defaults,products=[]){
 const symbols={niveis:'level','ferros-de-solda':'soldering','gases-e-reguladores':'gas','macaricos-e-bicos':'torch','maquinas-e-acessorios-de-solda':'welder','protecao-para-soldagem':'mask',arruelas:'washer',porcas:'nut',pregos:'nail',eletrodos:'electrode','soldas-e-consumiveis':'electrode','pecas-para-betoneira':'gear','discos-de-corte-e-desbaste':'disc'};
 const tree=categoryTree(categories,products),photo=categoryPhotoResolver(products);
 const counts=new Map();for(const p of products){const id=navigationCategory(p);if(p.active!==false&&!p.removedAt)counts.set(id,(counts.get(id)||0)+1);}
 const count=c=>c.categoryIds.reduce((sum,id)=>sum+(counts.get(id)||0),0);
 const symbolFor=c=>symbols[c.id]||(c.id.includes('parafus')||c.id.includes('chumbador')?'screw':c.id.includes('chaves')?'wrench':c.id.includes('soquete')?'socket':c.icon||'grid');
 const leaves=nodes=>nodes.flatMap(c=>c.children.length?leaves(c.children):[c]);
 const cards=nodes=>`<div class="menu-category-grid">${nodes.map(c=>`<a class="menu-category-card" href="${esc(c.url)}">${thumbnail(c,photo,'menu-category-photo',symbolFor(c))}<span><strong>${esc(c.name)}</strong><small>${count(c)} ${count(c)===1?'produto':'produtos'}</small></span>${icon('chevron')}</a>`).join('')}</div>`;
 const links=`<div class="department-navigator"><nav class="department-overview" aria-label="Departamentos da loja"><p class="department-overview-label">Escolha um departamento</p>${tree.map(c=>`<a class="department-choice" href="${esc(c.url)}" data-department="${esc(c.id)}" aria-controls="department-panel-${esc(c.id)}" aria-expanded="false">${thumbnail(c,photo,'menu-department-photo',symbolFor(c))}<span><strong>${esc(c.name)}</strong></span>${icon('chevron')}</a>`).join('')}</nav><div class="department-panels">${tree.map(c=>`<section class="department-panel" id="department-panel-${esc(c.id)}" data-department-panel="${esc(c.id)}" aria-labelledby="department-title-${esc(c.id)}" hidden><button type="button" class="department-back" data-department-back>${icon('arrow')} Todos os departamentos</button><div class="department-panel-heading"><span class="eyebrow">ESCOLHA O QUE PRECISA</span><h3 id="department-title-${esc(c.id)}" tabindex="-1">${esc(c.name)}</h3><p>${esc(c.description||'Encontre os produtos deste departamento.')}</p><a class="department-all" href="${esc(c.url)}">Ver todos os produtos ${icon('arrow')}<small>${count(c)} itens</small></a></div>${c.children.filter(n=>!n.children.length).length?cards(c.children.filter(n=>!n.children.length)):''}${c.children.filter(n=>n.children.length).map(n=>`<section class="menu-category-section" aria-label="${esc(n.name)}"><div class="menu-category-heading"><h4>${esc(n.name)}</h4><a href="${esc(n.url)}">Ver todos ${icon('arrow')}</a></div>${cards(leaves(n.children))}</section>`).join('')}</section>`).join('')}</div></div>`;
 const search=`<div class="department-search" hidden><label for="department-menu-query">Qual categoria você procura?</label><div>${icon('search')}<input id="department-menu-query" type="search" placeholder="Ex.: escadas, furadeiras, bombas…" autocomplete="off"><button type="button" data-clear-department-search aria-label="Limpar busca de categorias" hidden>${icon('close')}</button></div></div><section class="department-search-results" aria-label="Categorias encontradas" hidden><p data-department-search-status role="status"></p><div class="menu-category-grid" data-department-search-grid></div></section>`;
 return search+links;
}
