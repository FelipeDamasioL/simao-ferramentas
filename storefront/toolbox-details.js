import {toolboxDetail} from './toolbox-detail.mjs';

export function initToolboxDetails({products,onRender=()=>{}}){
 if(!document.querySelector('.toolbox-page'))return;
 function select(id,{push=false,focus=false}={}){
  const p=products.find(p=>p.id===id&&p.kitItems?.length&&p.active!==false&&p.removedAt==null);
  const root=document.querySelector('.toolbox-page');if(!p||!root)return false;
  root.outerHTML=toolboxDetail(p,{products});document.body.dataset.product=p.id;
  document.title=p.name+' | Simão Ferramentas';
  if(push)history.pushState(null,'','/produto/'+encodeURIComponent(p.id)+'/');
  onRender();
  if(focus)document.querySelector('.kit-variant[aria-current="true"]')?.focus({preventScroll:true});
  return true;
 }
 document.addEventListener('click',event=>{
  const link=event.target.closest('[data-toolbox-variant]');
  if(!link||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
  if(link.dataset.toolboxVariant===document.body.dataset.product){event.preventDefault();return;}
  if(select(link.dataset.toolboxVariant,{push:true,focus:true}))event.preventDefault();
 });
 window.addEventListener('popstate',()=>{
  const match=location.pathname.match(/^\/produto\/([^/]+)\/?$/);
  if(match)select(decodeURIComponent(match[1]));
 });
}
