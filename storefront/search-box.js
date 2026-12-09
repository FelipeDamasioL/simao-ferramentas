import {isFractional,quantitySymbol} from './quantities.mjs';
import {searchProducts} from './search.mjs';
import {escapeHtml as esc,imageSource,money} from './ui.mjs';
import {productUrl} from './products.mjs';
export function initSearchBox(products,{search}={}){
 const form=document.querySelector('#search-form'),input=form?.querySelector('#search'),popup=form?.querySelector('#search-popup'),list=form?.querySelector('#search-suggestions'),all=form?.querySelector('#search-all'),status=form?.querySelector('#search-status');
 if(!input||!popup)return;
 let active=-1,rows=[],timer,controller,sequence=0;
 function close(){clearTimeout(timer);controller?.abort();sequence++;popup.hidden=true;input.setAttribute('aria-expanded','false');input.removeAttribute('aria-activedescendant');active=-1;}
 function select(index){active=index;list.querySelectorAll('[role="option"]').forEach((el,i)=>el.setAttribute('aria-selected',String(i===active)));if(active>=0)input.setAttribute('aria-activedescendant',`search-option-${active}`);else input.removeAttribute('aria-activedescendant');}
 async function render(){
  const query=input.value.trim();if(query.length<2){close();status.textContent='';return;}
  controller?.abort();controller=new AbortController();const current=++sequence;let result;
  try{status.textContent='Buscando produtos…';result=search?await search(query,controller.signal):{items:searchProducts(products,query)};}
  catch(error){if(current===sequence&&error.name!=='AbortError'){close();status.textContent='Não foi possível carregar sugestões. Pressione Enter para buscar.';}return;}
  if(current!==sequence||input.value.trim()!==query)return;
  const found=result.items,total=result.total??found.length;rows=found.slice(0,5);active=-1;input.removeAttribute('aria-activedescendant');
  list.innerHTML=rows.map((p,i)=>`<a class="search-option" id="search-option-${i}" role="option" aria-selected="false" href="${productUrl(p.id)}"><img src="${esc(imageSource(p))}" alt="" width="44" height="44"><span><strong>${esc(p.name)}</strong><small>${esc([p.brand,p.categoryLabel].filter(Boolean).join(' · '))}</small></span><b>${p.pricesHidden?'Consulte a loja':p.price===null?'Sob consulta':money(p.price)+(isFractional(p)?' / '+quantitySymbol(p):'')}</b></a>`).join('');
  form.querySelector('.suggestion-heading').textContent=total?'PRODUTOS ENCONTRADOS':'NENHUM PRODUTO ENCONTRADO';
  all.href='/buscar/?q='+encodeURIComponent(query);all.textContent=total?`Ver todos os resultados (${total})`:'Abrir busca completa';
  popup.hidden=false;input.setAttribute('aria-expanded','true');status.textContent=`${total} ${total===1?'produto encontrado':'produtos encontrados'}.`;
 }
 input.addEventListener('input',()=>{close();timer=setTimeout(render,250);});input.addEventListener('focus',render);
 // Keep focus on the combobox until the link's native click runs. Some browsers
 // blur to the page before clicking an option, which otherwise hides the link.
 popup.addEventListener('pointerdown',e=>{
  if(e.button===0&&e.target.closest('a[href]'))e.preventDefault();
 });
 input.addEventListener('keydown',e=>{
  if(e.key==='Escape'){close();return;}
  if(e.key==='ArrowDown'||e.key==='ArrowUp'){if(popup.hidden)render();if(!rows.length||popup.hidden)return;e.preventDefault();select(active<0?(e.key==='ArrowDown'?0:rows.length-1):(active+(e.key==='ArrowDown'?1:-1)+rows.length)%rows.length);}
  if(e.key==='Enter'&&!popup.hidden&&active>=0){e.preventDefault();location.assign(productUrl(rows[active].id));}
 });
 form.addEventListener('focusout',()=>queueMicrotask(()=>{if(!form.contains(document.activeElement))close();}));
 document.addEventListener('pointerdown',e=>{if(!form.contains(e.target))close();});
 form.addEventListener('submit',close);window.addEventListener('pageshow',close);
}
