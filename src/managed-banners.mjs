import {escapeHtml as esc,money} from '../storefront/ui.mjs';
import {promotionFor} from '../storefront/promotions.mjs';
import {icon} from '../storefront/icons.mjs';
function rainInformation(b,products){
 const available=products.filter(p=>p.active!==false&&p.removedAt==null&&p.stock>0&&p.brand==='Plastcor'&&/capa de chuva/i.test(p.name));
 const variants=[['Amarela',/amarela/i],['Cristal',/cristal/i]].map(([label,pattern])=>{
  const sizes=[...new Set(available.filter(p=>pattern.test(p.name)).map(p=>p.name.match(/\b(GG|G|M|P)\b/i)?.[1]?.toUpperCase()).filter(Boolean))].sort((a,b)=>['P','M','G','GG'].indexOf(a)-['P','M','G','GG'].indexOf(b));
  return sizes.length?label+': '+sizes.join(' e '):null;
 }).filter(Boolean);
 return `<div class="managed-rain-information"><p class="managed-rain-brands">${esc(b.subtitle)}</p><dl class="managed-rain-options"><div><dt>Capas de chuva</dt><dd>${esc(variants.length?variants.join(' · '):'Consulte cores e tamanhos com a equipe.')}</dd></div><div><dt>Linha motoqueiro</dt><dd>Consulte modelos e tamanhos para você.</dd></div></dl><p class="managed-rain-guidance">Nossa equipe ajuda você a escolher.</p></div>`;
}
function weldingInformation(b,p,offer){
 const knownProduct=p?.id==='d5de5c7e-d27d-42e1-8dfa-a7cf83217bc4';
 const diameter=knownProduct?p.name.match(/\b6013\s*[-–]\s*(\d+(?:[.,]\d+)?)/i)?.[1]:null;
 const box=knownProduct?p.description?.match(/caixa\s*(?:fechada\s*(?:de\s*)?)?(\d+(?:[.,]\d+)?)\s*kg/i)?.[1]:null;
 const byKg=p?.saleUnit==='kg';
 const advertised=b.subtitle.match(/^(R\$\s*[\d.,]+)\s*\/\s*(kg|caixa)$/);
 const boxOffer=knownProduct&&advertised?.[2]==='caixa';
 // Only the confirmed unit-priced 5 kg box can replace an advertised box price.
 // Legacy kg prices and other package weights must never be relabeled as this box.
 const promotedBox=boxOffer&&offer&&p.saleUnit==='unit'&&Number(box?.replace(',','.'))===5&&Number.isInteger(p.price)&&p.price>0;
 const productOffer=offer&&(!boxOffer||promotedBox);
 const price=productOffer?money(p.price):advertised?advertised[1]:b.subtitle;
 const unit=promotedBox?'por caixa de 5 kg':productOffer?(byKg?'por kg':'por unidade'):advertised?advertised[2]==='caixa'?'por caixa'+(box?' de '+box.replace('.',',')+' kg':''):'por kg':'';
 const previous=promotedBox&&Number.isInteger(p.old)&&p.old>p.price?p.old:null;
 const discount=previous?Math.round((previous-p.price)/previous*100):0;
 const end=promotedBox&&Number.isFinite(offer.endsAt)&&offer.endsAt>0?new Date(offer.endsAt-1):null;
 const deadline=end?new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit'}).format(end)+', às '+new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(end).replace(':','h'):'';
 const formats=boxOffer?['Oferta online',box?'Caixa fechada de '+box.replace('.',',')+' kg':'Caixa fechada']:[byKg?'Venda por kg':null,box?'Caixa fechada de '+box.replace('.',',')+' kg':null].filter(Boolean);
 return `${diameter?`<p class="managed-welding-specification">Bitola <strong>${esc(diameter.replace('.',','))} mm</strong> <span aria-hidden="true">·</span> E6013</p>`:''}<div class="managed-price managed-welding-price${promotedBox?' managed-welding-price--sale':''}"><small>${esc(boxOffer?'Preço online':productOffer?offer.label:'Oferta em destaque')}${previous?` <del class="managed-welding-previous" aria-label="Preço anterior: ${esc(money(previous))}">${esc(money(previous))}</del>`:''}${discount?` <span class="managed-welding-discount">${discount}% OFF</span>`:''}</small><strong>${esc(price)}</strong>${unit?`<span>${esc(unit)}</span>`:''}${end?`<time class="managed-welding-deadline" datetime="${end.toISOString()}">Até ${deadline} · Brasília</time>`:''}</div>${formats.length?`<div class="managed-welding-formats" aria-label="Formas de venda">${formats.map(f=>`<span>${esc(f)}</span>`).join('')}</div><p class="managed-welding-guidance${boxOffer?' managed-store-only':''}">${boxOffer?'A granel: somente presencial na loja.':'Escolha a quantidade e monte seu orçamento.'}</p>`:''}`;
}
function blackFridayBanner(b,i,href,heading){
 const end=Number.isFinite(b.endsAt)&&b.endsAt>0?new Date(b.endsAt-1):null;
 const date=end?new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',day:'2-digit',month:'2-digit'}).format(end):'';
 const time=end?new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(end).replace(':','h'):'';
 return `<article class="managed-slide ${i===0?'is-active':''}" aria-hidden="${i!==0}" ${i?'inert':''}><div class="managed-banner managed-banner--black-friday"><picture aria-hidden="true">${b.mobileImageUrl?`<source media="(max-width:700px)" srcset="${esc(b.mobileImageUrl)}">`:''}<img src="${esc(b.imageUrl)}" alt="" decoding="async" ${i?'loading="lazy"':'fetchpriority="high"'}></picture><div class="managed-banner-content"><p class="managed-black-friday-kicker">BLACK DA SIMÃO</p><${heading}>${esc(b.title)}<span>${esc(b.highlight)}</span></${heading}><p class="managed-black-friday-scope">${esc(b.subtitle)}</p><div class="managed-black-friday-bottom"><a class="button primary" href="${esc(href)}">${esc(b.buttonText)}</a><div class="managed-black-friday-terms"><p class="managed-note">${esc(b.note)}</p>${end?`<p class="managed-black-friday-deadline"><time datetime="${end.toISOString()}">Até ${date}, às ${time}</time><span>Horário de Brasília</span></p>`:''}</div></div></div></div></article>`;
}
export function managedBanners(banners,products){
 if(!banners?.length)return '<h1 class="sr-only">Simão Ferramentas</h1>';
 const slides=banners.map((b,i)=>{const p=products.find(p=>p.id===b.productId),offer=p&&!p.pricesHidden?promotionFor(p):null,href=p?'/produto/'+p.id+'/':b.href,heading=i===0?'h1':'h2';
 const rainScene=!b.imageOnly&&b.imageUrl==='/assets/hero-capas-chuva-scene-desktop.webp';
 const weldingScene=!b.imageOnly&&b.imageUrl==='/assets/hero-eletrodo-welding-desktop.webp';
 if(!b.imageOnly&&b.id==='default-black-friday-banner-2026')return blackFridayBanner(b,i,href,heading);
 if(b.imageOnly){
  const description=[b.title,b.highlight,b.subtitle,b.buttonText,b.note].filter(Boolean).join(' ');
  return `<article class="managed-slide managed-slide--artwork ${i===0?'is-active':''}" aria-hidden="${i!==0}" ${i?'inert':''}><${heading} class="sr-only">${esc(b.title+' '+b.highlight)}</${heading}><a class="managed-artwork" href="${esc(href)}"><picture>${b.mobileImageUrl?`<source media="(max-width:700px)" srcset="${esc(b.mobileImageUrl)}">`:''}<img src="${esc(b.imageUrl)}" alt="${esc(description)}" decoding="async" ${i?'loading="lazy"':'fetchpriority="high"'}></picture></a></article>`;
 }
 return `<article class="managed-slide ${i===0?'is-active':''}" aria-hidden="${i!==0}" ${i?'inert':''}><div class="managed-banner ${rainScene?'managed-banner--rain':weldingScene?'managed-banner--welding':''}"><picture>${b.mobileImageUrl?`<source media="(max-width:700px)" srcset="${esc(b.mobileImageUrl)}">`:''}<img src="${esc(b.imageUrl)}" alt="${esc(b.title+' '+b.highlight)}" ${i?'loading="lazy"':'fetchpriority="high"'}></picture><div class="managed-banner-content"><span class="eyebrow">${rainScene?'PRONTO PARA A CHUVA':'QUEM FAZ, ESCOLHE SIMÃO.'}</span><${heading}>${esc(b.title)}<span>${esc(b.highlight)}</span></${heading}>${weldingScene?weldingInformation(b,p,offer):rainScene?rainInformation(b,products):`<p>${esc(b.subtitle)}</p>`}${!weldingScene&&offer?`<div class="managed-price"><small>${esc(offer.label)}</small><strong>${money(p.price)}</strong><span>por ${p.saleUnit==='m'?'metro':p.saleUnit==='kg'?'kg':'unidade'}</span></div><p class="managed-terms">${esc(offer.paymentText)}</p>`:''}<a class="button primary" href="${esc(href)}">${esc(b.buttonText)} ${icon('arrow')}</a><p class="managed-note">${esc(b.note)}</p></div></div></article>`;});
 const controls=slides.length>1?`<div class="managed-controls"><div class="managed-dots" role="group" aria-label="Escolher banner">${banners.map((b,i)=>`<button type="button" class="managed-dot ${i===0?'is-active':''}" data-banner-to="${i}" aria-pressed="${i===0}" aria-label="Mostrar banner ${i+1}: ${esc(b.title+' '+b.highlight)}"><span class="managed-dot-circle" aria-hidden="true"></span></button>`).join('')}</div><button type="button" class="managed-play" data-banner-play aria-pressed="false" aria-label="Pausar troca automática dos banners"><span class="managed-play-icon" aria-hidden="true"></span><span data-banner-play-label>Pausar</span></button><span class="sr-only" data-banner-status aria-live="off" aria-atomic="true">Banner 1 de ${slides.length}</span></div>`:'';
 return `<section class="managed-banners" aria-label="Destaques da loja" aria-roledescription="carrossel"><div class="managed-slides ${banners.some(b=>!b.imageOnly)?'managed-slides--with-text':''}">${slides.join('')}</div>${controls}</section>`;
}
