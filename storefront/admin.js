import {isFractional,quantitySymbol,quantityText} from './quantities.mjs';
import './admin-customers.js';
import './admin-marketing.js';
import './admin-shipping.js';
import {openProductShipping,readProductShipping} from './product-shipping-editor.js';
import {logout} from './account-client.js';
import {icon,hydrateIcons} from './icons.mjs';
import {escapeHtml as esc,money,normalize} from './ui.mjs';
import {reviewSectors,reviewTypes,reviewSector,reviewReasons,pendingProducts,reviewRows} from './admin-review.mjs';
const $=s=>document.querySelector(s),editor=$('#product-editor');
let listingPage=1;const listingSize=50;
let selectedReviewSector='all';
let products=[],categories=[],editing=null,imageUrl='/assets/product-placeholder.svg',uploading=false,saving=false,toastTimer;
const removalDialog=$('#remove-dialog');let removalTarget=null,removing=false;
const decimal=n=>(n/100).toLocaleString('pt-BR',{minimumFractionDigits:2,maximumFractionDigits:2});
function cents(text,optional=false){const s=text.trim();if(!s&&optional)return 0;if(!/^(\d{1,7}([,.]\d{1,2})?|\d{1,3}(\.\d{3})+(,\d{1,2})?)$/.test(s))throw Error('Informe o preço no formato 123,45.');const normalized=s.includes(',')?s.replaceAll('.','').replace(',','.'):s;if(/^\d{1,3}(\.\d{3})+$/.test(normalized))return Number(normalized.replaceAll('.',''))*100;return Math.round(Number(normalized)*100);}
async function request(path,options={}){const response=await fetch(path,{credentials:'same-origin',...options});let data;try{data=await response.json();}catch{throw Error('A conexão foi interrompida. Atualize a página e tente novamente.');}if(!response.ok)throw Error(data.error||'Não foi possível concluir.');return data;}
function toast(message){$('#admin-toast').textContent=message;$('#admin-toast').classList.add('visible');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#admin-toast').classList.remove('visible'),4000);}
function notice(message){$('#admin-notice').textContent=message;$('#admin-notice').hidden=!message;}
function render(){
 const query=normalize($('#admin-search').value),filter=$('#admin-filter').value;
 const current=products.filter(p=>p.removedAt==null),removed=products.filter(p=>p.removedAt!=null),pool=filter==='removed'?removed:current;
 const pending=pendingProducts(current),reviewing=filter==='review';
 $('#review-sectors-panel').hidden=!reviewing;
 $('#review-sectors').innerHTML=[{id:'all',name:'Todos os setores'},...reviewSectors].map(s=>{const count=s.id==='all'?pending.length:pending.filter(p=>reviewSector(p)===s.id).length;return count||s.id==='all'?`<button type="button" class="review-sector" data-review-sector="${s.id}" aria-pressed="${selectedReviewSector===s.id}"><span>${esc(s.name)}</span><strong>${count}</strong></button>`:'';}).join('');
 const selectedCategory=$('#review-category').value,sectorProducts=pending.filter(p=>selectedReviewSector==='all'||reviewSector(p)===selectedReviewSector);
 $('#review-category').innerHTML='<option value="all">Todas as categorias do setor</option>'+categories.filter(c=>sectorProducts.some(p=>p.category===c.id)).sort((a,b)=>a.name.localeCompare(b.name,'pt-BR')).map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');
 $('#review-category').value=[...$('#review-category').options].some(o=>o.value===selectedCategory)?selectedCategory:'all';
 const rows=reviewing?reviewRows(current,{sector:selectedReviewSector,type:$('#review-type').value,category:$('#review-category').value,query}):pool.filter(p=>(filter==='all'||filter==='removed'||p.active===(filter==='active'))&&normalize(`${p.name} ${p.brand} ${p.sku} ${p.categoryLabel}`).includes(query));
 $('#review-count').textContent=pending.length;$('#admin-filter option[value="review"]').textContent=`Sob consulta / para revisar (${pending.length})`;$('#show-review-products').disabled=pending.length===0;
 $('#total-count').textContent=current.length;$('#active-count').textContent=current.filter(p=>p.active).length;$('#stock-count').textContent=current.filter(p=>p.stock===0).length;
 const pages=Math.max(1,Math.ceil(rows.length/listingSize));listingPage=Math.min(listingPage,pages);const start=(listingPage-1)*listingSize;$('#admin-pagination').innerHTML=pages>1?`<button class="admin-secondary" data-admin-page="${listingPage-1}" ${listingPage===1?'disabled':''}>Anterior</button><span>Página ${listingPage} de ${pages}</span><button class="admin-secondary" data-admin-page="${listingPage+1}" ${listingPage===pages?'disabled':''}>Próxima</button>`:'';
 let previousCategory=null;
 $('#admin-products').innerHTML=rows.slice(start,start+listingSize).map(p=>{const reasons=reviewReasons(p),heading=reviewing&&p.category!==previousCategory?`<tr class="review-category-heading"><th colspan="5" scope="colgroup">${esc(p.categoryLabel||p.category)} <span>${rows.filter(r=>r.category===p.category).length} itens</span></th></tr>`:'';previousCategory=p.category;return heading+`<tr><td><div class="table-product"><img src="${esc(p.imageUrl)}" alt="" loading="lazy"><div><strong>${esc(p.name)}</strong>${reasons.length?`<div class="review-badges">${reasons.map(id=>`<span class="review-badge">${esc(reviewTypes.find(t=>t.id===id).name)}</span>`).join('')}</div>`:''}<small>${esc(p.sku)} · ${p.brand?esc(p.brand)+' · ':''}${esc(p.categoryLabel)}</small></div></div></td><td><div class="table-price">${p.price===null?'Sob consulta':money(p.price)+(isFractional(p)?' / '+quantitySymbol(p):'')}${p.old?`<del>${money(p.old)}</del>`:''}</div></td><td class="${p.stock===0?'stock-zero':''}">${p.stock===null?'A consultar':p.stock===0?'Sem estoque':quantityText(p.stock,p)}</td><td><span class="status-pill ${p.removedAt!=null?'removed-product':p.active?'':'hidden-product'}">${p.removedAt!=null?'Removido':p.active?'Publicado':'Oculto'}</span></td><td><div class="product-actions">${p.removedAt!=null?`<button class="admin-secondary" data-restore="${esc(p.id)}" aria-label="Restaurar ${esc(p.name)}">Restaurar</button>`:`<button class="admin-secondary" data-edit="${esc(p.id)}" aria-label="Editar ${esc(p.name)}">Editar</button><button class="admin-danger" data-remove="${esc(p.id)}" aria-label="Remover ${esc(p.name)}">Remover</button>`}</div></td></tr>`;}).join('');
 $('#admin-filter option[value="removed"]').textContent=`Removidos (${removed.length})`;
 $('#admin-empty').hidden=products.length>0||filter==='removed';$('#no-results').hidden=(!products.length&&filter!=='removed')||!!rows.length;$('#no-results').textContent=filter==='removed'?'Nenhum produto removido corresponde à busca.':!current.length?'Nenhum produto no catálogo. Adicione um produto ou restaure um item em Removidos.':'Nenhum produto corresponde à busca.';
 $('#removed-help').hidden=filter!=='removed';$('.table-scroll').hidden=!rows.length;$('#result-total').textContent=`${rows.length?start+1:0}–${Math.min(start+listingSize,rows.length)} de ${rows.length} produtos${filter==='removed'?' removidos':''}`;
}
async function load(){notice('');try{const data=await request('/api/admin/products');products=data.products;categories=data.categories;renderCategories();render();}catch(error){notice(error.message);}}
function close(){if(!saving&&!uploading){editor.close();document.body.style.overflow='';}}
function open(product=null){
 editing=product;$('#product-form').reset();openProductShipping(product);const reasons=product?reviewReasons(product):[];$('#product-review').hidden=!reasons.length;$('#product-review-notes').textContent=product?.reviewNotes||reasons.map(id=>reviewTypes.find(t=>t.id===id).name).join('\n');$('#product-sale-unit').value=product?.saleUnit??'unit';updateSaleLabels();$('#editor-title').textContent=product?'Editar produto':'Novo produto';$('#editor-error').hidden=true;$('#photo-feedback').textContent='';
 for(const key of ['name','brand','sku','category','unit','description','stock'])$('#product-'+key).value=product?.[key]??'';
 $('#product-price').value=product?.price!=null?decimal(product.price):'';$('#product-old').value=product?.old?decimal(product.old):'';$('#product-active').checked=product?.active??false;$('#product-image-illustrative').checked=product?.imageIllustrative??false;
 imageUrl=product?.imageUrl??'/assets/product-placeholder.svg';$('#editor-photo').src=imageUrl;editor.showModal();document.body.style.overflow='hidden';$('#product-name').focus();
}
$('#new-product').addEventListener('click',()=>open());$('#close-editor').addEventListener('click',close);$('#cancel-editor').addEventListener('click',close);
editor.addEventListener('cancel',e=>{e.preventDefault();close();});editor.addEventListener('click',e=>{if(e.target===editor){const r=editor.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();}});
$('#admin-products').addEventListener('click',async e=>{
 const edit=e.target.closest('[data-edit]');if(edit){open(products.find(p=>p.id===edit.dataset.edit));return;}
 const remove=e.target.closest('[data-remove]');if(remove){removalTarget=products.find(p=>p.id===remove.dataset.remove);$('#remove-name').textContent=removalTarget.name;$('#remove-error').hidden=true;removalDialog.showModal();$('#cancel-remove').focus();return;}
 const restore=e.target.closest('[data-restore]');if(restore){const product=products.find(p=>p.id===restore.dataset.restore);restore.disabled=true;try{await request(`/api/admin/products/${encodeURIComponent(product.id)}/restore`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:product.version})});$('#admin-filter').value='hidden';$('#admin-search').value='';await load();toast('Produto restaurado como oculto. Edite para publicá-lo novamente.');}catch(error){notice(error.message);restore.disabled=false;}}
});
function closeRemoval(){if(!removing){removalDialog.close();removalTarget=null;}}
$('#cancel-remove').addEventListener('click',closeRemoval);removalDialog.addEventListener('cancel',e=>{e.preventDefault();closeRemoval();});
$('#remove-form').addEventListener('submit',async e=>{
 e.preventDefault();if(removing||!removalTarget)return;removing=true;$('#confirm-remove').disabled=true;$('#cancel-remove').disabled=true;$('#remove-error').hidden=true;
 try{await request(`/api/admin/products/${encodeURIComponent(removalTarget.id)}`,{method:'DELETE',headers:{'Content-Type':'application/json'},body:JSON.stringify({version:removalTarget.version})});removing=false;closeRemoval();await load();toast('Produto removido da loja. Você pode recuperá-lo em Removidos.');}
 catch(error){$('#remove-error').textContent=error.message;$('#remove-error').hidden=false;}
 finally{removing=false;$('#confirm-remove').disabled=false;$('#cancel-remove').disabled=false;}
});
const resetListing=()=>{listingPage=1;render();};$('#show-review-products').addEventListener('click',()=>{$('#admin-filter').value='review';clearReviewFilters();$('#review-sectors-panel').scrollIntoView({block:'start'});});$('#admin-search').addEventListener('input',resetListing);$('#admin-filter').addEventListener('change',resetListing);$('#admin-pagination').addEventListener('click',e=>{const b=e.target.closest('[data-admin-page]');if(b){listingPage=Number(b.dataset.adminPage);render();$('.admin-toolbar').scrollIntoView({block:'start'});}});$('#refresh-products').addEventListener('click',load);
$('#remove-photo').addEventListener('click',()=>{imageUrl='/assets/product-placeholder.svg';$('#editor-photo').src=imageUrl;$('#product-photo').value='';$('#product-image-illustrative').checked=false;});
$('#product-photo').addEventListener('change',async e=>{
 const file=e.target.files?.[0];if(!file)return;$('#photo-feedback').textContent='';
 if(!['image/png','image/jpeg','image/webp'].includes(file.type)||file.size>5*1024*1024){$('#photo-feedback').textContent='Escolha PNG, JPEG ou WebP de até 5 MB.';return;}
 uploading=true;e.target.disabled=true;$('#save-product').disabled=true;$('#remove-photo').disabled=true;$('#photo-feedback').textContent='Enviando imagem…';
 try{const result=await request('/api/admin/images',{method:'POST',headers:{'Content-Type':file.type},body:file});imageUrl=result.imageUrl;$('#editor-photo').src=imageUrl;$('#photo-feedback').textContent='Imagem pronta.';}catch(error){$('#photo-feedback').textContent=error.message;}finally{uploading=false;e.target.disabled=false;$('#save-product').disabled=false;$('#remove-photo').disabled=false;}
});
$('#product-form').addEventListener('submit',async e=>{
 e.preventDefault();if(saving||uploading||!e.target.reportValidity())return;$('#editor-error').hidden=true;
 try{
  const payload={shipping:readProductShipping(),reviewNotes:$('#product-review-resolved').checked?'':editing?.reviewNotes??'',name:$('#product-name').value,brand:$('#product-brand').value,sku:$('#product-sku').value,category:$('#product-category').value,unit:$('#product-unit').value,saleUnit:$('#product-sale-unit').value,description:$('#product-description').value,priceCents:$('#product-price').value.trim()?cents($('#product-price').value):null,comparePriceCents:cents($('#product-old').value,true),stock:$('#product-stock').value.trim()?Number($('#product-stock').value):null,active:$('#product-active').checked,imageUrl,imageIllustrative:$('#product-image-illustrative').checked,...(editing?{version:editing.version}:{})};
  saving=true;$('#save-product').disabled=true;$('#save-product').textContent='Salvando…';
  await request('/api/admin/products'+(editing?'/'+encodeURIComponent(editing.id):''),{method:editing?'PATCH':'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
  saving=false;close();if($('#admin-filter').value!=='review')$('#admin-filter').value='all';$('#admin-search').value='';await load();toast('Produto salvo. A vitrine já usa os dados atualizados.');
 }catch(error){$('#editor-error').textContent=error.message;$('#editor-error').hidden=false;$('#editor-error').scrollIntoView({block:'nearest'});}finally{saving=false;$('#save-product').disabled=false;$('#save-product').innerHTML='Salvar produto '+icon('check');}
});
document.querySelectorAll('[data-view]').forEach(button=>button.addEventListener('click',async()=>{
 const view=button.dataset.view,history=view==='history';for(const name of ['products','categories','history','customers','banners','promotions','coupons','quotes','shipping'])$('#'+name+'-view').hidden=name!==view;document.querySelectorAll('[data-view]').forEach(b=>{if(b===button)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');});
 if(history){$('#history-list').textContent='Carregando alterações…';try{const data=await request('/api/admin/history');$('#history-list').innerHTML=data.history.length?data.history.map(row=>{const price=row.after.priceCents??row.after.price,oldPrice=row.before?.price??row.before?.priceCents;return `<article class="history-entry"><div><strong>${esc(row.after.name||row.product_id)}</strong><p>${({created:'Produto cadastrado',updated:'Produto atualizado',imported:'Exemplo importado',removed:'Produto removido da loja',restored:'Produto restaurado como oculto'})[row.action]||'Alteração'}${oldPrice!=null&&oldPrice!==price?` · Preço: ${money(oldPrice)} → ${price===null?'Sob consulta':money(price)}`:''}</p></div><time>${new Date(row.created_at).toLocaleString('pt-BR')}</time></article>`;}).join(''):'<div class="admin-empty">As alterações aparecerão aqui após o primeiro cadastro.</div>';}catch(error){$('#history-list').textContent=error.message;}}
}));
const categoryEditor=$('#category-editor');let creatingCategory=false,selectCreated=false;
function renderCategories(){const selected=$('#product-category').value;$('#product-category').innerHTML='<option value="">Escolha uma categoria</option>'+categories.map(c=>`<option value="${esc(c.id)}">${esc(c.name)}</option>`).join('');$('#product-category').value=selected;$('#brand-options').innerHTML=[...new Set(products.map(p=>p.brand).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'pt-BR')).map(brand=>`<option value="${esc(brand)}"></option>`).join('');$('#category-list').innerHTML=categories.map(c=>{const count=products.filter(p=>p.category===c.id&&p.removedAt==null).length;return `<article class="category-card"><span class="category-card-icon">${icon(c.icon)}</span><h2>${esc(c.name)}</h2><p>${esc(c.description||'Produtos desta categoria.')}</p><div><span>${count} ${count===1?'produto':'produtos'}</span><a href="${esc(c.url)}" target="_blank" rel="noopener">Ver na loja ${icon('arrow')}</a></div></article>`;}).join('');}
function openCategory(fromEditor=false){selectCreated=fromEditor;$('#category-form').reset();$('#category-error').hidden=true;categoryEditor.showModal();$('#category-name').focus();}
function closeCategory(){if(!creatingCategory)categoryEditor.close();}
$('#new-category').addEventListener('click',()=>openCategory());$('#editor-new-category').addEventListener('click',()=>openCategory(true));$('#close-category').addEventListener('click',closeCategory);$('#cancel-category').addEventListener('click',closeCategory);categoryEditor.addEventListener('cancel',e=>{e.preventDefault();closeCategory();});
$('#category-form').addEventListener('submit',async e=>{e.preventDefault();if(creatingCategory||!e.target.reportValidity())return;creatingCategory=true;$('#save-category').disabled=true;$('#category-error').hidden=true;try{const data=await request('/api/admin/categories',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:$('#category-name').value,description:$('#category-description').value})});categories.push(data.category);renderCategories();if(selectCreated)$('#product-category').value=data.category.id;creatingCategory=false;closeCategory();toast('Categoria criada e disponível no menu da loja.');}catch(error){$('#category-error').textContent=error.message;$('#category-error').hidden=false;}finally{creatingCategory=false;$('#save-category').disabled=false;}});
hydrateIcons();load();request('/api/session').then(data=>{$('#master-name').textContent=data.user?.name||'Acesso autorizado';}).catch(()=>{});

document.querySelector('#admin-logout').addEventListener('click',async e=>{const button=e.currentTarget;button.disabled=true;try{await logout();}catch{button.disabled=false;document.querySelector('#master-name').textContent='Não foi possível sair. Tente novamente.';}});

function updateSaleLabels(){const p={saleUnit:$('#product-sale-unit').value},fractional=isFractional(p),symbol=quantitySymbol(p);$('#price-label').textContent=fractional?'Preço por '+symbol+' (R$)':'Preço de venda (R$)';$('#stock-label').textContent=fractional?'Estoque em '+symbol:'Quantidade em estoque';$('#product-stock').step=fractional?'0.001':'1';}
$('#product-sale-unit').addEventListener('change',updateSaleLabels);
let priceSettings=null;
function renderPriceSettings(){const visible=priceSettings?.showPrices===true;$('#show-prices').checked=visible;$('#show-prices').disabled=!priceSettings;$('#price-visibility-description').textContent=visible?'Os preços estão visíveis para os clientes.':'Os preços estão ocultos na loja, exceto as promoções autorizadas em destaque. Você continua vendo e editando os valores aqui.';}
async function loadPriceSettings(){try{priceSettings=(await request('/api/admin/settings')).settings;renderPriceSettings();}catch(error){$('#settings-feedback').textContent=error.message;}}
$('#show-prices').addEventListener('change',async e=>{const showPrices=e.target.checked;e.target.disabled=true;$('#settings-feedback').textContent='Salvando…';try{priceSettings=(await request('/api/admin/settings',{method:'PATCH',headers:{'Content-Type':'application/json'},body:JSON.stringify({showPrices,version:priceSettings.version})})).settings;$('#settings-feedback').textContent=showPrices?'Preços visíveis na loja.':'Preços ocultos na loja.';}catch(error){$('#settings-feedback').textContent=error.message;}finally{renderPriceSettings();}});
loadPriceSettings();

function clearReviewFilters(){selectedReviewSector='all';$('#review-type').value='all';$('#review-category').value='all';$('#admin-search').value='';resetListing();}
$('#review-sectors').addEventListener('click',e=>{const button=e.target.closest('[data-review-sector]');if(!button)return;selectedReviewSector=button.dataset.reviewSector;$('#review-category').value='all';resetListing();document.querySelector('[data-review-sector="'+selectedReviewSector+'"]').focus({preventScroll:true});});
$('#review-type').addEventListener('change',resetListing);
$('#review-category').addEventListener('change',resetListing);
$('#clear-review-filters').addEventListener('click',clearReviewFilters);

$('#download-database-backup')?.addEventListener('click',async e=>{
 const button=e.currentTarget,node=$('#backup-feedback');button.disabled=true;node.textContent='Preparando cópia do banco…';
 try{const r=await fetch('/api/admin/backup',{method:'POST',headers:{'Content-Type':'application/json'},body:'{}',credentials:'same-origin',cache:'no-store'});if(!r.ok){const error=await r.json();throw new Error(error.error||'Não foi possível baixar o backup.');}const blob=await r.blob(),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='simao-banco-'+new Date().toISOString().slice(0,10)+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),30000);node.textContent='Cópia do banco baixada. Guarde em local protegido: contém dados de clientes. As fotos são armazenadas separadamente.';}catch(error){node.textContent=error.message;}finally{button.disabled=false;}
});
