// Give department photos the full menu width, then open one category gallery.
export function initDepartmentMenu(dialog){
 const navigator=dialog?.querySelector('.department-navigator');
 if(!navigator)return{open(){}};
 const choices=[...navigator.querySelectorAll('[data-department]')];
 const panels=[...navigator.querySelectorAll('[data-department-panel]')];
 const search=dialog.querySelector('#department-menu-query'),results=dialog.querySelector('.department-search-results'),clear=dialog.querySelector('[data-clear-department-search]');
 const normalize=text=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const index=panels.flatMap(panel=>[...panel.querySelectorAll('.menu-category-card')].map(card=>({card,department:panel.querySelector('h3').textContent,group:card.closest('.menu-category-section')?.querySelector('h4')?.textContent||'',name:card.querySelector('strong').textContent})));
 let selected=null;
 function select(id,{focus=false}={}){
  const panel=panels.find(p=>p.dataset.departmentPanel===id);if(!panel)return;
  selected=id;navigator.classList.add('has-selection');
  for(const p of panels){p.hidden=p!==panel;if(p===panel)p.scrollTop=0;}
  for(const c of choices)c.setAttribute('aria-expanded',String(c.dataset.department===id));
  if(focus)panel.querySelector('h3').focus({preventScroll:true});
 }
 function overview({focus=false,reset=false}={}){
  navigator.classList.remove('has-selection');for(const p of panels)p.hidden=true;
  for(const c of choices)c.setAttribute('aria-expanded','false');
  if(reset)navigator.querySelector('.department-overview').scrollTop=0;
  if(focus)choices.find(c=>c.dataset.department===selected)?.focus();
 }
 navigator.classList.add('is-enhanced');
 function updateSearch(){
  const query=normalize(search.value),terms=query.split(/\s+/),direct=query?index.filter(item=>terms.every(term=>normalize(item.name).includes(term))):[];
  const found=direct.length?direct:query?index.filter(item=>terms.every(term=>normalize(item.name+' '+item.department+' '+item.group).includes(term))):[];
  navigator.hidden=!!query;results.hidden=!query;clear.hidden=!query;
  const grid=results.querySelector('[data-department-search-grid]');grid.replaceChildren();
  for(const item of found){const card=item.card.cloneNode(true),label=document.createElement('small');label.className='menu-result-department';label.textContent=item.department;card.querySelector('strong').after(label);grid.append(card);}
  results.querySelector('[data-department-search-status]').textContent=found.length?`${found.length} ${found.length===1?'categoria encontrada':'categorias encontradas'}`:'Nenhuma categoria encontrada. Tente outro nome ou use a busca de produtos da loja.';
 }
 if(search){search.closest('.department-search').hidden=false;search.addEventListener('input',updateSearch);clear.addEventListener('click',()=>{search.value='';updateSearch();search.focus();});}
 navigator.addEventListener('click',e=>{
  const choice=e.target.closest('[data-department]');
  if(choice&&!e.ctrlKey&&!e.metaKey&&!e.shiftKey&&!e.altKey&&e.button===0){e.preventDefault();select(choice.dataset.department,{focus:true});}
  if(e.target.closest('[data-department-back]'))overview({focus:true});
 });
 let opener=null,previousOverflow='';
 const triggers=[...document.querySelectorAll('[data-action="menu"]')];
 function open(trigger){
  if(dialog.open)return;
  opener=trigger;previousOverflow=document.body.style.overflow;
  if(search){search.value='';updateSearch();}overview({reset:true});
  dialog.showModal();document.body.style.overflow='hidden';
  for(const t of triggers)t.setAttribute('aria-expanded','true');
 }
 for(const trigger of triggers)trigger.addEventListener('click',event=>{
  if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey||event.button!==0)return;
  event.preventDefault();open(trigger);
 });
 dialog.querySelector('[data-menu-close]').addEventListener('click',()=>dialog.close());
 dialog.addEventListener('click',event=>{
  if(event.target!==dialog)return;
  const box=dialog.getBoundingClientRect();
  if(event.clientX<box.left||event.clientX>box.right||event.clientY<box.top||event.clientY>box.bottom)dialog.close();
 });
 dialog.addEventListener('close',()=>{
  document.body.style.overflow=previousOverflow;
  for(const t of triggers)t.setAttribute('aria-expanded','false');
  opener?.focus({preventScroll:true});
 });
 window.addEventListener('pageshow',()=>{if(dialog.open)dialog.close();});
 return{open};
}
