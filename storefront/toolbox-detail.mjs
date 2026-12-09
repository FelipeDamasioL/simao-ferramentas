import {breadcrumb,escapeHtml as esc,imageSource,priceMarkup} from './ui.mjs';
import {icon} from './icons.mjs';
import {availableProduct} from './babi-catalog.mjs';
import {toolboxKits} from './toolbox-kits.mjs';
import {toolboxCopy} from './toolbox-copy.mjs';

const image=p=>imageSource(p)||'/assets/product-placeholder.svg';
const copy=p=>toolboxCopy[p.sku]||{name:p.name,detail:'',purpose:'Ferramenta'};
export function toolboxDetail(p,{products=[]}={}){
 const definition=toolboxKits[p.sku],items=p.kitItems||[],complete=p.sku==='SIMAO-KIT-OFICINA';
 const label=definition?.label||p.kitVariant,box=items.find(i=>i.sku===definition?.skus[0])||items[0];
 const variants=Object.keys(toolboxKits).map(sku=>sku===p.sku?p:products.find(v=>v.sku===sku&&v.active!==false&&v.removedAt==null)).filter(Boolean);
 const available=availableProduct(p);
 const showcase=(complete?['L2-218210','L2-217971','L2-1024','L2-5949','L2-212781']:['L2-23748','L2-5949','L2-212781','L2-715','L2-216382']).map(sku=>items.find(i=>i.sku===sku)).filter(Boolean);
 const comparisonItems=[...new Map(variants.flatMap(v=>v.kitItems||[]).map(i=>[i.sku,i])).values()];
 return `<section class="container toolbox-page" data-toolbox-product="${esc(p.id)}">
  ${breadcrumb('Caixas montadas',[{name:'Caixas e organização',url:'/departamentos/armazenamento-e-organizacao/'}])}
  <div class="kit-layout">
   <div class="kit-gallery">
    <div class="kit-gallery-top"><span class="kit-kicker">UMA SELEÇÃO DA SIMÃO</span><span class="kit-count">${items.length} itens</span></div>
    <div class="kit-box-stage"><span class="kit-stage-label" aria-hidden="true">MEDIR. APERTAR. RESOLVER.</span><a href="${esc(image(box))}" target="_blank" rel="noopener" aria-label="Ampliar foto: ${esc(copy(box).name)}"><img src="${esc(image(box))}" alt="${esc(copy(box).name)}" width="560" height="340" fetchpriority="high"></a><div class="kit-box-caption"><strong>${esc(copy(box).name)}</strong><span>${complete?'Cinco gavetas · organização da bancada':'Com bandeja interna'}</span></div></div>
    <div class="kit-gallery-bottom"><div class="kit-mini-heading"><span>Ferramentas que acompanham</span><a href="#kit-contents-title">Ver todas</a></div><div class="kit-component-strip">${showcase.map(i=>`<a href="#kit-contents-title" title="${esc(copy(i).name)}"><img src="${esc(image(i))}" alt="${esc(copy(i).name)}" width="90" height="80"></a>`).join('')}</div></div>
    <p class="kit-photo-note">Fotos de referência dos componentes. A disposição dentro da caixa será conferida na montagem.</p>
   </div>
   <div class="kit-info">
    <p class="kit-kicker kit-gold">MANUTENÇÃO GERAL &amp; OFICINA</p>
    <h1>Caixa de ferramentas<br><span>montada pela Simão.</span></h1>
    <p class="kit-intro">Ferramentas escolhidas para trabalhar juntas. Escolha a base para seus reparos ou equipe melhor a sua bancada.</p>
    <div class="kit-picker"><p id="kit-picker-label">Escolha sua caixa</p><nav class="kit-variant-options" aria-labelledby="kit-picker-label">${variants.map(v=>`<a class="kit-variant${v.id===p.id?' is-selected':''}" data-toolbox-variant="${esc(v.id)}" href="/produto/${esc(v.id)}/"${v.id===p.id?' aria-current="true"':''}><span class="kit-choice-top"><strong>${esc(toolboxKits[v.sku].label)}</strong><span class="kit-choice-check" aria-hidden="true">${v.id===p.id?'✓':''}</span></span><span class="kit-choice-bottom">${v.kitItems?.length||0} itens<span>${availableProduct(v)?'Para orçamento':'Consulte a loja'}</span></span></a>`).join('')}</nav></div>
    <div class="kit-selected-summary"><p>${complete?'Mais medidas, catraca, soquetes e alicates para ampliar os serviços da sua bancada.':'As ferramentas de base para medir, apertar, cortar e resolver pequenos reparos.'}</p><div class="kit-tags">${(complete?['Caixa de 5 gavetas','Catraca e soquetes','Mais medidas']:['Caixa de 19″','Manutenção do dia a dia','Seleção essencial']).map(t=>`<span>${t}</span>`).join('')}</div></div>
    <div class="kit-price-box"><span class="kit-kicker">SEU KIT · ${esc(label.toUpperCase())}</span>${p.price===null||p.pricesHidden?'<p class="kit-price">Preço sob consulta</p>':priceMarkup(p)}<p class="kit-price-note">A equipe confirma o valor e a montagem do conjunto.<br>Uma unidade no carrinho corresponde a um kit completo.</p></div>
    ${available?`<div class="kit-purchase"><label for="detail-quantity">Quantidade<input id="detail-quantity" type="number" value="1" min="1" max="${Math.min(99,p.stock)}" step="1" inputmode="numeric"></label><button type="button" class="button primary" data-add="${esc(p.id)}">${icon('toolcart')} Adicionar ao orçamento</button></div>`:`<p class="kit-stock-note">${p.stock===0?'Sem estoque para montar este kit no momento.':'Consulte a disponibilidade com a equipe.'}</p><a class="button primary kit-contact" href="/atendimento/?produto=${esc(p.id)}">Falar com a loja</a>`}
    <a class="kit-cart-link" href="/carrinho/">Ver meu carrinho e escolher a loja</a>
    <a class="kit-contents-link" href="#kit-contents-title">Confira tudo que acompanha ${icon('chevron')}</a>
   </div>
  </div>
  <div class="kit-benefits"><div>${icon('toolcart')}<p><strong>Marcas da nossa loja</strong><span>Ferramentas selecionadas no nosso catálogo.</span></p></div><div>${icon('wrench')}<p><strong>Cada item tem uma função</strong><span>Uma composição para manutenção geral.</span></p></div><div>${icon('check')}<p><strong>Conteúdo transparente</strong><span>Confira marcas, medidas e quantidades.</span></p></div></div>
  <section class="kit-contents" aria-labelledby="kit-contents-title"><div class="kit-section-top"><div><span class="kit-kicker kit-gold">SEM SURPRESA NA HORA DE ABRIR</span><h2 id="kit-contents-title">O que vem na sua caixa</h2><p>${esc(label)} · uma unidade de cada item abaixo, incluindo a caixa.</p></div><span class="kit-section-count">${items.length} itens de catálogo</span></div>
   <div class="kit-items-grid">${items.map(i=>`<a class="toolbox-component" href="/produto/${esc(i.id)}/"><div class="kit-item-photo"><span class="kit-item-quantity">${i.quantity} un.</span><img src="${esc(image(i))}" alt="${esc(copy(i).name)}" loading="lazy" width="180" height="145"></div><div class="kit-item-body"><span class="kit-item-purpose">${esc(copy(i).purpose)}</span><h3>${esc(copy(i).name)}</h3><p>${esc(copy(i).detail)}</p><small>Cód. ${esc(i.sku)}</small></div></a>`).join('')}</div>
   <div class="kit-contents-total"><span>Uma unidade de cada item listado. Cada jogo conta como um item de catálogo.</span><strong>${items.length} itens · 1 kit</strong></div>
  </section>
  ${variants.length>1?`<section class="kit-compare" aria-labelledby="kit-compare-title"><div class="kit-section-top"><div><span class="kit-kicker kit-gold">DUAS COMPOSIÇÕES, UM SÓ LUGAR</span><h2 id="kit-compare-title">Qual caixa combina com o seu trabalho?</h2></div></div><div class="kit-comparison-wrap"><table><thead><tr><th scope="col">Conteúdo · 1 unidade de cada</th>${variants.map(v=>`<th scope="col">${esc(toolboxKits[v.sku].label)}</th>`).join('')}</tr></thead><tbody>${comparisonItems.map(i=>`<tr><th scope="row">${esc(copy(i).name)}</th>${variants.map(v=>`<td>${(v.kitItems||[]).some(x=>x.sku===i.sku)?'<span class="kit-included" aria-label="Incluído">✓</span>':'<span class="kit-excluded" aria-label="Não incluído">—</span>'}</td>`).join('')}</tr>`).join('')}</tbody></table></div><p class="kit-compare-note">A completa reúne os nove itens de uso da essencial, troca a caixa Stanley pela Marcon e acrescenta oito itens de catálogo.</p></section>`:''}
  <section class="kit-mounting"><div><span class="kit-kicker kit-gold">MONTADA PELA NOSSA EQUIPE</span><h2>Escolha a caixa.<br>A gente cuida da composição.</h2></div><div><p>São ferramentas de diferentes marcas, selecionadas pela Simão. Confira a composição acima e envie a caixa escolhida pelo carrinho de orçamento.</p><p>A montagem, o fechamento da caixa, o preço e a disponibilidade são confirmados pela equipe. O estoque é compartilhado com as ferramentas vendidas separadamente.</p><p class="kit-product-code">${esc(label)} · Código ${esc(p.sku)}</p></div></section>
 </section>`;
}
