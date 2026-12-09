import {accountRequest,getSession,logout,showUnlockLink} from './account-client.js';
import {icon} from './icons.mjs';
const $=s=>document.querySelector(s);
const profileNames=['type','name','document','tradeName','stateRegistration','contactName','phone','postalCode','street','number','complement','district','city','state'];
function setType(form){const pj=form.elements.type.value==='PJ';form.querySelector('[data-name-label]').textContent=pj?'Razão social':'Nome completo';form.querySelector('[data-document-label]').textContent=pj?'CNPJ':'CPF';const doc=form.elements.document;doc.inputMode=pj?'text':'numeric';doc.placeholder=pj?'00.000.000/0000-00':'000.000.000-00';form.querySelector('.company-fields').hidden=!pj;for(const name of ['tradeName','stateRegistration','contactName']){form.elements[name].disabled=!pj;form.elements[name].required=pj&&name!=='tradeName';}form.elements.name.autocomplete=pj?'organization':'name';}
function profile(form){const data=new FormData(form);return Object.fromEntries(profileNames.map(name=>[name,data.get(name)||'']));}
function feedback(form,message){const node=form.querySelector('.customer-feedback');node.textContent=message;node.hidden=!message;}
function validatePasswords(form){const confirmation=form.elements.confirmPassword;if(confirmation){confirmation.setCustomValidity(confirmation.value===form.elements.password.value?'':'As senhas precisam ser iguais.');return confirmation.reportValidity();}return true;}
function handleForm(id,action,build,onSuccess){const form=$(id);if(!form)return;form.addEventListener('submit',async e=>{e.preventDefault();if(!validatePasswords(form)||!form.reportValidity()||form.dataset.busy)return;const button=form.querySelector('[type=submit]'),label=button.innerHTML;form.dataset.busy='true';button.disabled=true;button.textContent='Aguarde…';feedback(form,'');try{const result=await accountRequest(action,build(form));onSuccess(result,form);}catch(error){feedback(form,error.message);showUnlockLink(form.querySelector('.customer-feedback'),error);if(action==='master-login')form.elements.password.value='';}finally{delete form.dataset.busy;button.disabled=false;button.innerHTML=label;}});form.addEventListener('input',()=>{if(form.elements.confirmPassword)form.elements.confirmPassword.setCustomValidity('');feedback(form,'');});}
function showRecovery(result,form,{created=false,login=false}={}){
 form.reset();form.hidden=true;$('#recovery-options')?.setAttribute('hidden','');const panel=$('#recovery-result');panel.hidden=false;$('#recovery-title').textContent=created?'Sua conta está pronta.':'Senha atualizada.';$('#recovery-message').textContent=created?(result.emailSent?'Enviamos um link para confirmar seu e-mail. Seu cadastro já está salvo.':'Seu cadastro está salvo. Guarde o código abaixo para recuperar seu acesso.'):'O código anterior não funciona mais. Guarde este novo código.';$('#recovery-code').textContent=result.recoveryCode;$('#recovery-continue').textContent=login?'Entrar com a nova senha':'Ir para minha conta';panel.focus();panel.scrollIntoView({block:'center',behavior:'smooth'});
}
document.querySelectorAll('.customer-form').forEach(form=>{
 if(form.elements.type){setType(form);form.querySelectorAll('[name=type]').forEach(r=>r.addEventListener('change',()=>setType(form)));}
 form.addEventListener('click',e=>{const button=e.target.closest('[data-reveal]');if(!button)return;const input=form.elements[button.dataset.reveal],visible=input.type==='password';input.type=visible?'text':'password';button.setAttribute('aria-pressed',String(visible));button.innerHTML=icon(visible?'eyeoff':'eye');button.setAttribute('aria-label',visible?'Ocultar senha':'Mostrar senha');});
});
handleForm('#register-form','register',form=>({email:form.elements.email.value,password:form.elements.password.value,profile:profile(form)}),(r,f)=>showRecovery(r,f,{created:true}));
handleForm('#master-login-form','master-login',form=>({identifier:form.elements.identifier.value,password:form.elements.password.value}),(result,form)=>{form.reset();showMasterStep('code');$('#master-status').textContent=result.message;});
handleForm('#master-code-form','master-confirm',form=>({code:form.elements.code.value.trim()}),(result,form)=>{form.reset();if(result.mustChangePassword){showMasterStep('password');$('#master-status').textContent='E-mail confirmado. Atualize sua senha para liberar o painel.';}else location.assign('/admin/');});
handleForm('#master-password-form','master-password',form=>({currentPassword:form.elements.currentPassword.value,password:form.elements.password.value}),(result,form)=>{form.reset();location.assign('/acesso-master/?atualizada=1');});
function showMasterStep(step){for(const name of ['login','code','password'])$('#master-'+name+'-form').hidden=name!==step;$('#master-'+step+'-form input')?.focus();}
if($('#master-login-form')){
 const params=new URLSearchParams(location.search);
 if(params.has('codigo'))showMasterStep('code');
 if(params.has('atualizada'))$('#master-status').textContent='Senha atualizada. Entre com sua nova senha para receber o código.';
 getSession().then(s=>{if(s.master&&(s.user.mustChangePassword||params.has('senha'))){showMasterStep('password');$('#master-status').textContent=s.user.mustChangePassword?'Confirmação concluída. Crie uma senha nova antes de acessar o painel.':'Para trocar a senha, seu código de acesso deve ter sido confirmado nos últimos 10 minutos.';}}).catch(()=>{});
}
handleForm('#profile-form','profile',profile,(r,f)=>{feedback(f,'Alterações salvas.');$('#account-name').textContent=r.profile.name;$('#account-kind').textContent=r.profile.type==='PJ'?'PESSOA JURÍDICA':'PESSOA FÍSICA';});
handleForm('#password-form','password',form=>({currentPassword:form.elements.currentPassword.value,password:form.elements.password.value}),showRecovery);
handleForm('#recover-email-form','recover-request',form=>({email:form.elements.email.value}),(r,f)=>feedback(f,r.message));
handleForm('#recover-code-form','recover',form=>({email:form.elements.email.value,code:form.elements.code.value.trim(),password:form.elements.password.value}),(r,f)=>showRecovery(r,f,{login:true}));
let linkToken=new URLSearchParams(location.hash.slice(1)).get('token')||'';
if(location.hash&&['recover','verify'].includes(document.body.dataset.page))history.replaceState(null,'',location.pathname);
if(linkToken&&$('#reset-form')){$('#recovery-options').hidden=true;$('#reset-form').hidden=false;}
handleForm('#reset-form','reset',form=>({token:linkToken,password:form.elements.password.value}),(r,f)=>{linkToken='';showRecovery(r,f,{login:true});});
handleForm('#verify-form','verify',()=>({token:linkToken}),(r,f)=>{linkToken='';feedback(f,r.message);f.querySelector('button[type=submit]').hidden=true;});
$('#copy-recovery')?.addEventListener('click',async()=>{try{await navigator.clipboard.writeText($('#recovery-code').textContent);$('#recovery-copy-status').textContent='Código copiado. Guarde em um lugar seguro.';}catch{$('#recovery-copy-status').textContent='Selecione o código acima e copie para um lugar seguro.';}});
document.querySelectorAll('[data-account-logout]').forEach(button=>button.addEventListener('click',async()=>{button.disabled=true;try{await logout();}catch(error){button.disabled=false;$('#account-greeting').textContent=error.message;}}));
if(document.body.dataset.page==='account'){
 (async()=>{try{
  const session=await getSession();$('#account-loading').hidden=true;
  if(!session.user){$('#account-guest').hidden=false;return;}
  $('[data-account-logout]').hidden=false;
  if(session.master){$('#account-master').hidden=false;return;}
  if(session.user.mustChangePassword){$('#account-customer').hidden=false;$('#account-customer').classList.add('temporary-password-mode');const note=document.createElement('p');note.className='temporary-password-message';note.textContent='Sua senha foi redefinida pela loja. Informe a senha temporária e escolha uma nova senha para continuar.';$('#password-form').before(note);$('#password-form').closest('details')?.setAttribute('open','');$('#password-form').scrollIntoView({block:'center'});return;}
  const data=await accountRequest('profile');const form=$('#profile-form');
  for(const name of profileNames)form.elements[name].value=data.profile[name]||'';setType(form);
  $('#account-name').textContent=data.profile.name;$('#account-kind').textContent=data.profile.type==='PJ'?'PESSOA JURÍDICA':'PESSOA FÍSICA';$('#account-email').textContent=data.email;$('#email-state').textContent=data.emailVerified?'E-mail confirmado':'E-mail ainda não confirmado';$('#verify-email').hidden=data.emailVerified||!session.emailEnabled;$('#account-customer').hidden=false;document.dispatchEvent(new Event('customer-profile-ready'));
 }catch(error){$('#account-loading').textContent=error.message;}})();
 $('#verify-email')?.addEventListener('click',async()=>{const button=$('#verify-email');button.disabled=true;try{const result=await accountRequest('verify-request',{});$('#verify-feedback').textContent=result.message;}catch(error){$('#verify-feedback').textContent=error.message;}finally{button.disabled=false;}});
}
window.addEventListener('pagehide',()=>{document.querySelectorAll('input[type=password]').forEach(input=>input.value='');if($('#recovery-code'))$('#recovery-code').textContent='';linkToken='';});
