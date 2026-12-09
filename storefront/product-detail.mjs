import {minQuantity,lineTotal,quantityText,isFractional,isLength,saleUnitLabel,quantityLabel,defaultQuantity} from './quantities.mjs';
import {breadcrumb,priceMarkup,escapeHtml as esc,imageSource} from './ui.mjs';
import {icon} from './icons.mjs';
import {categoryUrl} from './products.mjs';
import {availableProduct} from './babi-catalog.mjs';
import {productContacts} from './store-contact.mjs';
import {promotionFor} from './promotions.mjs';
import {categoryTrail,departmentUrl} from './category-tree.mjs';
import {categoryViewById,navigationCategory,navigationCategoryLabel} from './category-views.mjs';
import {toolboxDetail} from './toolbox-detail.mjs';
export function productDetail(p,{categories=[],products=[]}={}){
 if(p.kitItems?.length)return toolboxDetail(p,{products});
 const view=categoryViewById.get(navigationCategory(p)),categoryLink=view?departmentUrl(view.id):categoryUrl(p.category),categoryName=navigationCategoryLabel(p);
 const promotion=!p.pricesHidden&&promotionFor(p),available=availableProduct(p),photo=imageSource(p),hasPhoto=!photo.includes('product-placeholder');
 const description=String(p.description||'').split(/\n+/).filter(line=>line.trim()).map(line=>`<p>${esc(line)}</p>`).join('');
 const specs=[...(p.brand?[['Marca',`<a href="/buscar/?q=${encodeURIComponent(p.brand)}">${esc(p.brand)}</a>`]]:[]),['Código',esc(p.sku||'—')],['Categoria',`<a href="${categoryLink}">${esc(categoryName)}</a>`],['Apresentação',esc(p.unit)],...(isFractional(p)?[['Venda',esc(saleUnitLabel(p))]]:[])];
 return `<section class="container product-page product-detail-view">${breadcrumb(p.name,[...categoryTrail(view?.id||p.category,categories),{name:categoryName,url:categoryLink}])}<div class="product-page-grid">
  <div class="product-visual"><div class="product-gallery"><div class="gallery-heading"><span class="detail-gallery-tag ${promotion?'is-offer':''}">${promotion?'OFERTA EM DESTAQUE':'SIMÃO FERRAMENTAS'}</span><button type="button" class="product-save" data-favorite="${esc(p.id)}" aria-label="Salvar nos favoritos: ${esc(p.name)}" aria-pressed="false">${icon('heart')}</button></div>
   ${hasPhoto?`<a class="product-image-open" href="${esc(photo)}" target="_blank" rel="noopener noreferrer" aria-label="Ampliar foto de ${esc(p.name)} (nova aba)">`: '<div class="product-image-open">'}<img src="${esc(photo)}" alt="${esc(p.name)}" width="600" height="600" fetchpriority="high">${hasPhoto?'</a>':'</div>'}
   <div class="gallery-caption">${p.demo!==false||p.imageIllustrative?'<span class="gallery-demo">Imagem ilustrativa · Confira as medidas na descrição</span>':'<span></span>'}${hasPhoto?`<span class="gallery-zoom-hint">${icon('search')} Toque na foto para ampliar</span>`:''}</div></div><div class="gallery-product-id"><strong>${esc(p.brand||p.categoryLabel)}</strong><span>Cód. ${esc(p.sku||'—')}</span></div></div>
  <div class="product-information"><a class="eyebrow" href="${categoryLink}">${esc(categoryName)}</a><h1>${esc(p.name)}</h1><div class="detail-meta"><span class="product-unit">${isFractional(p)?'Venda '+saleUnitLabel(p)+' · ':''}${esc(p.unit)}</span><span class="detail-availability ${available?'is-available':''}">${available?icon('check'):''}${available?'Disponível para orçamento':p.stock===0?'Sem estoque no momento':'Consulte a disponibilidade'}</span></div>
   <div class="detail-quote-box ${promotion?'has-promotion':''}"><p class="detail-quote-eyebrow">${promotion?'PREÇO ESPECIAL NA SIMÃO':'SEU ORÇAMENTO COMEÇA AQUI'}</p>${priceMarkup(p,{showPromotionTerms:false})}${promotion&&(promotion.paymentText||promotion.deliveryText)?`<dl class="detail-offer-terms">${promotion.paymentText?`<div><dt>Pagamento</dt><dd>${esc(promotion.paymentText)}</dd></div>`:''}${promotion.deliveryText?`<div><dt>${icon('pin')} Entrega</dt><dd>${esc(promotion.deliveryText)}</dd></div>`:''}</dl>`:''}${quoteControls(p)}<p class="product-preview-note">${icon('chat')}<span>Adicione os itens ao carrinho e escolha a loja para receber seu orçamento pelo WhatsApp.</span></p></div>
   <details class="detail-help"><summary>${icon('chat')} Precisa de ajuda com este produto? ${icon('chevron')}</summary>${productContacts(p)}</details></div></div>
  <div class="product-details-grid"><section class="product-description-panel" aria-labelledby="product-description-title"><span class="eyebrow">CONHEÇA O PRODUTO</span><h2 id="product-description-title">Descrição</h2><div class="detail-description">${description||'<p>Consulte os detalhes e a aplicação deste produto com a nossa equipe.</p>'}</div></section><section class="product-spec" aria-labelledby="product-spec-title"><h2 id="product-spec-title">Informações do produto</h2><dl>${specs.map(([label,value])=>`<div><dt>${label}</dt><dd>${value}</dd></div>`).join('')}</dl></section></div><a href="${categoryLink}" class="text-link product-back-category">Ver mais em ${esc(categoryName)} ${icon('arrow')}</a></section>`;
}


function quoteControls(p){
 if(!availableProduct(p))return '';
 const q=defaultQuantity(p),priced=p.price!==null&&!p.pricesHidden;
 return `<div class="purchase-controls quote-controls"><label for="detail-quantity">${quantityLabel(p)}<input id="detail-quantity" type="number" min="${minQuantity(p)}" step="${isFractional(p)?0.001:1}" max="${Math.min(99,p.stock)}" value="${q}" inputmode="${isFractional(p)?'decimal':'numeric'}"></label><button type="button" class="button primary" data-add="${esc(p.id)}">${icon('toolcart')} Adicionar ao orçamento</button></div>${isFractional(p)?`<p class="weight-summary" id="weight-summary" role="status">${quantityText(q,p)}${priced?' · Total: '+(lineTotal(p,q)/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'}):' · Preço confirmado pela loja'}</p><small class="weight-help">${isLength(p)?'Informe o comprimento em metros: 0,5 = 50 cm; 1,5 = 1 metro e 50 cm.':'A partir de 100 g. Informe o peso em kg: 0,1 = 100 g; 0,5 = 500 g.'}</small>`:''}<a class="text-link quote-view-cart" href="/carrinho/">Ver meu carrinho e escolher a loja ${icon('arrow')}</a>`;
}
