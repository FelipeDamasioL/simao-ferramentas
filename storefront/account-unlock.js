import {accountRequest} from './account-client.js';
const form=document.querySelector('#unlock-form');
if(form){
 const send=form.querySelector('[data-send-unlock]'),confirm=form.querySelector('[type=submit]'),feedback=form.querySelector('.customer-feedback');
 let busy=false;
 async function submit(action){
  if(busy)return;
  if(!form.elements.identifier.reportValidity())return;
  if(action==='unlock-confirm'&&!form.elements.code.reportValidity())return;
  busy=true;send.disabled=confirm.disabled=true;feedback.hidden=false;feedback.textContent='Aguarde…';
  try{
   const data={identifier:form.elements.identifier.value};
   if(action==='unlock-confirm')data.code=form.elements.code.value.trim();
   const result=await accountRequest(action,data);feedback.textContent=result.message;
   if(action==='unlock-confirm'){form.reset();send.hidden=confirm.hidden=true;form.querySelectorAll('input').forEach(input=>input.disabled=true);document.querySelector('#unlock-success').hidden=false;}
   else form.elements.code.focus();
  }catch(error){feedback.textContent=error.message;}
  finally{busy=false;send.disabled=confirm.disabled=false;}
 }
 send.addEventListener('click',()=>submit('unlock-request'));
 form.addEventListener('submit',event=>{event.preventDefault();submit('unlock-confirm');});
 window.addEventListener('pagehide',()=>form.reset());
}
