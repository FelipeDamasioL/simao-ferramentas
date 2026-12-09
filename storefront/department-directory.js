// Categories use normal page links; filtering never traps focus or page scrolling.
export function initDepartmentDirectory(){
 const directory=document.querySelector('.department-directory');if(!directory)return;
 const search=directory.querySelector('#department-query'),results=directory.querySelector('[data-department-results]'),overview=directory.querySelector('[data-department-overview]'),clear=directory.querySelector('[data-clear-department-search]'),grid=directory.querySelector('[data-department-search-grid]');
 const normalize=text=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
 const index=[...directory.querySelector('#department-search-index').content.querySelectorAll('.category-browser-grid>a')].map(card=>({card,name:normalize(card.querySelector('strong').textContent),context:normalize(card.dataset.categoryContext)}));
 function update(){
  const query=normalize(search.value),terms=query.split(/\s+/),direct=query?index.filter(item=>terms.every(term=>item.name.includes(term))):[];
  const found=direct.length?direct:query?index.filter(item=>terms.every(term=>(item.name+' '+item.context).includes(term))):[];
  overview.hidden=!!query;results.hidden=!query;clear.hidden=!query;
  grid.replaceChildren(...found.map(item=>item.card.cloneNode(true)));
  directory.querySelector('[data-department-search-status]').textContent=found.length?`${found.length} ${found.length===1?'categoria encontrada':'categorias encontradas'}`:'Nenhuma categoria encontrada. Tente outro nome ou use a busca de produtos no topo da página.';
 }
 search.closest('.directory-search').hidden=false;
 search.addEventListener('input',update);
 clear.addEventListener('click',()=>{search.value='';update();search.focus();});
 window.addEventListener('pageshow',update);
 update();
}
