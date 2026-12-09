import {conversionAnswer} from './measurement-guide.mjs';
import {answerBabi,babiSuggestions} from './babi-guide.mjs';
import {escapeHtml as esc,imageSource} from './ui.mjs';
import {icon} from './icons.mjs';
import {contactUrl,productUrl} from './products.mjs';

export function initMeasurementHelp({catalog={products:[]},refreshCatalog,onAdd,askBabi}={}){
 if(document.querySelector('#measure-helper')||document.body.dataset.page==='master-login')return;
 const root=document.createElement('div');root.id='measure-helper';root.className='measure-helper';
 const minimizedKey='simao.babi.minimized';
 const restoreVisibility=()=>{
  try{
   if(location.pathname==='/'||document.body.dataset.page==='home')sessionStorage.removeItem(minimizedKey);
   root.classList.toggle('is-minimized',sessionStorage.getItem(minimizedKey)==='1');
  }catch{}
 };
 const minimize=()=>{root.classList.add('is-minimized');try{sessionStorage.setItem(minimizedKey,'1');}catch{}};
 restoreVisibility();
 window.addEventListener('pageshow',restoreVisibility);
 root.innerHTML=`<div class="measure-launcher" id="measure-launcher"><button type="button" class="measure-launch" aria-label="Abrir ajuda com medidas" aria-controls="measure-panel" aria-expanded="false"><span class="measure-mini" aria-hidden="true">${icon('chat')}</span><span class="measure-bubble">Dúvida na medida?<strong>Eu te ajudo!</strong></span><img src="/assets/avatar-simao.png" width="164" height="150" alt="" decoding="async"></button><button type="button" class="measure-dismiss" aria-label="Minimizar Babi" title="Minimizar Babi">${icon('close')}</button></div>
 <section id="measure-panel" class="measure-panel" popover="auto" role="dialog" aria-labelledby="measure-title"><header class="measure-heading"><span class="measure-portrait" aria-hidden="true"></span><div><h2 id="measure-title">Ajuda da Babi</h2><p>Medidas, chaves e roscas</p></div><button type="button" class="measure-close" aria-label="Fechar ajuda">${icon('close')}</button></header><div class="measure-conversation" role="log" aria-label="Conversa sobre medidas" aria-live="polite" aria-relevant="additions"></div><div class="measure-suggestions" aria-label="Perguntas sugeridas"></div>
 <details class="measure-calculator"><summary>Prefere usar a calculadora?</summary><form id="measure-convert-form"><div class="measure-convert-fields"><label>Medida<input name="value" type="text" inputmode="text" placeholder="Ex.: 11 ou 7/16" maxlength="30" required></label><label>Unidade<select name="unit"><option value="mm">Milímetros (mm)</option><option value="cm">Centímetros (cm)</option><option value="in">Polegadas (″)</option></select></label></div><button type="submit">Converter medida ${icon('arrow')}</button></form></details>
 <form class="measure-question-form"><label for="measure-question">O que você quer conferir?</label><div><textarea id="measure-question" name="question" rows="2" maxlength="500" placeholder="Ex.: quantos mm tem 3/8?" required></textarea><button type="submit" aria-label="Enviar pergunta">${icon('arrow')}</button></div></form><footer class="measure-panel-footer"><a class="measure-store-link" href="${esc(contactUrl(document.body.dataset.product||new URLSearchParams(location.search).get('produto')))}">Conferir a peça com um vendedor ${icon('chat')}</a><details><summary>Sobre as orientações</summary><p>Ajuda baseada em tabelas de referência e nas medidas que você informa. A norma e o modelo da peça podem mudar o encaixe.</p><a href="https://boltdepot.com/Fastener-Information/Bolts/Metric-Bolt-Head-Size" target="_blank" rel="noopener noreferrer">Referência de chaves (nova aba)</a><a href="https://boltdepot.com/Fastener-Information/Measuring/US-TPI" target="_blank" rel="noopener noreferrer">Referência de roscas (nova aba)</a></details></footer></section>`;
 document.body.append(root);
 const launcher=root.querySelector('.measure-launcher'),launch=root.querySelector('.measure-launch'),panel=root.querySelector('#measure-panel'),log=root.querySelector('.measure-conversation'),suggestions=root.querySelector('.measure-suggestions'),input=root.querySelector('#measure-question');
 let state={},busy=false,liveCatalog=catalog;
 // Context stays in this tab; queries go only to the store's own rules-based endpoint.
 launch.setAttribute('aria-label','Conversar com a Babi');
 root.querySelector('.measure-bubble').innerHTML='Precisa de uma mão?<strong>Fale com a Babi!</strong>';
 root.querySelector('.measure-heading p').textContent='Produtos, aplicações e medidas';
 log.setAttribute('aria-label','Conversa com a Babi');
 input.placeholder='Ex.: qual cola usar para vedar o box?';
 root.querySelector('.measure-panel-footer details p').textContent='Respostas baseadas no catálogo e em referências técnicas. A Babi pergunta antes de adicionar ao carrinho. A equipe confirma preço, compatibilidade e disponibilidade; o carrinho não reserva estoque.';
 const add=(text,user=false)=>{const message=document.createElement('div');message.className='measure-message '+(user?'from-user':'from-helper');const name=document.createElement('span');name.className='measure-message-name';name.textContent=user?'Você':'Babi';const content=document.createElement('p');content.textContent=text;message.append(name,content);log.append(message);while(log.children.length>30)log.firstElementChild.remove();message.scrollIntoView({block:'nearest'});return message;};
 const showSuggestions=items=>{suggestions.innerHTML=(items||[]).map(text=>`<button type="button" data-measure-question="${esc(text)}">${esc(text)}</button>`).join('');};
 const showAnswer=answer=>{
  state=answer.state??state;const message=add(answer.text);
  if(answer.products?.length){const cards=document.createElement('div');cards.className='babi-products';cards.innerHTML=answer.products.map((p,i)=>`<article class="babi-product"><a href="${productUrl(p.id)}"><img src="${esc(imageSource(p))}" alt="" loading="lazy" width="48" height="48"><strong>${i+1}. ${esc(p.name)}</strong></a><small>${esc(p.sku)} · ${esc(p.unit||'Unidade')} · ${p.price==null?'Preço sob consulta':(p.price/100).toLocaleString('pt-BR',{style:'currency',currency:'BRL'})}</small><div class="babi-product-actions"><button type="button" class="babi-detail" data-babi-question="Detalhes do item ${i+1}">Ver detalhes</button><button type="button" data-babi-question="Adicionar item ${i+1}">Escolher este item</button></div></article>`).join('');message.append(cards);}
  if(answer.comparison){const comparison=document.createElement('div');comparison.className='babi-comparison';comparison.tabIndex=0;comparison.setAttribute('role','region');comparison.setAttribute('aria-label','Comparação de produtos');comparison.innerHTML=`<table><caption>Comparação dos itens acima</caption><thead><tr><th scope="col">Característica</th>${answer.comparison.products.map((p,i)=>`<th scope="col">Item ${i+1}</th>`).join('')}</tr></thead><tbody>${answer.comparison.rows.map(row=>`<tr><th scope="row">${esc(row.label)}</th>${row.values.map(v=>`<td>${esc(v)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;message.append(comparison);}
  for(const link of answer.links||[]){const a=document.createElement('a');a.className='babi-answer-link';a.textContent=link.label;a.href=link.href;message.append(a);}
  if(answer.source){const a=document.createElement('a');a.className='babi-answer-link';a.textContent='Consultar orientação do fabricante ↗';a.href=answer.source;a.target='_blank';a.rel='noopener noreferrer';message.append(a);}
  showSuggestions(answer.suggestions);if(answer.calculator)root.querySelector('.measure-calculator').open=true;
  message.scrollIntoView({block:'nearest'});
 };
 const ask=async text=>{
  const question=text.trim().slice(0,500);if(!question||busy)return;
  busy=true;add(question,true);input.value='';input.setAttribute('aria-busy','true');root.querySelector('.measure-question-form button').disabled=true;suggestions.replaceChildren();
  try{
   if(!askBabi&&refreshCatalog)liveCatalog=await refreshCatalog();
   const answer=askBabi?await askBabi(question,state):answerBabi(question,liveCatalog,state);
   // Consume a confirmation once, even if the network or cart write fails.
   state=answer.state;
   if(answer.action?.type==='add'){
    if(!onAdd)throw Error('O carrinho está indisponível agora. Tente novamente.');
    await onAdd(answer.action.id,answer.action.quantity);
    answer.text='Adicionado ao seu carrinho de orçamento! Você pode conferir a lista e pedir os preços à loja.';
    answer.links=[{label:'Ver meu carrinho',href:'/carrinho/'}];answer.suggestions=['Ver meu carrinho','Tem chave Phillips?'];
   }
   showAnswer(answer);
  }catch(error){state={...state,pendingAdd:null};add(error.message||'Não consegui conferir o catálogo agora. Tente novamente em instantes.');showSuggestions(['Tem chave Phillips?','Falar com um vendedor']);}
  finally{busy=false;input.removeAttribute('aria-busy');root.querySelector('.measure-question-form button').disabled=false;}
 };
 const show=()=>{launcher.hidden=false;if(!panel.matches(':popover-open'))panel.showPopover();input.focus({preventScroll:true});};
 launch.addEventListener('click',()=>panel.matches(':popover-open')?panel.hidePopover():show());
 panel.addEventListener('toggle',e=>{launch.setAttribute('aria-expanded',String(e.newState==='open'));root.classList.toggle('is-open',e.newState==='open');if(e.newState==='closed')minimize();});
 root.querySelector('.measure-close').addEventListener('click',()=>{panel.hidePopover();launch.focus({preventScroll:true});});
 root.querySelector('.measure-dismiss').addEventListener('click',()=>{if(panel.matches(':popover-open'))panel.hidePopover();minimize();launch.focus({preventScroll:true});});
 document.querySelectorAll('[data-open-measure-help]').forEach(button=>{button.hidden=false;button.addEventListener('click',show);});
 suggestions.addEventListener('click',e=>{const button=e.target.closest('[data-measure-question]');if(button)ask(button.dataset.measureQuestion);});
 log.addEventListener('click',e=>{const button=e.target.closest('[data-babi-question]');if(button){const message=button.closest('.measure-message');if(message!==log.lastElementChild){add('Para evitar trocar um item, refaça a busca ou escolha uma opção da última resposta.');return;}ask(button.dataset.babiQuestion);}});
 root.querySelector('.measure-question-form').addEventListener('submit',e=>{e.preventDefault();ask(input.value);});
 input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();ask(input.value);}});
 root.querySelector('#measure-convert-form').addEventListener('submit',e=>{e.preventDefault();if(busy)return;const data=new FormData(e.target);add(`${data.get('value')} ${data.get('unit')==='in'?'polegada(s)':data.get('unit')}`,true);const answer=conversionAnswer(data.get('value'),data.get('unit'));showAnswer({...answer,state:{measurement:answer.pending||null}});e.target.closest('details').open=false;});
 add('Olá! Sou a Babi. Posso buscar produtos da loja, comparar opções, ajudar com aplicações e medidas e montar seu carrinho de orçamento. O que você precisa?');
 showSuggestions(babiSuggestions);
}
